import { saveTransaction } from '@/app/actions';
import { localInput } from '@/lib/dates';
import type { Row } from '@/lib/database.types';
import {
  decimalAmount,
  expenseCategories,
  incomeCategories,
  kindLabel,
  kinds,
} from '@/lib/finance';
import { ActionForm, CurrencySelect, Submit } from './forms';
import { Field } from './ui';

export function TransactionForm({
  zone,
  currency,
  entry,
  category,
  source,
}: {
  zone: string;
  currency: string;
  entry?: Row<'transactions'>;
  category?: string;
  source?: string;
}) {
  return (
    <ActionForm action={saveTransaction.bind(null, entry?.id ?? null)}>
      <input name="timezone" type="hidden" value={zone} />
      <Field label="Title">
        <input
          name="title"
          defaultValue={entry?.title}
          required
          maxLength={120}
          placeholder="Website milestone payment"
        />
      </Field>
      <div className="form-grid">
        <Field label="Transaction type">
          <select
            name="transaction_type"
            defaultValue={entry?.transaction_type ?? 'income'}
          >
            {kinds.map((kind) => (
              <option value={kind} key={kind}>
                {kindLabel[kind]}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label="Category"
          hint="Pick a built-in category or enter your own."
        >
          <input
            name="category"
            list="category-options"
            maxLength={60}
            defaultValue={category ?? (!entry ? 'Freelance' : '')}
          />
          <datalist id="category-options">
            {[...incomeCategories, ...expenseCategories].map((name) => (
              <option value={name} key={name} />
            ))}
          </datalist>
        </Field>
      </div>
      <div className="form-grid">
        <Field label="Amount">
          <input
            name="amount"
            inputMode="decimal"
            defaultValue={
              entry ? decimalAmount(entry.amount_minor, entry.currency) : ''
            }
            required
            placeholder="0.00"
          />
        </Field>
        <Field label="Currency">
          <CurrencySelect value={entry?.currency ?? currency} />
        </Field>
      </div>
      <div className="form-grid">
        <Field label="Received or paid at" hint={zone}>
          <input
            type="datetime-local"
            name="occurred_at"
            defaultValue={localInput(entry?.occurred_at ?? new Date(), zone)}
            required
          />
        </Field>
        <Field label="Payment method (optional)">
          <input
            name="payment_method"
            maxLength={80}
            defaultValue={entry?.payment_method ?? ''}
            placeholder="Bank transfer"
          />
        </Field>
      </div>
      <div className="form-grid">
        <Field label="Income source or client (optional)">
          <input name="source" maxLength={60} defaultValue={source ?? ''} />
        </Field>
        <Field label="Reference (optional)">
          <input
            name="transaction_reference"
            maxLength={120}
            defaultValue={entry?.transaction_reference ?? ''}
          />
        </Field>
      </div>
      <Field label="Private notes (optional)">
        <textarea
          name="private_notes"
          rows={3}
          maxLength={3000}
          defaultValue={entry?.private_notes ?? ''}
        />
      </Field>
      <Submit>{entry ? 'Save ledger changes' : 'Save transaction'}</Submit>
    </ActionForm>
  );
}
