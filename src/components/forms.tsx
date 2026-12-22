'use client';

import { useActionState, type ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import { Copy } from 'lucide-react';
import { Button, Field, Notice } from './ui';
import { currencies } from '@/lib/finance';
import type { FormAction } from '@/lib/form';

export function Submit({
  children,
  variant = 'primary',
}: {
  children: ReactNode;
  variant?: 'primary' | 'secondary' | 'danger';
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} variant={variant}>
      {pending ? 'Saving…' : children}
    </Button>
  );
}

export function ActionForm({
  action,
  children,
  className,
}: {
  action: FormAction;
  children: ReactNode;
  className?: string;
}) {
  const [state, dispatch] = useActionState(action, {});
  return (
    <form action={dispatch} className={className || 'form-stack'}>
      {children}
      <Notice>{state.error}</Notice>
      {state.message && (
        <p className="form-success" role="status">
          {state.message}
        </p>
      )}
      {state.data && (
        <div className="copy-result">
          <input aria-label="Invitation link" readOnly value={state.data} />
          <Button
            variant="secondary"
            type="button"
            onClick={(event) => {
              const button = event.currentTarget;
              void navigator.clipboard
                .writeText(state.data!)
                .then(() => {
                  button.setAttribute('aria-label', 'Link copied');
                  button.lastChild!.textContent = 'Copied';
                })
                .catch(() => {
                  button.parentElement?.querySelector('input')?.select();
                });
            }}
          >
            <Copy size={15} /> <span>Copy</span>
          </Button>
        </div>
      )}
    </form>
  );
}

export function CurrencySelect({
  name = 'currency',
  value,
}: {
  name?: string;
  value: string;
}) {
  return (
    <select name={name} defaultValue={value}>
      {currencies.map((code) => (
        <option key={code}>{code}</option>
      ))}
    </select>
  );
}

export function TimeZoneControl({ value }: { value: string }) {
  return (
    <>
      <input
        name="timezone"
        list="zone-suggestions"
        defaultValue={value}
        required
        maxLength={80}
      />
      <datalist id="zone-suggestions">
        <option value="UTC" />
        {Intl.supportedValuesOf('timeZone').map((zone) => (
          <option value={zone} key={zone} />
        ))}
      </datalist>
    </>
  );
}

export function ProfileFields({
  profile,
  next,
}: {
  profile?: {
    username: string | null;
    display_name: string | null;
    avatar_path: string | null;
    preferred_currency: string;
    timezone: string;
  } | null;
  next?: string;
}) {
  return (
    <>
      {next && <input type="hidden" name="next" value={next} />}
      <Field label="Display name">
        <input
          required
          name="display_name"
          autoComplete="name"
          maxLength={60}
          defaultValue={profile?.display_name ?? ''}
          placeholder="Alex Morgan"
        />
      </Field>
      <Field label="Username" hint="Use 3–24 letters, numbers, or underscores.">
        <input
          required
          name="username"
          autoComplete="username"
          minLength={3}
          maxLength={24}
          pattern="[A-Za-z0-9_]+"
          defaultValue={profile?.username ?? ''}
          placeholder="alexm"
        />
      </Field>
      <Field label="Profile picture URL (optional)">
        <input
          name="avatar_path"
          type="url"
          maxLength={500}
          placeholder="https://"
          defaultValue={profile?.avatar_path ?? ''}
        />
      </Field>
      <div className="form-grid">
        <Field label="Preferred currency">
          <CurrencySelect
            name="preferred_currency"
            value={profile?.preferred_currency ?? 'USD'}
          />
        </Field>
        <Field label="Timezone">
          <TimeZoneControl value={profile?.timezone ?? 'UTC'} />
        </Field>
      </div>
    </>
  );
}
