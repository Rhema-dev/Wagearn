import { Dashboard, type ChallengeCard } from '@/components/dashboard';
import { EarningDaysSummary } from '@/components/earning-days';
import { account } from '@/lib/supabase/server';
import {
  deadlineLabel,
  earningDays,
  effectiveStatus,
  ledgerRows,
} from '@/lib/data';
import {
  currencies,
  kindLabel,
  ledgerStats,
  money,
  type Kind,
} from '@/lib/finance';
import { dateLabel } from '@/lib/dates';

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ currency?: string; start?: string; end?: string }>;
}) {
  const { db, profile, uid } = await account();
  const query = await searchParams;
  const currency =
    currencies.find((code) => code === query.currency) ||
    profile.preferred_currency;
  const [entries, competitions, invites, reviews] = await Promise.all([
    ledgerRows(db),
    db
      .from('competitions')
      .select('*')
      .in('status', ['scheduled', 'active', 'under_review'])
      .order('starts_at')
      .limit(8),
    db
      .from('invitations')
      .select('id', { count: 'exact', head: true })
      .eq('invited_user_id', uid)
      .eq('status', 'open')
      .eq('use_count', 0)
      .gt('expires_at', new Date().toISOString()),
    db
      .from('competition_submissions')
      .select('id', { count: 'exact', head: true })
      .neq('submitted_by', uid)
      .in('status', ['pending', 'disputed']),
  ]);
  const results = await Promise.all(
    (competitions.data ?? []).map(async (c): Promise<ChallengeCard> => {
      const [ranks, people] = await Promise.all([
        db.rpc('get_leaderboard', { cid: c.id }),
        db.rpc('member_profiles', { cid: c.id }),
      ]);
      const mine = ranks.data?.find((row) => row.user_id === uid);
      const status = effectiveStatus(c);
      return {
        id: c.id,
        name: c.name,
        description: c.description,
        currency: c.base_currency,
        status,
        rank: mine?.rank,
        score:
          mine?.score == null
            ? null
            : c.scoring_type === 'target'
              ? `${mine.progress}%`
              : money(mine.score, c.base_currency),
        leader: ranks.data?.find((row) => row.rank === 1)?.display_name,
        people: people.data
          ?.filter((p) => p.membership_status === 'joined')
          .map((p) => p.display_name || p.username || 'Participant'),
        time:
          status === 'scheduled'
            ? `Starts ${dateLabel(c.starts_at, c.timezone)}`
            : deadlineLabel(
                status === 'under_review' ? c.review_deadline : c.ends_at,
              ),
        goal: mine?.progress == null ? undefined : Number(mine.progress),
      };
    }),
  );
  const activeRound = results.find(
    (round) => round.status === 'active' && round.rank != null,
  );
  const streaks = activeRound ? await earningDays(db, activeRound.id) : null;
  const stats = ledgerStats(
    entries,
    currency,
    profile.timezone,
    query.start,
    query.end,
  );
  return (
    <Dashboard
      name={(profile.display_name || 'Wagearn member').split(' ')[0]}
      currency={currency}
      income={stats.income.toString()}
      expenses={(stats.business + stats.personal).toString()}
      net={stats.net.toString()}
      points={stats.chart}
      challenges={results}
      earningStreak={
        activeRound && (
          <EarningDaysSummary
            rows={streaks}
            uid={uid}
            round={activeRound.name}
            href={`/competitions/${activeRound.id}/earning-days`}
          />
        )
      }
      activities={stats.filtered.slice(0, 5).map((entry) => ({
        title: entry.title,
        meta: `${kindLabel[entry.transaction_type as Kind]} · ${dateLabel(entry.occurred_at, profile.timezone)}`,
        amount: money(entry.amount_minor, entry.currency),
      }))}
      invites={invites.count ?? 0}
      reviews={reviews.count ?? 0}
      start={query.start}
      end={query.end}
    />
  );
}
