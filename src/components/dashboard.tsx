import Link from 'next/link';
import type { ReactNode } from 'react';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  CircleDollarSign,
  Flag,
  Plus,
  ShieldCheck,
  Trophy,
  Wallet,
} from 'lucide-react';
import { Avatar, Button, Empty, PageHeading } from './ui';
import { EarningsChart } from './earnings-chart';
import { CurrencySelect } from './forms';
import { money, statusLabel } from '@/lib/finance';

export type ChallengeCard = {
  id: string;
  name: string;
  description: string;
  currency: string;
  status: string;
  rank?: number | null;
  score?: string | null;
  leader?: string | null;
  people?: string[];
  time: string;
  goal?: number;
  href?: string;
};
export function ChallengeTile({
  challenge,
  index = 0,
}: {
  challenge: ChallengeCard;
  index?: number;
}) {
  return (
    <Link
      href={challenge.href || `/competitions/${challenge.id}`}
      className="challenge-tile"
    >
      <div className={`challenge-banner tile-${index % 3}`}>
        <span className="challenge-icon">
          <Trophy size={24} />
        </span>
        <span className={`status status-${challenge.status}`}>
          {statusLabel(challenge.status)}
        </span>
      </div>
      <div className="challenge-body">
        <div>
          <h3>{challenge.name}</h3>
          <ArrowUpRight size={17} />
        </div>
        <p>{challenge.description || 'Private earnings challenge'}</p>
        <div className="challenge-metadata">
          <span>
            <CalendarClock size={14} />
            {challenge.time}
          </span>
          {challenge.rank != null && (
            <span>
              <Trophy size={14} /> Rank {challenge.rank}
            </span>
          )}
          {challenge.score != null && (
            <span className="tile-score">{challenge.score}</span>
          )}
        </div>
        {challenge.goal !== undefined && (
          <progress
            value={Math.max(0, Math.min(challenge.goal, 100))}
            max={100}
            aria-label="Target progress"
          />
        )}
        <div className="challenge-footer">
          <div className="avatar-stack">
            {challenge.people?.slice(0, 4).map((name, i) => (
              <Avatar name={name} index={i} key={`${name}-${i}`} />
            ))}
          </div>
          {challenge.leader && <span>{challenge.leader} leads</span>}
        </div>
      </div>
    </Link>
  );
}

export function Metric({
  label,
  value,
  kind = 'income',
  note,
}: {
  label: string;
  value: string;
  kind?: 'income' | 'expenses' | 'net';
  note?: string;
}) {
  const Icon =
    kind === 'income'
      ? CircleDollarSign
      : kind === 'expenses'
        ? ArrowDownRight
        : Wallet;
  return (
    <article className="metric panel">
      <span className={`metric-icon ${kind}`}>
        <Icon size={19} />
      </span>
      <span>{label}</span>
      <strong>{value}</strong>
      {note && <small>{note}</small>}
    </article>
  );
}

export function FinanceFilters({
  currency,
  start,
  end,
}: {
  currency: string;
  start?: string;
  end?: string;
}) {
  return (
    <form className="filter-form">
      <label>
        <span>Currency</span>
        <CurrencySelect value={currency} />
      </label>
      <label>
        <span>From</span>
        <input
          aria-label="From date"
          type="date"
          name="start"
          defaultValue={start}
        />
      </label>
      <label>
        <span>To</span>
        <input aria-label="To date" type="date" name="end" defaultValue={end} />
      </label>
      <Button type="submit" variant="secondary" size="small">
        Apply
      </Button>
    </form>
  );
}

