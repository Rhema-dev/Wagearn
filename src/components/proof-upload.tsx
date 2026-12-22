'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileUp, ShieldCheck } from 'lucide-react';
import { Button, Field, Notice } from './ui';
import { publicConfig } from '@/lib/supabase/config';

type Point = { x: number; y: number };
type Box = { start: Point; end: Point };
type Ticket = { ticket: string; url: string };

async function request(method: string, payload: Record<string, unknown>) {
  const response = await fetch('/api/proofs', {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await response
    .json()
    .catch(() => ({ error: 'The upload service did not respond.' }));
  if (!response.ok) throw new Error(data.error || 'Upload failed.');
  return data;
}

function transfer(
  url: string,
  file: File,
  progress: (percentage: number) => void,
) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.timeout = 90000;
    xhr.setRequestHeader('Content-Type', file.type);
    xhr.setRequestHeader('Cache-Control', 'max-age=0');
    xhr.setRequestHeader('x-upsert', 'false');
    const config = publicConfig();
    if (config && new URL(url).origin === new URL(config.url).origin) {
      xhr.setRequestHeader('apikey', config.key);
    }
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable)
        progress(Math.round((event.loaded * 100) / event.total));
    };
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(
            new Error(
              'The file did not reach private storage. Retry the upload.',
            ),
          );
    xhr.onerror = xhr.ontimeout = () =>
      reject(new Error('The upload was interrupted. Retry the upload.'));
    xhr.send(file);
  });
}

