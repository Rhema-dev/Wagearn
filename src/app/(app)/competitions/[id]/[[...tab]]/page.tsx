import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  FilePlus2,
  LockKeyhole,
  Settings,
  Trophy,
  UsersRound,
} from 'lucide-react';
import {
  competitionAction,
  invitationDecision,
  inviteAction,
  reviewAction,
} from '@/app/actions';
import { account } from '@/lib/supabase/server';
import {
  deadlineLabel,
  earningDays,
  effectiveStatus,
  requestTime,
} from '@/lib/data';
import { dateLabel, localInput, rangeFor } from '@/lib/dates';
import {
  decimalAmount,
  expenseCategories,
  incomeCategories,
  kindLabel,
  money,
  scoringLabels,
  statusLabel,
  type Kind,
  type currencies,
} from '@/lib/finance';
import { handle, uuid } from '@/lib/form';
import { ChallengeWizard } from '@/components/challenge-wizard';
import { AccountRematch } from '@/components/rematch';
import {
  Avatar,
  Button,
  Empty,
  Field,
  Notice,
  PageHeading,
} from '@/components/ui';
import { ActionForm, Submit } from '@/components/forms';
import { Metric } from '@/components/dashboard';
import {
  EarningDaysBoard,
  EarningDaysSummary,
} from '@/components/earning-days';
import {
  CompetitionWrapped,
  RankFilters,
  Ranks,
  Reviews,
  Timeline,
} from '@/components/competition-data';
import { LiveCompetition } from '@/components/live-competition';
import { Rules } from '@/components/rules';

const tabs = [
  ['', 'Overview'],
  ['leaderboard', 'Leaderboard'],
  ['earning-days', 'Earning days'],
  ['transactions', 'Transactions'],
  ['analytics', 'Analytics'],
  ['participants', 'Participants'],
  ['rules', 'Rules'],
  ['verification', 'Verification'],
  ['wrapped', 'Wrapped'],
  ['settings', 'Settings'],
];
const events: Record<string, string> = {
  rules_saved: 'Rules saved',
  published: 'Challenge published',
  participant_joined: 'Participant joined',
  participant_withdrew: 'Participant withdrew',
  earnings_submitted: 'Earnings submitted',
  earnings_accepted: 'Earnings accepted',
  review_flag: 'Submission disputed',
  review_reject: 'Submission rejected',
  review_request: 'More evidence requested',
  started: 'Challenge started',
  under_review: 'Final review opened',
  completed: 'Challenge completed',
  cancelled: 'Challenge cancelled',
};

