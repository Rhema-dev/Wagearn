import 'server-only';
import { createHash } from 'node:crypto';
import sharp from 'sharp';

export const supportedMime = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
] as const;
const storageLimit = 10 * 1024 * 1024;
const configuredLimit = Number(process.env.WAGEARN_PROOF_MAX_BYTES);
export const proofLimit =
  Number.isSafeInteger(configuredLimit) && configuredLimit > 0
    ? Math.min(configuredLimit, storageLimit)
    : storageLimit;

export function sanitizeFilename(name: string) {
  return (
    name
      .replace(/[^\p{L}\p{N}._ -]/gu, '_')
      .replace(/^\.+/, '')
      .slice(0, 120) || 'payment-evidence'
  );
}

export async function validateProof(bytes: Buffer, mime: string) {
  if (!bytes.length || bytes.length > proofLimit)
    throw new Error('The evidence exceeds the configured file size limit.');
  const hash = createHash('sha256').update(bytes).digest('hex');
  if (mime === 'application/pdf') {
    if (
      !/^%PDF-[12]\.\d/.test(bytes.subarray(0, 10).toString('ascii')) ||
      !/%%EOF\s*$/.test(bytes.subarray(-1024).toString('latin1'))
    )
      throw new Error('The file is not a supported PDF.');
    return { bytes, hash };
  }
  const image = sharp(bytes, { limitInputPixels: 28000000, failOn: 'error' });
  const { format, pages } = await image.metadata();
  if (
    !format ||
    `image/${format}` !== mime ||
    !['png', 'webp', 'jpeg'].includes(format) ||
    (pages ?? 1) > 1
  )
    throw new Error('The image format does not match the selected file.');
  const cleaned = await image.rotate().toFormat(format).toBuffer();
  if (cleaned.length > proofLimit)
    throw new Error('Save a smaller image and try again.');
  return { bytes: cleaned, hash };
}
