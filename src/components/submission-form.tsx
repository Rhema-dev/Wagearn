'use client';

import { useState } from 'react';
import { submitTransaction } from '@/app/actions';
import { convertMinor, money, percentage } from '@/lib/finance';
import { ActionForm, Submit } from './forms';
import { Field } from './ui';

export function SubmissionForm({
  cid,
  tid,
  original,
  base,
  amount,
  multiplier,
  target,
  details,
  replaces,
  hasReviewer,
}: {
  cid: string;
  tid: string;
  original: string;
  base: string;
  amount: number;
  multiplier: number;
  target?: number | null;
  details: boolean;
  replaces?: string;
  hasReviewer: boolean;
}) {
  const [rate, setRate] = useState('');
  let preview: string | undefined;
  try {
    const minor =
      original === base
        ? BigInt(amount)
        : convertMinor(BigInt(amount), original, base, rate);
    const contribution = BigInt(multiplier) * minor;
    const progress = target ? percentage(contribution, BigInt(target)) : null;
    preview = `${money(contribution, base)}${progress === null ? '' : ` · ${progress}% of goal`}`;
  } catch {
    /* Wait for a valid exchange rate. */
  }
  return (
    <ActionForm
      action={submitTransaction.bind(null, cid, tid, replaces ?? null)}
    >
      {original !== base && (
        <div className="form-grid">
          <Field label={`1 ${original} in ${base}`}>
            <input
              name="conversion_rate"
              value={rate}
              onChange={(e) => setRate(e.target.value)}
              inputMode="decimal"
              required
            />
          </Field>
          <Field label="Rate date">
            <input type="date" name="conversion_rate_date" required />
          </Field>
          <Field label="Agreed rate source">
            <input name="conversion_rate_source" maxLength={160} required />
          </Field>
        </div>
      )}
      {preview && (
        <p className="submission-preview">
          Estimated contribution <strong>{preview}</strong>
        </p>
      )}
      {!hasReviewer && (
        <p className="muted">
          There’s no other designated reviewer. An entry that requires approval
          will wait for an eligible reviewer.
        </p>
      )}
      {details && (
        <label className="check">
          <input type="checkbox" name="share_title" /> Share the transaction
          title with participants after acceptance
        </label>
      )}
      <p className="muted">
        Designated reviewers include other eligible participants and any neutral
        referee. They can download the evidence you attach to this submission.
      </p>
      <label className="check">
        <input type="checkbox" name="consent" required /> I agree to share this
        entry and attached proof with designated reviewers.
      </label>
      <Submit>{replaces ? 'Submit correction' : 'Submit to challenge'}</Submit>
    </ActionForm>
  );
}
