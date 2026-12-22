import { NextResponse } from 'next/server';
import { z } from 'zod';
import { serviceSupabase, session } from '@/lib/supabase/server';

export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const [{ id }, current] = await Promise.all([params, session()]);
  const service = serviceSupabase();
  if (
    !z.uuid().safeParse(id).success ||
    !current?.profile?.onboarding_completed ||
    !service
  )
    return new Response('Evidence unavailable.', { status: 404 });
  const { data } = await current.db.rpc('proof_location', { pid: id });
  const proof = data?.[0];
  if (!proof?.storage_path)
    return new Response('Evidence unavailable.', { status: 404 });
  const signed = await service.storage
    .from('payment-proofs')
    .createSignedUrl(proof.storage_path, 45, {
      download: proof.file_name || true,
    });
  if (!signed.data?.signedUrl)
    return new Response('Evidence unavailable.', { status: 404 });
  return NextResponse.redirect(signed.data.signedUrl, {
    headers: { 'Cache-Control': 'private, no-store' },
  });
}