export default async function CompetitionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; tab?: string[] }>;
  searchParams: Promise<{
    period?: string;
    start?: string;
    end?: string;
    publish?: string;
    opponent?: string;
  }>;
}) {
  const [{ id, tab }, query] = await Promise.all([params, searchParams]);
  const active = tab?.[0] || '';
  if (
    !uuid.safeParse(id).success ||
    (tab?.length ?? 0) > 1 ||
    !tabs.some(([route]) => route === active)
  )
    notFound();
  const root = `/competitions/${id}`;
  const { db, uid, profile } = await account(
    active ? `${root}/${active}` : root,
  );
  const [{ data: c }, { data: roles }, { data: mine }] = await Promise.all([
    db.from('competitions').select('*').eq('id', id).maybeSingle(),
    db
      .from('competition_roles')
      .select('*')
      .eq('competition_id', id)
      .eq('user_id', uid),
    db
      .from('competition_members')
      .select('*')
      .eq('competition_id', id)
      .eq('user_id', uid)
      .maybeSingle(),
  ]);
  if (!c || !mine) notFound();
  const [{ data: rules }, { data: peers }] = await Promise.all([
    db
      .from('competition_rules')
      .select('*')
      .eq('competition_id', id)
      .eq('version', c.rule_version)
      .single(),
    db.rpc('member_profiles', { cid: id }),
  ]);
  if (!rules) notFound();
  const people = peers ?? [];
  const organizer = roles?.some((role) => role.role === 'organizer') ?? false;
  const status = effectiveStatus(c);
  const now = requestTime().getTime();
  const registration =
    (status === 'draft' || status === 'scheduled') &&
    now < Date.parse(c.starts_at);
  const href = (tabName: string) => (tabName ? `${root}/${tabName}` : root);
  const reviewClosed = now >= Date.parse(c.review_deadline);
  const rankUrl = href('leaderboard');
  const currentRules = mine.accepted_rule_version === c.rule_version;
  const roundEnded = status === 'under_review' || status === 'completed';
  const time =
    status === 'draft'
      ? 'Draft'
      : status === 'scheduled'
        ? `Starts ${dateLabel(c.starts_at, c.timezone)}`
        : status === 'completed'
          ? 'Final results'
          : status === 'cancelled'
            ? 'Cancelled'
            : status === 'under_review'
              ? `Final review · ${deadlineLabel(c.review_deadline)}`
              : deadlineLabel(c.ends_at);
  let body: React.ReactNode;

  if (active === 'leaderboard') {
    const { data } = await db.rpc('get_leaderboard', {
      cid: id,
      ...rangeFor(query.period, c.timezone, query.start, query.end),
    });
    body = (
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Leaderboard</h2>
            <p>
              {status === 'completed'
                ? 'Final standings. Filter a period to see how earnings were distributed.'
                : 'Live standings. Pending and disputed entries are excluded.'}{' '}
              Ties share a dense rank.
            </p>
          </div>
        </div>
        <RankFilters {...query} />
        <Ranks rows={data ?? []} c={c} uid={uid} />
      </section>
    );
  } else if (active === 'earning-days') {
    const rows = await earningDays(db, id);
    body = (
      <>
        <EarningDaysSummary rows={rows} uid={uid} finished={roundEnded} />
        <EarningDaysBoard
          rows={rows}
          uid={uid}
          timezone={c.timezone}
          finished={roundEnded}
          logHref={
            status === 'active' &&
            currentRules &&
            mine.membership_status === 'joined'
              ? '/ledger/new'
              : undefined
          }
        />
      </>
    );
  } else if (active === 'rules') {
    body = (
      <section className="panel form-panel">
        <div className="panel-heading">
          <div>
            <h2>Challenge rules</h2>
            <p>
              {registration
                ? 'Rule changes require participants to accept the updated version.'
                : 'Financial rules are locked for this round.'}
            </p>
          </div>
          <LockKeyhole size={21} />
        </div>
        <Rules rules={rules} competition={c} />
        {registration &&
          !currentRules &&
          mine.membership_status !== 'withdrawn' && (
            <ActionForm
              action={competitionAction.bind(null, 'accept_rules', id)}
            >
              <input type="hidden" name="version" value={rules.version} />
              <label className="check">
                <input type="checkbox" name="consent" required /> I accept these
                rules and sharing terms.
              </label>
              <Submit>Accept updated rules</Submit>
            </ActionForm>
          )}
      </section>
    );
  } else if (active === 'participants') {
    const opponent =
      c.competition_type === 'duel'
        ? handle.safeParse(query.opponent).data
        : undefined;
    const invites = organizer
      ? await db
          .from('invitations')
          .select(
            'id,invited_user_id,status,expires_at,use_count,max_uses,referee',
          )
          .eq('competition_id', id)
          .order('expires_at', { ascending: false })
          .limit(75)
      : { data: [] };
    body = (
      <div className="detail-columns">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Participants</h2>
              <p>Private members and designated referees</p>
            </div>
            <UsersRound size={20} />
          </div>
          <ul className="activity-rows">
            {people.map((p, index) => (
              <li key={p.id}>
                <Avatar
                  name={p.display_name || 'Participant'}
                  path={p.avatar_path}
                  index={index}
                />
                <div>
                  {p.username ? (
                    <Link
                      className="table-link"
                      href={`/profile/${p.username}?challenge=${id}`}
                    >
                      {p.display_name}
                    </Link>
                  ) : (
                    <strong>{p.display_name}</strong>
                  )}
                  <small>
                    {p.membership_status === 'referee'
                      ? 'Referee'
                      : p.membership_status === 'withdrawn'
                        ? 'Withdrawn'
                        : 'Participant'}
                    {p.id === c.created_by ? ' · Organizer' : ''}
                  </small>
                </div>
              </li>
            ))}
          </ul>
          {!organizer &&
            mine.membership_status !== 'withdrawn' &&
            (registration || status === 'active') && (
              <ActionForm action={competitionAction.bind(null, 'withdraw', id)}>
                <Submit variant="secondary">
                  {registration ? 'Leave challenge' : 'Withdraw from challenge'}
                </Submit>
              </ActionForm>
            )}
        </section>
        <section className="panel form-panel">
          <div className="panel-heading">
            <div>
              <h2>Invitations</h2>
              <p>
                {registration
                  ? 'Invite friends before the challenge starts.'
                  : 'Registration has closed.'}
              </p>
            </div>
          </div>
          {organizer && registration && (
            <ActionForm action={inviteAction.bind(null, id)}>
              <Field
                label="Exact username (optional)"
                hint="Leave blank to create a shareable link."
              >
                <input
                  name="username"
                  placeholder="alexm"
                  maxLength={24}
                  defaultValue={opponent}
                />
              </Field>
              <label className="check">
                <input type="checkbox" name="neutral" /> Invite this person as a
                neutral referee
              </label>
              <Submit>Create invitation</Submit>
            </ActionForm>
          )}
          {invites.data?.length ? (
            <ul className="invite-rows">
              {invites.data.map((i) => (
                <li key={i.id}>
                  <div>
                    <strong>
                      {i.referee
                        ? 'Referee invitation'
                        : i.invited_user_id
                          ? 'Username invitation'
                          : 'Shareable link'}
                    </strong>
                    <small>
                      {statusLabel(i.status)} · {i.use_count}/{i.max_uses} used
                      · Expires {dateLabel(i.expires_at, c.timezone)}
                    </small>
                  </div>
                  {i.status === 'open' && i.use_count < i.max_uses && (
                    <ActionForm
                      action={invitationDecision.bind(null, i.id, 'revoked')}
                    >
                      <Submit variant="secondary">Revoke</Submit>
                    </ActionForm>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      </div>
    );
  } else if (active === 'transactions') {
    const { data } = await db.rpc('accepted_entries', { cid: id });
    const { data: own } = await db
      .from('competition_submissions')
      .select('id,transaction_id,status,converted_amount_minor,version')
      .eq('competition_id', id)
      .eq('submitted_by', uid)
      .order('version', { ascending: false });
    body = (
      <div className="detail-columns">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Accepted entries</h2>
              <p>
                {rules.sharing_policy === 'details'
                  ? 'Financial details allowed by the challenge rules.'
                  : 'Challenge sharing is limited to aggregated earnings.'}
              </p>
            </div>
          </div>
          {data?.length ? (
            <ul className="activity-rows">
              {data.map((entry) => (
                <li key={entry.id}>
                  <div>
                    <strong>
                      {entry.title || kindLabel[entry.transaction_type as Kind]}
                    </strong>
                    <small>
                      {people.find((p) => p.id === entry.submitted_by)
                        ?.display_name || 'Participant'}{' '}
                      ·{' '}
                      {entry.occurred_at &&
                        dateLabel(entry.occurred_at, c.timezone)}
                    </small>
                    {entry.id &&
                      entry.submitted_by !== uid &&
                      !reviewClosed &&
                      ['active', 'under_review'].includes(status) &&
                      mine.membership_status !== 'withdrawn' &&
                      currentRules && (
                        <details className="disclosure">
                          <summary>Challenge this entry</summary>
                          <ActionForm
                            action={reviewAction.bind(null, entry.id, id)}
                          >
                            <input type="hidden" name="decision" value="flag" />
                            <Field label="Reason">
                              <input
                                name="reason"
                                minLength={3}
                                maxLength={1000}
                                required
                              />
                            </Field>
                            <Submit variant="secondary">Dispute entry</Submit>
                          </ActionForm>
                        </details>
                      )}
                  </div>
                  <b>{money(entry.amount_minor ?? '0', c.base_currency)}</b>
                </li>
              ))}
            </ul>
          ) : (
            <Empty
              title={
                rules.sharing_policy === 'aggregate'
                  ? 'See the leaderboard for totals'
                  : 'No accepted entries yet'
              }
              href={rankUrl}
              label="View leaderboard"
            />
          )}
        </section>
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>My submissions</h2>
              <p>Your entry and review status</p>
            </div>
          </div>
          {own?.length ? (
            <ul className="activity-rows">
              {own.map((s) => (
                <li key={s.id}>
                  <div>
                    <Link
                      className="table-link"
                      href={`/ledger/${s.transaction_id}`}
                    >
                      Ledger entry · version {s.version}
                    </Link>
                    <small>{statusLabel(s.status)}</small>
                  </div>
                  <b>{money(s.converted_amount_minor, c.base_currency)}</b>
                </li>
              ))}
            </ul>
          ) : (
            <Empty
              title="You haven’t submitted an entry"
              href="/ledger/new"
              label="Log earnings"
            />
          )}
        </section>
      </div>
    );
  } else if (active === 'verification') {
    body = (
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Verification</h2>
            <p>
              Review original amounts, currency conversions, and proof against
              the{' '}
              <Link className="text-link" href={href('rules')}>
                challenge rules
              </Link>
              .
            </p>
          </div>
        </div>
        <Reviews db={db} c={c} people={people} uid={uid} />
      </section>
    );
  } else if (active === 'settings') {
    const canEdit = organizer && (status === 'draft' || registration);
    const ordinaryIncome = new Set(
        incomeCategories.map((name) => name.toLowerCase()),
      ),
      ordinaryExpense = new Set(
        expenseCategories.map((name) => name.toLowerCase()),
      );
    const defaults = {
      name: c.name,
      description: c.description,
      cover_path: c.cover_path ?? '',
      competition_type: c.competition_type as 'group' | 'duel',
      timezone: c.timezone,
      starts_at: localInput(c.starts_at, c.timezone),
      ends_at: localInput(c.ends_at, c.timezone),
      duration: 'custom' as const,
      start_mode: 'scheduled' as const,
      scoring_type: c.scoring_type as 'gross' | 'net' | 'target',
      target_amount: c.target_amount_minor
        ? decimalAmount(c.target_amount_minor, c.base_currency)
        : '',
      base_currency: c.base_currency as (typeof currencies)[number],
      verification_mode: c.verification_mode as 'verified' | 'trust',
      grace_hours: Math.round(
        (new Date(c.submission_deadline).getTime() -
          new Date(c.ends_at).getTime()) /
          3600000,
      ),
      allowed_income_categories: rules.allowed_income_categories.filter(
        (item) => ordinaryIncome.has(item),
      ),
      eligible_expense_categories: rules.eligible_expense_categories.filter(
        (item) => ordinaryExpense.has(item),
      ),
      custom_income: rules.allowed_income_categories
        .filter((item) => !ordinaryIncome.has(item))
        .join(', '),
      custom_expenses: rules.eligible_expense_categories
        .filter((item) => !ordinaryExpense.has(item))
        .join(', '),
      custom_rules: rules.custom_rules,
      sharing_policy: rules.sharing_policy as 'aggregate' | 'details',
      proof_required: rules.proof_required,
      refund_policy: rules.refund_policy,
    };
    body = (
      <>
        {query.publish === 'retry' && (
          <Notice>
            The draft was saved. Check the schedule and try publishing again.
          </Notice>
        )}
        {status === 'draft' && organizer && (
          <div className="panel form-panel">
            <div className="panel-heading">
              <div>
                <h2>Publish draft</h2>
                <p>Open your challenge using the saved rules and schedule.</p>
              </div>
            </div>
            <ActionForm action={competitionAction.bind(null, 'publish', id)}>
              <Submit>Publish challenge</Submit>
            </ActionForm>
          </div>
        )}
        {canEdit && <ChallengeWizard id={id} defaults={defaults} />}
        <div className="detail-columns dashboard-section">
          {organizer &&
            !reviewClosed &&
            !['cancelled', 'completed'].includes(status) && (
              <section className="panel form-panel">
                <div className="panel-heading">
                  <div>
                    <h2>Cancel challenge</h2>
                    <p>
                      The reason will be visible to members and previous entries
                      will be preserved.
                    </p>
                  </div>
                </div>
                <ActionForm action={competitionAction.bind(null, 'cancel', id)}>
                  <Field label="Cancellation reason">
                    <textarea
                      name="reason"
                      minLength={3}
                      maxLength={1000}
                      required
                    />
                  </Field>
                  <Submit variant="danger">Cancel challenge</Submit>
                </ActionForm>
              </section>
            )}
          {status === 'completed' && (
            <AccountRematch id={id} zone={c.timezone} />
          )}
          <section className="panel form-panel">
            <div className="panel-heading">
              <div>
                <h2>Report a participant</h2>
                <p>Send a report to the Wagearn operator.</p>
              </div>
            </div>
            {people.some((p) => p.id !== uid) ? (
              <ActionForm action={competitionAction.bind(null, 'report', id)}>
                <Field label="Participant">
                  <select name="target" required>
                    {people
                      .filter((p) => p.id !== uid)
                      .map((p) => (
                        <option key={p.id} value={p.id ?? ''}>
                          {p.display_name}
                        </option>
                      ))}
                  </select>
                </Field>
                <Field label="Reason">
                  <textarea
                    name="reason"
                    required
                    minLength={3}
                    maxLength={1000}
                  />
                </Field>
                <label className="check">
                  <input type="checkbox" name="block" /> Also block profile
                  lookup and future invitations
                </label>
                <Submit variant="secondary">Send report</Submit>
              </ActionForm>
            ) : (
              <p className="muted">
                There are no other participants in this round.
              </p>
            )}
          </section>
        </div>
      </>
    );
  } else if (active === 'wrapped') {
    const [reports, rankings] =
      status === 'completed'
        ? await Promise.all([
            db.from('wrapped_reports').select('*').eq('competition_id', id),
            db.rpc('get_leaderboard', { cid: id }),
          ])
        : [{ data: [] }, { data: [] }];
    body = (
      <>
        <CompetitionWrapped
          c={c}
          reports={reports.data ?? []}
          rankings={rankings.data ?? []}
          uid={uid}
          participant={profile.display_name ?? undefined}
        />
        {status === 'completed' && (
          <div className="dashboard-section">
            <AccountRematch id={id} zone={c.timezone} />
          </div>
        )}
      </>
    );
  } else if (active === 'analytics') {
    const [{ data: ranks }, { data: days }, { data: snapshots }] =
      await Promise.all([
        db.rpc('get_leaderboard', { cid: id }),
        db.rpc('competition_timeline', { cid: id }),
        db
          .from('leaderboard_snapshots')
          .select('snapshot_at,rank')
          .eq('competition_id', id)
          .eq('user_id', uid)
          .order('snapshot_at', { ascending: false })
          .limit(14),
      ]);
    const stats = ranks?.reduce(
      (sum, r) => ({
        income: sum.income + BigInt(r.gross || '0'),
        spend: sum.spend + BigInt(r.expenses || '0'),
        score: sum.score + BigInt(r.score || '0'),
      }),
      { income: 0n, spend: 0n, score: 0n },
    );
    const payments = days?.reduce((sum, d) => sum + (d.payments ?? 0), 0) ?? 0;
    body = (
      <>
        <div className="metric-grid">
          <Metric
            label="Collective gross earnings"
            value={money(stats?.income ?? 0n, c.base_currency)}
          />
          <Metric
            label="Deducted expenses"
            value={money(stats?.spend ?? 0n, c.base_currency)}
            kind="expenses"
          />
          <Metric
            label="Accepted payments"
            value={String(payments)}
            kind="net"
          />
        </div>
        <div className="detail-columns dashboard-section">
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>Collective earnings timeline</h2>
                <p>Accepted income · {c.timezone}</p>
              </div>
            </div>
            <Timeline db={db} c={c} />
          </section>
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>Your rank history</h2>
                <p>Recorded snapshots</p>
              </div>
            </div>
            {snapshots?.length ? (
              <ul className="activity-rows">
                {snapshots.map((s) => (
                  <li key={s.snapshot_at}>
                    <span>{dateLabel(s.snapshot_at, c.timezone)}</span>
                    <b>{s.rank ? `#${s.rank}` : '—'}</b>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty title="No rank history yet">
                Snapshots are recorded while the challenge is active.
              </Empty>
            )}
          </section>
        </div>
      </>
    );
  } else {
    const [{ data: ranks }, { data: activity }, streaks] = await Promise.all([
      db.rpc('get_leaderboard', { cid: id }),
      db
        .from('activities')
        .select('*')
        .eq('competition_id', id)
        .order('created_at', { ascending: false })
        .limit(8),
      status === 'active' || roundEnded ? earningDays(db, id) : null,
    ]);
    const myRank = ranks?.find((row) => row.user_id === uid),
      leaders = ranks?.filter((row) => row.rank === 1) ?? [],
      nextRank =
        myRank?.rank && myRank.rank > 1
          ? ranks?.find((row) => row.rank === myRank.rank! - 1)
          : undefined;
    const total =
      ranks?.reduce((sum, row) => sum + BigInt(row.gross ?? '0'), 0n) ?? 0n;
    const gap =
      nextRank && myRank?.score != null && nextRank.score != null
        ? BigInt(nextRank.score) - BigInt(myRank.score)
        : null;
    body = (
      <>
        <div className="metric-grid">
          <Metric
            label="Your rank"
            value={myRank?.rank ? `#${myRank.rank}` : '—'}
            note={
              gap !== null
                ? `${money(gap, c.base_currency)} to tie the next rank`
                : leaders.length
                  ? `${leaders[0].display_name || 'Participant'} leads${leaders.length > 1 ? ` with ${leaders.length - 1} co-leader${leaders.length === 2 ? '' : 's'}` : ''}`
                  : 'Standings include members who accepted the rules'
            }
          />
          <Metric
            label="Your score"
            value={
              c.scoring_type === 'target'
                ? `${myRank?.progress ?? '0'}%`
                : money(myRank?.score ?? '0', c.base_currency)
            }
            kind="net"
            note={scoringLabels[c.scoring_type]}
          />
          <Metric
            label="Collective gross"
            value={money(total, c.base_currency)}
            note="Accepted income in the challenge"
          />
        </div>
        <EarningDaysSummary
          rows={streaks}
          uid={uid}
          finished={roundEnded}
          href={href('earning-days')}
        />
        {myRank?.progress != null && (
          <div className="panel milestone">
            <div>
              <strong>Target progress</strong>
              <span>{myRank.progress}% achieved</span>
            </div>
            <progress
              max={100}
              value={Math.max(0, Math.min(Number(myRank.progress), 100))}
              aria-label="Target completion"
            />
          </div>
        )}
        {status === 'completed' && (
          <Button asChild>
            <Link href={href('wrapped')}>
              Play Financial Wrapped <ArrowRight size={17} />
            </Link>
          </Button>
        )}
        <div className="detail-columns dashboard-section">
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>Earnings timeline</h2>
                <p>Accepted income · {c.timezone}</p>
              </div>
            </div>
            <Timeline db={db} c={c} />
          </section>
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>Challenge activity</h2>
                <p>Recent activity for this circle</p>
              </div>
            </div>
            {activity?.length ? (
              <ul className="activity-rows">
                {activity.map((event) => (
                  <li key={event.id}>
                    <div>
                      <strong>
                        {events[event.activity_type] ||
                          statusLabel(event.activity_type)}
                      </strong>
                      <small>{dateLabel(event.created_at, c.timezone)}</small>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">No activity yet.</p>
            )}
          </section>
        </div>
      </>
    );
  }
  return (
    <>
      <LiveCompetition id={id} />
      <Link href="/competitions" className="back-link">
        <ArrowLeft size={16} /> All challenges
      </Link>
      <div
        className="competition-header"
        style={
          c.cover_path
            ? {
                backgroundImage: `linear-gradient(#152a21e8,#152a21eb),url(${JSON.stringify(c.cover_path)})`,
              }
            : undefined
        }
      >
        <PageHeading
          eyebrow={`${c.competition_type === 'duel' ? 'HEAD-TO-HEAD' : 'FREE-FOR-ALL'} · ${c.base_currency}`}
          title={c.name}
          description={c.description || 'Private earnings challenge'}
          action={
            <div className="inline-actions">
              <Button asChild variant="secondary" size="small">
                <Link href={href('settings')} aria-label="Challenge settings">
                  <Settings size={17} />
                </Link>
              </Button>
              {['active', 'under_review'].includes(status) && (
                <Button asChild size="small">
                  <Link href="/ledger/new">
                    <FilePlus2 size={17} /> Log earnings
                  </Link>
                </Button>
              )}
            </div>
          }
        />
        <div className="competition-top-meta">
          <span className={`status status-${status}`}>
            {statusLabel(status)}
          </span>
          <span>
            <Trophy size={15} /> {time}
          </span>
          <span>
            {people.filter((p) => p.membership_status === 'joined').length}{' '}
            participants
          </span>
        </div>
      </div>
      <nav className="competition-tabs" aria-label="Challenge views">
        {tabs
          .filter(([name]) => name !== 'wrapped' || status === 'completed')
          .map(([name, label]) => (
            <Link
              key={label}
              href={href(name)}
              aria-current={active === name ? 'page' : undefined}
            >
              {label}
            </Link>
          ))}
      </nav>
      {status === 'cancelled' && <Notice>{c.cancellation_reason}</Notice>}
      {!currentRules && (
        <Notice>
          {registration ? (
            <>
              Rules changed.{' '}
              <Link className="text-link" href={href('rules')}>
                Review and accept them
              </Link>{' '}
              before the start.
            </>
          ) : (
            'This membership did not accept the final rules before the challenge started.'
          )}
        </Notice>
      )}
      {status === 'under_review' && (
        <Notice>
          Final standings lock at {dateLabel(c.review_deadline, c.timezone)}.
          Unresolved and disputed entries will be excluded.
        </Notice>
      )}
      {body}
    </>
  );
}
