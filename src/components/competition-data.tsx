import Link from 'next/link';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Download,
  ShieldCheck,
} from 'lucide-react';
import { reviewAction } from '@/app/actions';
import { requestTime, type Db } from '@/lib/data';
import type { Row, RpcRow, Json } from '@/lib/database.types';
import { dateLabel } from '@/lib/dates';
import {
  kindLabel,
  money,
  scoringLabels,
  statusLabel,
  type Kind,
} from '@/lib/finance';
import { ActionForm, Submit } from './forms';
import { Avatar, Button, Empty, Field, Notice } from './ui';
import { Wrapped, type Slide } from './wrapped';
import { EarningsChart } from './earnings-chart';

type Competition = Row<'competitions'>;
type Rank = RpcRow<'get_leaderboard'>;
type Member = RpcRow<'member_profiles'>;

export function Ranks({
  rows,
  c,
  uid,
}: {
  rows: Rank[];
  c: Competition;
  uid: string;
}) {
  if (!rows.length)
    return (
      <Empty title="No ranked participants yet">
        Rankings include everyone who accepted the current rules.
      </Empty>
    );
  return (
    <div className="table-scroll">
      <table aria-label="Leaderboard">
        <thead>
          <tr>
            <th>Rank</th>
            <th>Participant</th>
            <th>Change</th>
            <th className="numeric">{scoringLabels[c.scoring_type]}</th>
            <th className="numeric">Gross</th>
            {c.scoring_type === 'net' && <th className="numeric">Expenses</th>}
            {c.target_amount_minor && <th className="numeric">Goal</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const delta =
              row.prior_rank && row.rank ? row.prior_rank - row.rank : 0;
            return (
              <tr
                key={row.user_id}
                className={row.user_id === uid ? 'current-row' : undefined}
              >
                <td>
                  <span
                    className={row.rank === 1 ? 'rank-first' : 'rank-number'}
                  >
                    {row.rank === null ? '—' : `#${row.rank}`}
                  </span>
                </td>
                <td>
                  <div className="table-person">
                    <Avatar
                      name={row.display_name || 'Participant'}
                      path={row.avatar_path}
                      index={index}
                    />
                    <div>
                      <strong>{row.display_name || 'Participant'}</strong>
                      <small>
                        {row.rank === null
                          ? 'Withdrawn'
                          : row.username
                            ? `@${row.username}`
                            : 'Participant'}
                        {row.user_id === uid ? ' · You' : ''}
                      </small>
                    </div>
                  </div>
                </td>
                <td>
                  {delta !== 0 ? (
                    <span className="rank-change">
                      {delta > 0 ? (
                        <ArrowUp size={15} />
                      ) : (
                        <ArrowDown size={15} />
                      )}{' '}
                      {Math.abs(delta)}
                    </span>
                  ) : (
                    '—'
                  )}
                </td>
                <td className="numeric">
                  <strong>
                    {c.scoring_type === 'target'
                      ? `${row.progress ?? '0'}%`
                      : money(row.score ?? '0', c.base_currency)}
                  </strong>
                </td>
                <td className="numeric">
                  {money(row.gross ?? '0', c.base_currency)}
                </td>
                {c.scoring_type === 'net' && (
                  <td className="numeric">
                    {money(row.expenses ?? '0', c.base_currency)}
                  </td>
                )}
                {c.target_amount_minor && (
                  <td className="numeric">{row.progress ?? '0'}%</td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function RankFilters({
  period,
  start,
  end,
}: {
  period?: string;
  start?: string;
  end?: string;
}) {
  return (
    <form className="filter-form">
      <label>
        <span>Period</span>
        <select name="period" defaultValue={period || 'overall'}>
          <option value="overall">Overall</option>
          <option value="today">Today</option>
          <option value="week">This week</option>
          <option value="month">This month</option>
          <option value="custom">Custom date range</option>
        </select>
      </label>
      <label>
        <span>Custom start</span>
        <input type="date" name="start" defaultValue={start} />
      </label>
      <label>
        <span>Custom end</span>
        <input type="date" name="end" defaultValue={end} />
      </label>
      <Button size="small" variant="secondary">
        Apply
      </Button>
    </form>
  );
}

export async function Timeline({ db, c }: { db: Db; c: Competition }) {
  const { data } = await db.rpc('competition_timeline', { cid: c.id });
  return (
    <EarningsChart
      points={(data ?? []).flatMap((p) =>
        p.day && p.gross != null ? [{ day: p.day, total: p.gross }] : [],
      )}
      currency={c.base_currency}
    />
  );
}

export async function Reviews({
  db,
  c,
  uid,
  people,
  entries,
}: {
  db: Db;
  c: Competition;
  uid: string;
  people: Member[];
  entries?: Row<'competition_submissions'>[];
}) {
  const { data: records } = entries
    ? { data: entries }
    : await db
        .from('competition_submissions')
        .select('*')
        .eq('competition_id', c.id)
        .in('status', [
          'pending',
          'disputed',
          'accepted',
          'rejected',
          'reversed',
        ])
        .order('submitted_at', { ascending: false })
        .limit(60);
  if (!records?.length)
    return (
      <Empty title="No review activity yet">
        Submissions you can review and your own entries will appear here.
      </Empty>
    );
  const ids = records.map((s) => s.id);
  const [
    { data: links },
    { data: history },
    { data: disputes },
    { data: warnings },
    { data: membership },
    { data: role },
  ] = await Promise.all([
    db
      .from('submission_proofs')
      .select('submission_id,proof_id')
      .in('submission_id', ids),
    db
      .from('submission_reviews')
      .select('*')
      .in('submission_id', ids)
      .order('created_at', { ascending: false }),
    db
      .from('disputes')
      .select('*')
      .in('submission_id', ids)
      .order('created_at', { ascending: false }),
    db.rpc('proof_warnings', { cid: c.id }),
    db
      .from('competition_members')
      .select('membership_status,accepted_rule_version')
      .eq('competition_id', c.id)
      .eq('user_id', uid)
      .maybeSingle(),
    db
      .from('competition_roles')
      .select('role')
      .eq('competition_id', c.id)
      .eq('user_id', uid)
      .eq('role', 'reviewer')
      .maybeSingle(),
  ]);
  const proofIds = [...new Set(links?.map((link) => link.proof_id) ?? [])];
  const { data: proofs } = proofIds.length
    ? await db
        .from('payment_proofs')
        .select('id,file_name,mime_type')
        .in('id', proofIds)
    : { data: [] };
  const canReview =
    !!role &&
    membership?.accepted_rule_version === c.rule_version &&
    membership.membership_status !== 'withdrawn';
  const now = requestTime().getTime();
  const reviewIsOpen =
    ['scheduled', 'active', 'under_review'].includes(c.status) &&
    now < Date.parse(c.review_deadline) &&
    now >= Date.parse(c.starts_at);
  return (
    <div className="review-list">
      {records.map((s) => {
        const own = s.submitted_by === uid;
        const openDispute = disputes?.find(
          (d) => d.submission_id === s.id && d.status === 'open',
        );
        const disputedByMe = openDispute?.raised_by === uid;
        const adjudicate =
          canReview &&
          !own &&
          !disputedByMe &&
          reviewIsOpen &&
          ['pending', 'disputed'].includes(s.status);
        const canFlag =
          canReview &&
          !own &&
          reviewIsOpen &&
          ['pending', 'accepted'].includes(s.status);
        return (
          <article className="review-card" key={s.id}>
            <div className="review-top">
              <div>
                <h3>
                  {s.shared_title ||
                    kindLabel[s.transaction_type_snapshot as Kind]}
                </h3>
                <p>
                  {people.find((p) => p.id === s.submitted_by)?.display_name ||
                    (own ? 'You' : 'Participant')}{' '}
                  · {dateLabel(s.occurred_at_snapshot, c.timezone)} · Version{' '}
                  {s.version}
                </p>
              </div>
              <span className={`status status-${s.status}`}>
                {statusLabel(s.status)}
              </span>
            </div>
            <div className="review-money">
              <div>
                <small>Original amount</small>
                <strong>
                  {money(s.original_amount_minor, s.original_currency)}
                </strong>
              </div>
              <div>
                <small>Competition value</small>
                <strong>
                  {money(s.converted_amount_minor, c.base_currency)}
                </strong>
              </div>
              <div>
                <small>Contribution</small>
                <strong>
                  {money(s.contribution_amount_minor, c.base_currency)}
                </strong>
              </div>
            </div>
            {s.original_currency !== c.base_currency && (
              <p className="muted">
                Conversion rate {s.conversion_rate} · {s.conversion_rate_source}{' '}
                · {s.conversion_rate_date}
              </p>
            )}
            {s.category_snapshot && (
              <p className="muted">Category: {s.category_snapshot}</p>
            )}
            {warnings?.some((w) => w.submission_id === s.id) && (
              <Notice>
                The same submitter attached identical evidence to another ledger
                transaction.
              </Notice>
            )}
            <div className="proof-links">
              {links
                ?.filter((link) => link.submission_id === s.id)
                .map((link) => {
                  const file = proofs?.find((p) => p.id === link.proof_id);
                  return (
                    file && (
                      <a
                        key={file.id}
                        className="text-link"
                        href={`/api/proofs/${file.id}`}
                      >
                        <Download size={15} /> {file.file_name}
                      </a>
                    )
                  );
                })}
            </div>
            {disputes
              ?.filter((d) => d.submission_id === s.id)
              .map((d) => (
                <div className="dispute-row" key={d.id}>
                  <strong>
                    {d.status === 'open' ? 'Open dispute' : 'Resolved dispute'}
                  </strong>
                  <p>{d.reason}</p>
                  {d.resolution && <small>Resolution: {d.resolution}</small>}
                </div>
              ))}
            {history?.some((h) => h.submission_id === s.id) && (
              <details className="disclosure">
                <summary>Review history</summary>
                <ul className="review-history">
                  {history
                    .filter((h) => h.submission_id === s.id)
                    .map((h) => (
                      <li key={h.id}>
                        <strong>{statusLabel(h.decision)}</strong> ·{' '}
                        {dateLabel(h.created_at, c.timezone)}
                        {h.reason && ` · ${h.reason}`}
                      </li>
                    ))}
                </ul>
              </details>
            )}
            {own && (
              <Link className="text-link" href={`/ledger/${s.transaction_id}`}>
                Open my ledger entry <ArrowRight size={15} />
              </Link>
            )}
            {(adjudicate || canFlag) && (
              <ActionForm
                action={reviewAction.bind(null, s.id, c.id)}
                className="review-form"
              >
                <Field label="Review action">
                  <select
                    name="decision"
                    defaultValue={adjudicate ? 'approve' : 'flag'}
                  >
                    {adjudicate && (
                      <>
                        <option value="approve">Approve</option>
                        <option value="reject">Reject</option>
                        <option value="request">Request more evidence</option>
                      </>
                    )}
                    {canFlag && <option value="flag">Flag as disputed</option>}
                  </select>
                </Field>
                <Field
                  label="Reason"
                  hint={
                    s.status === 'disputed'
                      ? 'Explain how you resolved the dispute.'
                      : 'Required for rejection, evidence requests, and disputes.'
                  }
                >
                  <input name="reason" maxLength={1000} />
                </Field>
                <Submit variant="secondary">
                  <ShieldCheck size={16} /> Record decision
                </Submit>
              </ActionForm>
            )}
            {disputedByMe && (
              <p className="muted">
                A different independent reviewer must resolve this dispute.
              </p>
            )}
          </article>
        );
      })}
    </div>
  );
}

function stat(data: Json, key: string) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  const value = data[key];
  return typeof value === 'string' || typeof value === 'number'
    ? String(value)
    : null;
}

export function CompetitionWrapped({
  c,
  reports,
  rankings,
  uid,
  participant,
}: {
  c: Competition;
  reports: Row<'wrapped_reports'>[];
  rankings: Rank[];
  uid: string;
  participant?: string;
}) {
  const individual = reports.find((r) => r.user_id === uid)?.statistics_json;
  const collective = reports.find((r) => r.user_id === null)?.statistics_json;
  if (!collective)
    return (
      <Empty title="Wrapped is still in the making">
        The recap appears after the final review deadline and uses finalized
        entries and ranks.
      </Empty>
    );
  const intro: Slide = {
    label: 'The round in review',
    value: c.name,
    share: 'My private challenge',
    names: true,
  };
  const personal: Slide[] = individual ? [intro] : [];
  const group: Slide[] = [intro];
  const add = (
    slides: Slide[],
    data: Json,
    key: string,
    label: string,
    format?: (value: string) => string,
    amount = false,
  ) => {
    const value = stat(data, key);
    if (value !== null)
      slides.push({
        label,
        value: format ? format(value) : value,
        amount,
        share: amount ? 'Earnings recorded' : undefined,
      });
  };
  const currency = (value: string) => money(value, c.base_currency);
  if (individual) {
    add(personal, individual, 'gross', 'Eligible earnings', currency, true);
    if (c.scoring_type === 'net')
      add(personal, individual, 'net', 'Net earnings', currency, true);
    add(personal, individual, 'payments', 'Accepted payments');
    add(personal, individual, 'largest', 'Largest payment', currency, true);
    add(personal, individual, 'best_day', 'Best earning day');
    add(personal, individual, 'top_category', 'Leading income category');
    add(
      personal,
      individual,
      'growth',
      'Earnings growth across the round',
      (p) => `${p}%`,
    );
    add(personal, individual, 'earning_days', 'Days with accepted earnings');
    add(
      personal,
      individual,
      'progress',
      'Share of target reached',
      (p) => `${p}%`,
    );
    add(personal, individual, 'rank', 'Final rank', (rank) => `#${rank}`);
    const history =
      typeof individual === 'object' && !Array.isArray(individual)
        ? individual.rank_history
        : null;
    if (Array.isArray(history) && history.length > 1) {
      const from = stat(history[0], 'rank'),
        to = stat(history.at(-1) ?? null, 'rank');
      if (from && to)
        personal.push({
          label: 'Rank progression',
          value: `#${from} → #${to}`,
        });
    }
    if (Number(stat(individual, 'earning_days')) > 1)
      personal.push({
        label: 'Consistency milestone',
        value: `${stat(individual, 'earning_days')} earning days`,
      });
    personal.push({ label: 'Round complete', value: 'That’s a wrap.' });
  }
  add(group, collective, 'duration_days', 'Days in the challenge');
  add(group, collective, 'participant_count', 'Participants');
  add(group, collective, 'gross', 'Combined earnings', currency, true);
  if (c.scoring_type === 'net')
    add(group, collective, 'net', 'Combined net earnings', currency, true);
  add(group, collective, 'payments', 'Accepted payments');
  add(group, collective, 'best_day', 'Highest-earning day');
  add(group, collective, 'leader_count', 'Leaders across the round');
  const comeback = stat(collective, 'comeback');
  const comebackPerson = rankings.find(
    (row) => row.user_id === stat(collective, 'comeback_user'),
  );
  if (comeback && comebackPerson)
    group.push({
      label: 'Largest rank comeback',
      value: `${comeback} ${comeback === '1' ? 'place' : 'places'}`,
      caption: comebackPerson.display_name ?? undefined,
    });
  const winners = rankings.filter((row) => row.rank === 1);
  if (winners.length)
    group.push({
      label: winners.length === 1 ? 'Winner' : 'Co-winners',
      value: winners.map((row) => row.display_name || 'Participant').join(', '),
      names: true,
      share:
        winners.length === 1
          ? 'A winner was crowned'
          : `${winners.length} co-winners`,
    });
  if (rankings.length)
    group.push({
      label: 'Final standings',
      value: rankings
        .filter((row) => row.rank != null)
        .slice(0, 5)
        .map((row) => `#${row.rank} ${row.display_name}`)
        .join(' · '),
      names: true,
      share: 'Final standings recorded',
    });
  return (
    <Wrapped
      challenge={c.name}
      participant={participant}
      personal={personal}
      group={group}
    />
  );
}
