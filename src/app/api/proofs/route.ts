import { NextResponse } from 'next/server';
import { z } from 'zod';
import { session, serviceSupabase } from '@/lib/supabase/server';
import {
  proofLimit,
  sanitizeFilename,
  supportedMime,
  validateProof,
} from '@/lib/proof';

const insert = z.object({
  transaction: z.uuid(),
  filename: z.string().min(1).max(255),
  mime: z.enum(supportedMime),
  size: z.number().int().min(1).max(proofLimit),
});
const finish = z.object({ ticket: z.uuid() });
const fail = (error: string, status = 400) =>
  NextResponse.json({ error }, { status });

export async function POST(request: Request) {
  const [current, body] = await Promise.all([
    session(),
    request.json().catch(() => null),
  ]);
  const service = serviceSupabase();
  if (!current?.profile?.onboarding_completed)
    return fail('Sign in first.', 401);
  if (!service) return fail('Payment Storage is unavailable.', 503);
  const data = insert.safeParse(body);
  if (!data.success)
    return fail('Select a supported file within the evidence size limit.');
  const { transaction, filename, mime, size } = data.data;
  const { data: ticket, error } = await service.rpc('begin_proof_upload', {
    uid: current.uid,
    tid: transaction,
    filename: sanitizeFilename(filename),
    mime,
    bytes: size,
  });
  if (!ticket || error)
    return fail(error?.message ?? 'Could not start upload.');
  const { data: signed, error: signError } = await service.storage
    .from('proof-quarantine')
    .createSignedUploadUrl(`${current.uid}/${ticket}`);
  if (!signed || signError)
    return fail('Could not start the private upload.', 503);
  return NextResponse.json({ ticket, url: signed.signedUrl });
}

export async function PUT(request: Request) {
  const [current, body] = await Promise.all([
    session(),
    request.json().catch(() => null),
  ]);
  const service = serviceSupabase();
  if (!current?.profile?.onboarding_completed)
    return fail('Sign in first.', 401);
  if (!service) return fail('Payment Storage is unavailable.', 503);
  const input = finish.safeParse(body);
  if (!input.success) return fail('Invalid upload.');
  const id = input.data.ticket;
  const present = () =>
    service
      .from('payment_proofs')
      .select('id')
      .eq('id', id)
      .eq('uploaded_by', current.uid)
      .maybeSingle();
  if ((await present()).data) return NextResponse.json({ id });
  const { data: ticket } = await service
    .from('proof_uploads')
    .select('*')
    .eq('id', id)
    .eq('user_id', current.uid)
    .maybeSingle();
  if (!ticket || new Date(ticket.created_at).getTime() < Date.now() - 7200000)
    return fail('The upload expired. Select your file again.', 404);
  const path = `${current.uid}/${id}`;
  const quarantine = service.storage.from('proof-quarantine');
  const { data: file, error: downloadError } = await quarantine.download(path);
  if (!file || downloadError) return fail('Upload the file before continuing.');
  if (file.size !== ticket.file_size || file.size > proofLimit)
    return fail('The uploaded file does not match the selected file.');
  let validated;
  try {
    validated = await validateProof(
      Buffer.from(await file.arrayBuffer()),
      ticket.mime_type,
    );
  } catch {
    return fail(
      'The uploaded file could not be verified as a supported image or PDF.',
    );
  }
  const permanent = service.storage.from('payment-proofs');
  const { error: storeError } = await permanent.upload(path, validated.bytes, {
    contentType: ticket.mime_type,
    upsert: true,
    cacheControl: '0',
  });
  if (storeError)
    return fail('Could not finish the private upload. Try again.', 503);
  const { error } = await service.rpc('register_proof', {
    uid: current.uid,
    tid: ticket.transaction_id,
    pid: id,
    original_name: ticket.file_name,
    mime: ticket.mime_type,
    size_bytes: validated.bytes.length,
    hash: validated.hash,
  });
  if (error && !(await present()).data)
    return fail(
      error.code === '23505'
        ? 'This file is already attached to the transaction.'
        : error.message,
    );
  const cleanup = await quarantine.remove([path]);
  if (!cleanup.error) await service.from('proof_uploads').delete().eq('id', id);
  return NextResponse.json({ id });
}
