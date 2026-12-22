'use client';

import { useActionState, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ShieldCheck,
  Trophy,
  UsersRound,
} from 'lucide-react';
import { z } from 'zod';
import { competitionSchema, customCategories } from '@/lib/form';
import {
  currencies,
  expenseCategories,
  incomeCategories,
  scoringLabels,
} from '@/lib/finance';
import { saveCompetition } from '@/app/actions';
import { Button, Field, Notice } from './ui';

type Values = z.input<typeof competitionSchema>;
type FieldName = keyof Values;
const steps: { title: string; desc: string; fields: FieldName[] }[] = [
  {
    title: 'Identity',
    desc: 'Give your challenge a name and choose who can compete.',
    fields: ['name', 'description', 'cover_path', 'competition_type'],
  },
  {
    title: 'Duration',
    desc: 'Choose when participants can earn and submit entries.',
    fields: ['duration', 'timezone', 'start_mode', 'starts_at', 'ends_at'],
  },
  {
    title: 'Scoring',
    desc: 'Everyone starts at zero. Equal scores share a rank.',
    fields: ['scoring_type', 'target_amount'],
  },
  {
    title: 'Financial rules',
    desc: 'Specify what counts as money received during this round.',
    fields: [
      'allowed_income_categories',
      'eligible_expense_categories',
      'custom_income',
      'custom_expenses',
      'custom_rules',
      'grace_hours',
    ],
  },
  {
    title: 'Currency',
    desc: 'Scores use a single currency. Foreign entries need an agreed historical rate and source.',
    fields: ['base_currency'],
  },
  {
    title: 'Verification',
    desc: 'Choose how scores take effect and what competitors can see.',
    fields: [
      'verification_mode',
      'sharing_policy',
      'proof_required',
      'refund_policy',
    ],
  },
  {
    title: 'Review & publish',
    desc: 'Check the rules your friends will accept before joining.',
    fields: [],
  },
];

