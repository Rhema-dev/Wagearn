import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Download } from 'lucide-react';
import { account } from '@/lib/supabase/server';
import { uuid } from '@/lib/form';
import { requestTime } from '@/lib/data';
import { proofLimit } from '@/lib/proof';
import { dateLabel } from '@/lib/dates';
import { kindLabel, money, statusLabel, type Kind } from '@/lib/finance';
import { Button, Empty, PageHeading } from '@/components/ui';
import { TransactionForm } from '@/components/transaction';
import { ProofUpload } from '@/components/proof-upload';
import { SubmissionForm } from '@/components/submission-form';

export default async function LedgerEntry({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const { db, profile, uid } = await account(`/ledger/${id}`);
  const [
    { data: entry },
    { data: proofs },
    { data: submissions },
    { data: rounds },
    { data: ownMemberships },
  ] = await Promise.all([
    db.from('transactions').select('*').eq('id', id).maybeSingle(),
    db
      .from('payment_proofs')
      .select('id,file_name,file_size,mime_type')
      .eq('transaction_id', id)
      .order('created_at'),
    db
      .from('competition_submissions')
      .select(
        'id,version,competition_id,status,original_currency,converted_amount_minor',
      )
      .eq('transaction_id', id)
      .eq('submitted_by', uid)
      .order('version', { ascending: false }),
    db.from('competitions').select('*'),
    db.from('competition_members').select('*').eq('user_id', uid),
  ]);
  if (!entry) notFound();
  const [{ data: category }, { data: source }] = await Promise.all([
    entry.category_id
      ? db
          .from('income_categories')
          .select('name')
          .eq('id', entry.category_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    entry.source_id
      ? db
          .from('income_sources')
          .select('name')
          .eq('id', entry.source_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const now = requestTime().getTime(),
    occurred = Date.parse(entry.occurred_at);
  const options = await Promise.all(
    (rounds ?? [])
      .filter(
        (c) =>
          ['scheduled', 'active', 'under_review'].includes(c.status) &&
          now >= Date.parse(c.starts_at) &&
          now < Date.parse(c.submission_deadline) &&
          occurred >= Date.parse(c.starts_at) &&
          occurred < Date.parse(c.ends_at) &&
          ownMemberships?.some(
            (m) =>
              m.competition_id === c.id &&
              m.accepted_rule_version === c.rule_version &&
              m.membership_status === 'joined',
          ),
      )
      .map(async (c) => {
        const [{ data: rules }, { data: roles }, { data: members }] =
          await Promise.all([
            db
              .from('competition_rules')
              .select('*')
              .eq('competition_id', c.id)
              .eq('version', c.rule_version)
              .single(),
            db
              .from('competition_roles')
              .select('user_id')
              .eq('competition_id', c.id)
              .eq('role', 'reviewer')
              .neq('user_id', uid),
            db
              .from('competition_members')
              .select('user_id,membership_status,accepted_rule_version')
              .eq('competition_id', c.id),
          ]);
        const categoryName = category?.name.toLowerCase() || '';
        const multiplier =
          entry.transaction_type === 'income' &&
          rules?.allowed_income_categories.includes(categoryName)
            ? 1
            : entry.transaction_type === 'refund' &&
                rules?.refund_policy &&
                rules.allowed_income_categories.includes(categoryName)
              ? -1
              : entry.transaction_type === 'business_expense' &&
                  c.scoring_type === 'net' &&
                  rules?.eligible_expense_categories.includes(categoryName)
                ? -1
                : 0;
        const prior = submissions?.find((sub) => sub.competition_id === c.id);
        return {
          c,
          rules,
          multiplier,
          prior,
          hasReviewer: !!members?.some(
            (member) =>
              member.accepted_rule_version === c.rule_version &&
              member.membership_status !== 'withdrawn' &&
              roles?.some((role) => role.user_id === member.user_id),
          ),
        };
      }),
  );
  const eligible = options.filter((option) => option.multiplier !== 0);
  return (
    <>
      <Link className="back-link" href="/ledger">
        <ArrowLeft size={17} /> Back to ledger
      </Link>
      <PageHeading
        eyebrow="LEDGER ENTRY"
        title={entry.title}
        description={`${kindLabel[entry.transaction_type as Kind]} · ${dateLabel(entry.occurred_at, profile.timezone)} · ${entry.currency}`}
        action={
          <strong className="entry-amount">
            {money(entry.amount_minor, entry.currency)}
          </strong>
        }
      />
      <div className="detail-columns">
        <section className="panel form-panel">
          <div className="panel-heading">
            <div>
              <h2>Payment evidence</h2>
              <p>Private until you submit it to a challenge.</p>
            </div>
          </div>
          {proofs?.length ? (
            <ul className="activity-rows proof-list">
              {proofs.map((proof) => (
                <li key={proof.id}>
                  <a className="text-link" href={`/api/proofs/${proof.id}`}>
                    <Download size={16} />
                    {proof.file_name}
                  </a>
                  <small>{Math.ceil(proof.file_size / 1024)} KB</small>
                </li>
              ))}
            </ul>
          ) : null}
          <ProofUpload
            transaction={id}
            remaining={5 - (proofs?.length || 0)}
            maxBytes={proofLimit}
          />
        </section>
        <section className="panel form-panel">
          <div className="panel-heading">
            <div>
              <h2>Submit to challenges</h2>
              <p>Every challenge checks this entry against its own rules.</p>
            </div>
          </div>
          {eligible.length ? (
            eligible.map(({ c, rules, multiplier, prior, hasReviewer }) => (
              <details
                key={c.id}
                className="disclosure"
                open={eligible.length === 1}
              >
                <summary>
                  {c.name}
                  {prior && (
                    <span className={`status status-${prior.status}`}>
                      {statusLabel(prior.status)}
                    </span>
                  )}
                </summary>
                {rules?.proof_required && !proofs?.length ? (
                  <p className="muted">
                    Attach evidence before submitting to this challenge.
                  </p>
                ) : prior?.status === 'disputed' ? (
                  <p className="muted">
                    A reviewer must resolve the open dispute before you can
                    submit a correction.
                  </p>
                ) : (
                  <SubmissionForm
                    cid={c.id}
                    tid={id}
                    original={entry.currency}
                    base={c.base_currency}
                    amount={entry.amount_minor}
                    multiplier={multiplier}
                    target={c.target_amount_minor}
                    details={rules?.sharing_policy === 'details'}
                    replaces={prior?.id}
                    hasReviewer={hasReviewer}
                  />
                )}
              </details>
            ))
          ) : (
            <Empty title="No eligible challenges">
              Check the challenge dates, your current membership, and the
              eligible categories.
            </Empty>
          )}
        </section>
      </div>
      <section className="panel dashboard-section">
        {submissions?.length ? (
          <>
            <div className="panel-heading">
              <div>
                <h2>Submission history</h2>
                <p>
                  Each version preserves the financial details submitted at the
                  time.
                </p>
              </div>
            </div>
            <ul className="activity-rows">
              {submissions.map((sub) => (
                <li key={sub.id}>
                  <div>
                    <Link
                      className="table-link"
                      href={`/competitions/${sub.competition_id}/transactions`}
                    >
                      {rounds?.find((c) => c.id === sub.competition_id)?.name ||
                        'Challenge'}
                    </Link>
                    <small>Version {sub.version}</small>
                  </div>
                  <span className={`status status-${sub.status}`}>
                    {statusLabel(sub.status)}
                  </span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <div className="panel-heading">
            <h2>Submission history</h2>
            <p>No submissions yet.</p>
          </div>
        )}
      </section>
      <details className="panel dashboard-section disclosure">
        <summary>Edit private ledger entry</summary>
        <p className="muted">
          Previously submitted snapshots keep the values you originally
          submitted. Use a correction to update a challenge entry.
        </p>
        <TransactionForm
          zone={profile.timezone}
          currency={profile.preferred_currency}
          entry={entry}
          category={category?.name}
          source={source?.name}
        />
      </details>
      <Button asChild variant="ghost">
        <Link href="/ledger/new">Log another transaction</Link>
      </Button>
    </>
  );
}
