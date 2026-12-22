import { timingSafeEqual } from 'node:crypto';
import { serviceSupabase } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const actual = Buffer.from(request.headers.get('authorization') || '');
  const expected = Buffer.from(`Bearer ${secret}`);
  if (
    !secret ||
    actual.length !== expected.length ||
    !timingSafeEqual(actual, expected)
  )
    return new Response('Unavailable.', { status: 404 });
  const db = serviceSupabase();
  if (!db) return new Response('Storage unavailable.', { status: 503 });
  const [retention, abandoned] = await Promise.all([
    db.rpc('expired_proofs'),
    db
      .from('proof_uploads')
      .select('id,user_id')
      .lt('created_at', new Date(Date.now() - 10800000).toISOString())
      .limit(100),
  ]);
  if (retention.error || abandoned.error)
    return new Response('Cleanup unavailable.', { status: 503 });
  let removed = 0;
  const storage = db.storage.from('payment-proofs');
  for (const proof of retention.data ?? []) {
    if (!proof.id || !proof.storage_path) continue;
    if (
      !(await storage.remove([proof.storage_path])).error &&
      !(await db.rpc('remove_proof_record', { pid: proof.id })).error
    )
      removed++;
  }
  for (const ticket of abandoned.data ?? []) {
    const path = `${ticket.user_id}/${ticket.id}`;
    const exists = await db
      .from('payment_proofs')
      .select('id')
      .eq('id', ticket.id)
      .maybeSingle();
    if (
      exists.error ||
      (await db.storage.from('proof-quarantine').remove([path])).error
    )
      continue;
    if (!exists.data && (await storage.remove([path])).error) continue;
    await db.from('proof_uploads').delete().eq('id', ticket.id);
  }
  return Response.json({ removed });
}