export function ChallengeWizard({
  id,
  defaults,
  opponent,
}: {
  id?: string;
  defaults: Values;
  opponent?: string;
}) {
  const [step, setStep] = useState(0);
  const [state, dispatch, pending] = useActionState(
    saveCompetition.bind(null, id ?? null, opponent),
    {},
  );
  const {
    register,
    control,
    trigger,
    formState: { errors },
  } = useForm<Values, unknown, z.output<typeof competitionSchema>>({
    resolver: zodResolver(competitionSchema),
    defaultValues: defaults,
    mode: 'onTouched',
  });
  const data = useWatch({ control });
  const next = async () => {
    if (await trigger(steps[step].fields)) setStep(step + 1);
  };
  const stepError = steps[step].fields
    .map((field) => errors[field]?.message)
    .find(Boolean);
  return (
    <div className="wizard">
      <aside className="wizard-steps" aria-label="Wizard progress">
        <ol>
          {steps.map((item, index) => (
            <li
              key={item.title}
              aria-current={index === step ? 'step' : undefined}
            >
              <button
                type="button"
                onClick={() => index < step && setStep(index)}
                disabled={index > step}
              >
                <span>{index < step ? <Check size={14} /> : index + 1}</span>
                {item.title}
              </button>
            </li>
          ))}
        </ol>
      </aside>
      <div className="panel wizard-body">
        <div className="wizard-heading">
          <p className="eyebrow">
            Step {step + 1} of {steps.length}
          </p>
          <h2>{steps[step].title}</h2>
          <p>{steps[step].desc}</p>
        </div>
        <form action={dispatch} noValidate className="form-stack">
          <section className="form-stack" hidden={step !== 0}>
            <Field label="Challenge name">
              <input
                {...register('name')}
                placeholder="The Side Hustle Sprint"
                maxLength={80}
              />
            </Field>
            <Field label="Description (optional)">
              <textarea
                {...register('description')}
                rows={3}
                maxLength={1000}
                placeholder="What are you working toward together?"
              />
            </Field>
            <Field label="Cover image URL (optional)">
              <input
                {...register('cover_path')}
                placeholder="https://"
                type="url"
              />
            </Field>
            <fieldset className="form-stack">
              <legend>Challenge type</legend>
              <div className="form-grid">
                <label className="option">
                  <input
                    type="radio"
                    value="group"
                    {...register('competition_type')}
                  />
                  <UsersRound size={20} />
                  <div>
                    <strong>Free-for-all</strong>
                    <small>Invite your whole circle.</small>
                  </div>
                </label>
                <label className="option">
                  <input
                    type="radio"
                    value="duel"
                    {...register('competition_type')}
                  />
                  <Trophy size={20} />
                  <div>
                    <strong>Head-to-head</strong>
                    <small>Compete with one friend.</small>
                  </div>
                </label>
              </div>
            </fieldset>
          </section>
          <section className="form-stack" hidden={step !== 1}>
            <Field label="Start mode">
              <select {...register('start_mode')}>
                <option value="scheduled">Schedule a start</option>
                <option value="immediate">
                  Start immediately when published
                </option>
              </select>
            </Field>
            {data.start_mode === 'immediate' && (
              <Notice>
                Registration closes when the challenge starts. Use a scheduled
                start to give friends time to join.
              </Notice>
            )}
            <div className="form-grid">
              <Field label="Timezone">
                <input {...register('timezone')} list="wizard-zones" />
                <datalist id="wizard-zones">
                  <option value="UTC" />
                  {Intl.supportedValuesOf('timeZone').map((zone) => (
                    <option key={zone} value={zone} />
                  ))}
                </datalist>
              </Field>
              <Field label="Duration">
                <select {...register('duration')}>
                  <option value="day">One day</option>
                  <option value="week">One week</option>
                  <option value="month">One month</option>
                  <option value="quarter">Three months</option>
                  <option value="half">Six months</option>
                  <option value="year">One year</option>
                  <option value="custom">Custom dates</option>
                </select>
              </Field>
            </div>
            <div className="form-grid">
              <div hidden={data.start_mode === 'immediate'}>
                <Field label="Starts">
                  <input type="datetime-local" {...register('starts_at')} />
                </Field>
              </div>
              <div hidden={data.duration !== 'custom'}>
                <Field label="Ends">
                  <input type="datetime-local" {...register('ends_at')} />
                </Field>
              </div>
            </div>
          </section>
          <section className="form-stack" hidden={step !== 2}>
            {Object.entries(scoringLabels).map(([key, label]) => (
              <label className="option" key={key}>
                <input type="radio" value={key} {...register('scoring_type')} />
                <div>
                  <strong>{label}</strong>
                  <small>
                    {key === 'gross'
                      ? 'Eligible income, adjusted for applicable refunds.'
                      : key === 'net'
                        ? 'Eligible income minus deductible expenses and applicable refunds.'
                        : 'Share of an earnings target achieved by each participant.'}
                  </small>
                </div>
              </label>
            ))}
            <Field
              label={
                data.scoring_type === 'target'
                  ? 'Shared earnings target'
                  : 'Optional earnings goal'
              }
              hint={`Enter the amount in ${data.base_currency || 'the challenge currency'}.`}
            >
              <input
                {...register('target_amount')}
                inputMode="decimal"
                placeholder="5000.00"
              />
            </Field>
          </section>
          <section className="form-stack" hidden={step !== 3}>
            <fieldset className="form-stack">
              <legend>Eligible income</legend>
              <div className="check-grid">
                {incomeCategories.map((category) => (
                  <label className="check" key={category}>
                    <input
                      type="checkbox"
                      value={category.toLowerCase()}
                      {...register('allowed_income_categories')}
                    />
                    {category}
                  </label>
                ))}
              </div>
            </fieldset>
            <Field label="Additional income categories (comma separated)">
              <input {...register('custom_income')} />
            </Field>
            <fieldset className="form-stack">
              <legend>Deductible business expenses</legend>
              <div className="check-grid">
                {expenseCategories.map((category) => (
                  <label className="check" key={category}>
                    <input
                      type="checkbox"
                      value={category.toLowerCase()}
                      {...register('eligible_expense_categories')}
                    />
                    {category}
                  </label>
                ))}
              </div>
            </fieldset>
            <Field label="Additional deductible categories (comma separated)">
              <input {...register('custom_expenses')} />
            </Field>
            <Field
              label="Submission grace period (hours)"
              hint="Only transactions that occurred in the round can be submitted during the grace period."
            >
              <input
                type="number"
                min="0"
                max="336"
                {...register('grace_hours')}
              />
            </Field>
            <Field label="Additional rules (optional)">
              <textarea
                rows={3}
                {...register('custom_rules')}
                placeholder="Add any rules reviewers should apply."
              />
            </Field>
          </section>
          <section className="form-stack" hidden={step !== 4}>
            <Field label="Base currency">
              <select {...register('base_currency')}>
                {currencies.map((code) => (
                  <option key={code}>{code}</option>
                ))}
              </select>
            </Field>
          </section>
          <section className="form-stack" hidden={step !== 5}>
            <label className="option">
              <input
                type="radio"
                value="verified"
                {...register('verification_mode')}
              />
              <ShieldCheck size={21} />
              <div>
                <strong>Verified mode</strong>
                <small>
                  Another eligible reviewer approves each entry before it
                  scores.
                </small>
              </div>
            </label>
            <label className="option">
              <input
                type="radio"
                value="trust"
                {...register('verification_mode')}
              />
              <div>
                <strong>Trust mode</strong>
                <small>
                  Eligible same-currency entries count immediately. Participants
                  can dispute them.
                </small>
              </div>
            </label>
            <Field label="What participants can see">
              <select {...register('sharing_policy')}>
                <option value="aggregate">
                  Leaderboard and aggregate data
                </option>
                <option value="details">
                  Accepted transactions and permitted details
                </option>
              </select>
            </Field>
            <label className="check">
              <input type="checkbox" {...register('proof_required')} /> Require
              proof of receipt
            </label>
            <label className="check">
              <input type="checkbox" {...register('refund_policy')} /> Subtract
              eligible refunds and reversals
            </label>
            <p className="muted">
              Participants can review each other’s proof. An organizer can
              invite a neutral referee. Peer review checks the challenge rules.
            </p>
          </section>
          <section className="form-stack" hidden={step !== 6}>
            <dl className="summary-list">
              <div>
                <dt>Challenge</dt>
                <dd>
                  {data.name || 'Untitled'} ·{' '}
                  {data.competition_type === 'duel'
                    ? 'Head-to-head'
                    : 'Free-for-all'}
                </dd>
              </div>
              {data.description && (
                <div>
                  <dt>Description</dt>
                  <dd>{data.description}</dd>
                </div>
              )}
              <div>
                <dt>Schedule</dt>
                <dd>
                  {data.start_mode === 'immediate'
                    ? 'Starts on publication'
                    : data.starts_at?.replace('T', ' ')}{' '}
                  ·{' '}
                  {data.duration === 'custom'
                    ? data.ends_at?.replace('T', ' ')
                    : {
                        day: 'One day',
                        week: 'One week',
                        month: 'One month',
                        quarter: 'Three months',
                        half: 'Six months',
                        year: 'One year',
                      }[data.duration ?? 'week']}{' '}
                  · {data.timezone}
                </dd>
              </div>
              <div>
                <dt>Scoring</dt>
                <dd>
                  {scoringLabels[data.scoring_type ?? 'gross']} ·{' '}
                  {data.base_currency}
                  {data.target_amount ? ` · Target ${data.target_amount}` : ''}
                </dd>
              </div>
              <div>
                <dt>Income</dt>
                <dd>
                  {[
                    ...(data.allowed_income_categories ?? []),
                    ...customCategories(data.custom_income),
                  ].join(', ')}
                </dd>
              </div>
              <div>
                <dt>Deductible expenses</dt>
                <dd>
                  {[
                    ...(data.eligible_expense_categories ?? []),
                    ...customCategories(data.custom_expenses),
                  ].join(', ') || 'None'}
                </dd>
              </div>
              <div>
                <dt>Excluded entries</dt>
                <dd>
                  Loans, own-account transfers, existing savings, and unpaid
                  invoices.
                </dd>
              </div>
              {data.cover_path && (
                <div>
                  <dt>Cover image</dt>
                  <dd>{data.cover_path}</dd>
                </div>
              )}
              <div>
                <dt>Review</dt>
                <dd>
                  {data.verification_mode === 'verified'
                    ? 'Peer approval required'
                    : 'Trust mode'}{' '}
                  · {data.proof_required ? 'Proof required' : 'Proof optional'}{' '}
                  · {String(data.grace_hours)}h grace ·{' '}
                  {data.refund_policy ? 'Refunds deducted' : 'Refunds excluded'}
                </dd>
              </div>
              <div>
                <dt>Sharing</dt>
                <dd>
                  {data.sharing_policy === 'aggregate'
                    ? 'Leaderboard and aggregates'
                    : 'Accepted transaction details'}
                </dd>
              </div>
              {data.custom_rules && (
                <div>
                  <dt>Additional rules</dt>
                  <dd>{data.custom_rules}</dd>
                </div>
              )}
            </dl>
            <p className="muted">
              Invitations can be created from the Participants tab. Rules lock
              and registration closes at the start time.
            </p>
          </section>
          <Notice>
            {typeof stepError === 'string' ? stepError : state.error}
          </Notice>
          <div className="wizard-actions">
            {step > 0 && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => setStep(step - 1)}
              >
                <ArrowLeft size={16} /> Back
              </Button>
            )}
            <div>
              {step < 6 ? (
                <Button type="button" onClick={next}>
                  Continue <ArrowRight size={17} />
                </Button>
              ) : id ? (
                <Button disabled={pending} type="submit">
                  {pending ? 'Saving…' : 'Save rules'}
                </Button>
              ) : (
                <>
                  <Button
                    disabled={pending}
                    type="submit"
                    variant="secondary"
                    name="intent"
                    value="draft"
                  >
                    Save draft
                  </Button>
                  <Button
                    disabled={pending}
                    type="submit"
                    name="intent"
                    value="publish"
                  >
                    Publish challenge <ArrowRight size={17} />
                  </Button>
                </>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