export function ProofUpload({
  transaction,
  remaining,
  maxBytes,
}: {
  transaction: string;
  remaining: number;
  maxBytes: number;
}) {
  const fileLimit =
    maxBytes < 1024
      ? `${maxBytes} bytes`
      : maxBytes < 1024 * 1024
        ? `${Math.floor(maxBytes / 1024)} KB`
        : `${Number((maxBytes / (1024 * 1024)).toFixed(2))} MB`;
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState<string>();
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const image = useRef<HTMLImageElement>(null);
  const chooser = useRef<HTMLInputElement>(null);
  const dragging = useRef<Point | null>(null);
  const uploaded = useRef<{ ticket: Ticket; file: File } | null>(null);
  const router = useRouter();
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  const normalized = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const clamp = (n: number) => Math.max(0, Math.min(1, n));
    return {
      x: clamp((event.clientX - rect.left) / rect.width),
      y: clamp((event.clientY - rect.top) / rect.height),
    };
  };
  async function upload() {
    if (!file) return;
    setError('');
    setMessage('');
    setProgress(0);
    try {
      if (uploaded.current?.file !== file) {
        let bytes = file;
        if (boxes.length && image.current?.naturalWidth) {
          const canvas = document.createElement('canvas');
          canvas.width = image.current.naturalWidth;
          canvas.height = image.current.naturalHeight;
          if (canvas.width * canvas.height > 28000000)
            throw new Error('Select an image under 28 megapixels.');
          const ctx = canvas.getContext('2d');
          if (!ctx)
            throw new Error('Image redaction is unavailable on this device.');
          ctx.drawImage(image.current, 0, 0);
          ctx.fillStyle = '#000';
          for (const { start, end } of boxes)
            ctx.fillRect(
              Math.min(start.x, end.x) * canvas.width,
              Math.min(start.y, end.y) * canvas.height,
              Math.abs(start.x - end.x) * canvas.width,
              Math.abs(start.y - end.y) * canvas.height,
            );
          const blob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob(resolve, file.type, 0.92),
          );
          if (!blob) throw new Error('Could not save the redacted image.');
          bytes = new File([blob], file.name, { type: blob.type });
        }
        const ticket: Ticket = await request('POST', {
          transaction,
          filename: bytes.name,
          mime: bytes.type,
          size: bytes.size,
        });
        await transfer(ticket.url, bytes, setProgress);
        uploaded.current = { ticket, file };
      }
      setProgress(100);
      await request('PUT', { ticket: uploaded.current.ticket.ticket });
      setMessage('Evidence attached securely.');
      setFile(undefined);
      setPreview(undefined);
      setBoxes([]);
      uploaded.current = null;
      if (chooser.current) chooser.current.value = '';
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The upload failed.');
    } finally {
      setProgress(null);
    }
  }

  if (remaining <= 0)
    return (
      <p className="muted">This transaction already has five files attached.</p>
    );
  return (
    <div className="form-stack">
      <p className="upload-tip">
        <ShieldCheck size={20} /> Hide account and card numbers, private
        balances, client contacts, addresses, and identifiers. Upload proof of
        received payment. An invoice alone does not establish receipt. Redact
        PDFs before choosing them.
      </p>
      <Field
        label="Select evidence"
        hint={`${remaining} file slot${remaining === 1 ? '' : 's'} remaining. PNG, JPEG, WebP, or PDF up to ${fileLimit} each.`}
      >
        <input
          ref={chooser}
          type="file"
          disabled={progress !== null}
          accept="image/png,image/jpeg,image/webp,application/pdf"
          onChange={(event) => {
            const picked = event.target.files?.[0];
            setError('');
            setMessage('');
            setBoxes([]);
            uploaded.current = null;
            if (
              picked &&
              (![
                'image/png',
                'image/jpeg',
                'image/webp',
                'application/pdf',
              ].includes(picked.type) ||
                picked.size > maxBytes)
            ) {
              setError(`Choose a supported file up to ${fileLimit}.`);
              setFile(undefined);
              setPreview(undefined);
              return;
            }
            setFile(picked);
            setPreview(
              picked?.type.startsWith('image/')
                ? URL.createObjectURL(picked)
                : undefined,
            );
          }}
        />
      </Field>
      {preview && (
        <>
          <p className="muted">
            Drag across sensitive details in the preview to black them out. You
            can also use an externally redacted copy.
          </p>
          <div
            className="redaction-preview"
            onPointerDown={(event) => {
              if (progress !== null) return;
              dragging.current = normalized(event);
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerUp={(event) => {
              if (!dragging.current) return;
              const end = normalized(event),
                start = dragging.current;
              dragging.current = null;
              uploaded.current = null;
              if (
                Math.abs(start.x - end.x) > 0.005 &&
                Math.abs(start.y - end.y) > 0.005
              )
                setBoxes((previous) => [...previous, { start, end }]);
            }}
            onPointerCancel={() => {
              dragging.current = null;
            }}
          >
            {/* The original image is a browser-local object URL. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={preview}
              ref={image}
              alt="Selected payment evidence preview"
              draggable={false}
            />
            {boxes.map(({ start, end }, i) => (
              <span
                key={i}
                style={{
                  left: `${Math.min(start.x, end.x) * 100}%`,
                  top: `${Math.min(start.y, end.y) * 100}%`,
                  width: `${Math.abs(start.x - end.x) * 100}%`,
                  height: `${Math.abs(start.y - end.y) * 100}%`,
                }}
              />
            ))}
          </div>
          {boxes.length > 0 && (
            <Button
              variant="ghost"
              type="button"
              disabled={progress !== null}
              onClick={() => {
                setBoxes([]);
                uploaded.current = null;
              }}
            >
              Clear redactions
            </Button>
          )}
        </>
      )}
      {file && !preview && <p className="muted">Selected PDF: {file.name}</p>}
      {progress !== null && (
        <div className="upload-progress">
          <progress
            max={100}
            value={progress}
            aria-label="Evidence upload progress"
          />
          <span>
            {progress < 100 ? `${progress}% uploaded` : 'Validating file…'}
          </span>
        </div>
      )}
      <Notice>{error}</Notice>
      {message && (
        <p className="form-success" role="status">
          {message}
        </p>
      )}
      <Button
        type="button"
        disabled={!file || progress !== null}
        onClick={upload}
      >
        <FileUp size={17} />
        {error && file ? 'Retry upload' : 'Upload evidence'}
      </Button>
    </div>
  );
}