export function Dashboard({
  name,
  currency,
  income,
  expenses,
  net,
  points,
  challenges,
  earningStreak,
  activities,
  invites,
  reviews,
  start,
  end,
  demo = false,
}: {
  name: string;
  currency: string;
  income: string;
  expenses: string;
  net: string;
  points: { day: string; total: string }[];
  challenges: ChallengeCard[];
  earningStreak?: ReactNode;
  activities: { title: string; meta: string; amount?: string }[];
  invites: number;
  reviews: number;
  start?: string;
  end?: string;
  demo?: boolean;
}) {
  const newChallenge = demo
    ? '/signup?next=/competitions/new'
    : '/competitions/new';
  return (
    <>
      <PageHeading
        eyebrow="YOUR EARNINGS WORKSPACE"
        title={`Welcome, ${name}.`}
        description="A clear view of your earnings and the challenges you’re in."
        action={
          <Button asChild>
            <Link href={newChallenge}>
              <Plus size={18} /> New challenge
            </Link>
          </Button>
        }
      />
      {demo ? (
        <div className="demo-inline">
          <ShieldCheck size={16} /> You’re viewing a fictional workspace.{' '}
          <Link href="/signup">
            Create your own <ArrowUpRight size={14} />
          </Link>
        </div>
      ) : (
        <FinanceFilters currency={currency} start={start} end={end} />
      )}
      <div className="metric-grid">
        <Metric
          label="Gross earnings"
          value={money(income, currency)}
          note={`Recorded income · ${currency}`}
        />
        <Metric
          label="Tracked expenses"
          value={money(expenses, currency)}
          kind="expenses"
          note="Business and personal expenses"
        />
        <Metric
          label="Net earnings"
          value={money(net, currency)}
          kind="net"
          note="After business expenses and refunds"
        />
      </div>
      {earningStreak}
      <div className="dash-grid">
        <section className="panel chart-panel">
          <div className="panel-heading">
            <div>
              <h2>Earnings over time</h2>
              <p>Recorded income in {currency}</p>
            </div>
            <Link
              className="text-link"
              href={
                demo
                  ? '/demo?view=analytics'
                  : `/analytics?currency=${currency}`
              }
            >
              Analytics <ArrowUpRight size={15} />
            </Link>
          </div>
          <EarningsChart points={points} currency={currency} />
        </section>
        <section className="panel dashboard-inbox">
          <div className="panel-heading">
            <div>
              <h2>Needs your attention</h2>
              <p>Invitations and reviews</p>
            </div>
          </div>
          <Link href={demo ? '/login' : '/notifications'}>
            <span className="inbox-icon">
              <Flag size={18} />
            </span>
            <span>
              <strong>Pending invitations</strong>
              <small>
                {invites ? `${invites} to respond to` : 'You’re up to date'}
              </small>
            </span>
            <ArrowRight size={16} />
          </Link>
          <Link href={demo ? '/login' : '/verification'}>
            <span className="inbox-icon">
              <ShieldCheck size={18} />
            </span>
            <span>
              <strong>Entries to review</strong>
              <small>
                {reviews
                  ? `${reviews} awaiting a decision`
                  : 'No pending reviews'}
              </small>
            </span>
            <ArrowRight size={16} />
          </Link>
        </section>
      </div>
      <section className="dashboard-section">
        <div className="section-head">
          <h2>Your challenges</h2>
          <Link
            className="text-link"
            href={demo ? '/demo?view=challenges' : '/competitions'}
          >
            View all <ArrowRight size={16} />
          </Link>
        </div>
        {challenges.length ? (
          <div className="challenge-grid">
            {challenges.map((challenge, index) => (
              <ChallengeTile
                challenge={challenge}
                index={index}
                key={challenge.id}
              />
            ))}
          </div>
        ) : (
          <Empty
            title="There’s no challenge on your dashboard yet"
            href={newChallenge}
            label="Create a challenge"
          >
            Set up a round and invite friends to join you.
          </Empty>
        )}
      </section>
      <section className="dashboard-section panel">
        <div className="panel-heading">
          <div>
            <h2>Recent ledger activity</h2>
            <p>Visible only to you</p>
          </div>
          <Link
            className="text-link"
            href={demo ? '/demo?view=ledger' : '/ledger'}
          >
            Open ledger <ArrowRight size={16} />
          </Link>
        </div>
        {activities.length ? (
          <ul className="activity-rows">
            {activities.map((row, index) => (
              <li key={`${row.title}-${index}`}>
                <span className="inbox-icon">
                  <Wallet size={17} />
                </span>
                <div>
                  <strong>{row.title}</strong>
                  <small>{row.meta}</small>
                </div>
                {row.amount && <b>{row.amount}</b>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">New entries will appear here.</p>
        )}
      </section>
    </>
  );
}
