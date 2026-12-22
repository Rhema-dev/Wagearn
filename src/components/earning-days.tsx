import Link from 'next/link';
import { ArrowRight, CalendarCheck, Check, Flame, Trophy } from 'lucide-react';
import type { RpcRow } from '@/lib/database.types';
import { Avatar, Button, Empty, Notice } from './ui';

type EarningDaysRow = RpcRow<'earning_days_leaderboard'>;
const milestones = [
  { days: 1, label: 'First earning day' },
  { days: 3, label: '3-day streak' },
  { days: 7, label: '7-day streak' },
];

function days(count: number) {
  return `${count} ${count === 1 ? 'day' : 'days'}`;
}

export function EarningDaysSummary({
  rows,
  uid,
  round,
  href,
  finished = false,
}: {
  rows: EarningDaysRow[] | null;
  uid: string;
  round?: string;
  href?: string;
  finished?: boolean;
}) {
  const mine = rows?.find((row) => row.user_id === uid);
  if (!mine) return null;
  const streak = mine.best_streak ?? 0;
  const earned = mine.earning_days ?? 0;
  const leaders = rows?.filter((row) => row.day_rank === 1) ?? [];
  const leader = leaders[0];
  const gap = (leader?.earning_days ?? 0) - earned;
  const rankNote = !leader
    ? 'No ranked players'
    : mine.day_rank === 1
      ? leaders.length > 1
        ? 'Tied for first place'
        : 'First place'
      : `${days(gap)} behind ${leader.display_name || 'the leader'}`;

  return (
    <section className="earning-summary">
      <div className="earning-summary-heading">
        <div>
          <h2>Your earning streak</h2>
          {round && <p>{round}</p>}
        </div>
        {href && (
          <Button asChild size="small">
            <Link href={href}>
              Compare earning days <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </Button>
        )}
      </div>
      <dl className="earning-stats">
        <div>
          <dt>
            <Flame size={17} aria-hidden="true" />{' '}
            {finished ? 'Streak at round end' : 'Current streak'}
          </dt>
          <dd>{days(mine.current_streak ?? 0)}</dd>
        </div>
        <div>
          <dt>
            <CalendarCheck size={17} aria-hidden="true" /> Personal best
          </dt>
          <dd>{days(streak)}</dd>
        </div>
        <div>
          <dt>
            <Trophy size={17} aria-hidden="true" /> Earning days
          </dt>
          <dd>{earned}</dd>
          <dd className="earning-rank-note">{rankNote}</dd>
        </div>
      </dl>
      <ul className="earning-milestones" aria-label="Streak milestones">
        {milestones.map((milestone) => (
          <li
            key={milestone.days}
            className={streak >= milestone.days ? 'earned' : undefined}
          >
            {streak >= milestone.days ? (
              <Check size={14} aria-hidden="true" />
            ) : (
              <span className="earning-milestone-dot" aria-hidden="true" />
            )}
            {milestone.label}
            <span className="sr-only">
              {streak >= milestone.days ? ', earned' : ', locked'}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function EarningDaysBoard({
  rows,
  uid,
  timezone,
  finished = false,
  logHref,
}: {
  rows: EarningDaysRow[] | null;
  uid: string;
  timezone: string;
  finished?: boolean;
  logHref?: string;
}) {
  return (
    <section className="panel dashboard-section">
      <div className="panel-heading">
        <div>
          <h2>Earning days leaderboard</h2>
          <p>
            Each day with accepted income counts once. Consecutive days build a
            streak.
          </p>
          <p>Days follow {timezone}. Tied totals share a rank.</p>
        </div>
      </div>
      {rows === null ? (
        <Notice>
          The earning days leaderboard is temporarily unavailable.
        </Notice>
      ) : !rows.some((row) => row.day_rank != null) ? (
        <Empty
          title="No earning days recorded"
          href={logHref}
          label="Log earnings"
        >
          Earning days appear here once income is accepted into the round.
        </Empty>
      ) : (
        <div
          className="table-scroll earning-board"
          role="region"
          aria-label="Earning days standings"
          tabIndex={0}
        >
          <table aria-label="Earning days standings">
            <thead>
              <tr>
                <th scope="col">Rank</th>
                <th scope="col">Participant</th>
                <th scope="col" className="numeric">
                  Earning days
                </th>
                <th scope="col" className="numeric">
                  {finished ? 'Streak at round end' : 'Current streak'}
                </th>
                <th scope="col" className="numeric">
                  Best streak
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => {
                const name = row.display_name || 'Participant';
                return (
                  <tr
                    key={row.user_id}
                    className={row.user_id === uid ? 'current-row' : undefined}
                  >
                    <td>
                      <span
                        className={
                          row.day_rank === 1 ? 'rank-first' : 'rank-number'
                        }
                      >
                        {row.day_rank == null ? '—' : `#${row.day_rank}`}
                      </span>
                    </td>
                    <td>
                      <div className="table-person">
                        <span
                          className="earning-board-avatar"
                          aria-hidden="true"
                        >
                          <Avatar
                            name={name}
                            path={row.avatar_path}
                            index={index}
                          />
                        </span>
                        <div>
                          <strong>{name}</strong>
                          <small>
                            {row.user_id === uid
                              ? 'You'
                              : row.username
                                ? `@${row.username}`
                                : 'Participant'}
                          </small>
                        </div>
                      </div>
                    </td>
                    <td className="numeric">
                      <strong>{row.earning_days}</strong>
                    </td>
                    <td className="numeric">{row.current_streak}</td>
                    <td className="numeric">{row.best_streak}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
