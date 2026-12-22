import Link from 'next/link';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { AppShell } from '@/components/app-shell';
import {
  ChallengeTile,
  Dashboard,
  Metric,
  type ChallengeCard,
} from '@/components/dashboard';
import { Avatar, Button, PageHeading } from '@/components/ui';
import { Wrapped } from '@/components/wrapped';
import { EarningsChart } from '@/components/earnings-chart';
import {
  EarningDaysBoard,
  EarningDaysSummary,
} from '@/components/earning-days';
import type { RpcRow } from '@/lib/database.types';
import { demoPeople, demoPoints } from '@/lib/demo';
import { money } from '@/lib/finance';

const challenges: ChallengeCard[] = [
  {
    id: 'demo-round',
    name: 'The Side Hustle Sprint',
    description: 'A June challenge for freelance and side-project income.',
    currency: 'USD',
    status: 'active',
    rank: 1,
    score: '$8,240',
    leader: 'Alex',
    goal: 82.4,
    people: demoPeople.map((p) => p.name),
    time: '6 days left',
    href: '/demo?view=challenges',
  },
  {
    id: 'demo-weekend',
    name: 'Weekend Earners Club',
    description: 'A short round for the whole circle.',
    currency: 'USD',
    status: 'scheduled',
    people: demoPeople.slice(1, 5).map((p) => p.name),
    time: 'Starts next week',
    href: '/demo?view=challenges',
  },
  {
    id: 'demo-wrapped',
    name: 'Spring Freelance Round',
    description: 'See how the group finished the spring challenge.',
    currency: 'USD',
    status: 'completed',
    people: demoPeople.slice(0, 3).map((p) => p.name),
    time: 'Wrapped ready',
    href: '/demo?view=wrapped',
  },
];
const demoEarningDays: RpcRow<'earning_days_leaderboard'>[] = (
  [
    [1, 12, 2, 5, 1],
    [0, 10, 3, 3, 2],
    [2, 10, 0, 4, 2],
    [3, 8, 1, 3, 3],
    [4, 6, 0, 2, 4],
    [5, 4, 0, 1, 5],
  ] as const
).map(([person, earning_days, current_streak, best_streak, day_rank]) => ({
  user_id: demoPeople[person].handle,
  username: demoPeople[person].handle,
  display_name: demoPeople[person].name,
  avatar_path: null,
  earning_days,
  current_streak,
  best_streak,
  day_rank,
}));
const activities = [
  {
    title: 'Brand identity project',
    meta: 'Freelance · Jun 28',
    amount: '$1,840.00',
  },
  {
    title: 'Website milestone payment',
    meta: 'Freelance · Jun 25',
    amount: '$1,200.00',
  },
  {
    title: 'Design toolkit sales',
    meta: 'Digital products · Jun 22',
    amount: '$420.00',
  },
  {
    title: 'Software subscription',
    meta: 'Business expense · Jun 14',
    amount: '−$49.00',
  },
];

function SampleWrapped() {
  return (
    <>
      <PageHeading
        eyebrow="DEMO · COMPLETED CHALLENGE"
        title="Financial Wrapped"
        description="A replay of the fictional Spring Freelance Round."
      />
      <Wrapped
        challenge="Spring Freelance Round"
        participant="Alex Morgan"
        personal={[
          {
            label: 'Your round',
            value: 'Spring Freelance Round',
            share: 'My private challenge',
            names: true,
          },
          {
            label: 'Eligible earnings',
            value: '$8,240.00',
            amount: true,
            share: 'Personal milestone reached',
          },
          { label: 'Accepted payments', value: '11' },
          {
            label: 'Best earning day',
            value: 'June 24',
            caption:
              'Brand design and freelance work drove your strongest day.',
          },
          {
            label: 'Final rank',
            value: '#1',
            caption: 'First in your circle.',
          },
        ]}
        group={[
          { label: 'Participants', value: '6' },
          {
            label: 'Combined earnings',
            value: '$27,360.00',
            amount: true,
            share: 'Team earnings recorded',
          },
          {
            label: 'Winner',
            value: 'Alex Morgan',
            names: true,
            share: 'A winner was crowned',
          },
        ]}
      />
    </>
  );
}

function DemoChallenges() {
  return (
    <>
      <PageHeading
        eyebrow="DEMO CHALLENGES"
        title="Your challenges"
        description="See how private rounds, rankings, and recaps fit together."
        action={
          <Button asChild>
            <Link href="/demo?view=wrapped">
              View sample Wrapped <ArrowUpRight size={16} />
            </Link>
          </Button>
        }
      />
      <div className="challenge-grid">
        {challenges.map((c, i) => (
          <ChallengeTile challenge={c} index={i} key={c.id} />
        ))}
      </div>
      <section className="panel dashboard-section">
        <div className="panel-heading">
          <div>
            <h2>The Side Hustle Sprint leaderboard</h2>
            <p>Overall · USD · demo data</p>
          </div>
          <Link href="/demo?view=earning-days" className="text-link">
            Compare earning days <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </div>
        <ol className="activity-rows demo-board">
          {demoPeople.map((p, i) => (
            <li key={p.name}>
              <b>#{i + 1}</b>
              <Avatar name={p.name} index={i} />
              <div>
                <strong>{p.name}</strong>
                <small>@{p.handle}</small>
              </div>
              <b>{money(p.amount, 'USD')}</b>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}

function DemoEarningDays() {
  return (
    <>
      <Link href="/demo?view=challenges" className="back-link">
        <ArrowLeft size={16} aria-hidden="true" /> Demo challenges
      </Link>
      <PageHeading
        title="The Side Hustle Sprint"
        description="Fictional round with six friends."
      />
      <EarningDaysSummary rows={demoEarningDays} uid="alexm" />
      <EarningDaysBoard
        rows={demoEarningDays}
        uid="alexm"
        timezone="America/New_York"
      />
    </>
  );
}

function DemoLedger() {
  return (
    <>
      <PageHeading
        eyebrow="DEMO LEDGER"
        title="Personal ledger"
        description="Fictional transactions appear here once, even if submitted to multiple challenges."
        action={
          <Button asChild>
            <Link href="/signup?next=/ledger/new">
              Log your own earnings <ArrowUpRight size={16} />
            </Link>
          </Button>
        }
      />
      <section className="panel">
        <div className="panel-heading">
          <h2>Recent transactions</h2>
        </div>
        <ul className="activity-rows">
          {activities.map((row) => (
            <li key={row.title}>
              <div>
                <strong>{row.title}</strong>
                <small>{row.meta}</small>
              </div>
              <b>{row.amount}</b>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function DemoAnalytics() {
  return (
    <>
      <PageHeading
        eyebrow="DEMO ANALYTICS"
        title="Earnings analytics"
        description="Recorded financial activity in USD, using fictional data."
      />
      <div className="metric-grid">
        <Metric label="Gross earnings" value="$8,240.00" />
        <Metric label="Business expenses" value="$360.00" kind="expenses" />
        <Metric label="Net earnings" value="$7,880.00" kind="net" />
      </div>
      <section className="panel dashboard-section">
        <div className="panel-heading">
          <div>
            <h2>Earnings over time</h2>
            <p>Fictional recorded income, in USD</p>
          </div>
        </div>
        <EarningsChart points={demoPoints} currency="USD" />
      </section>
    </>
  );
}

export default async function Demo({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const { view } = await searchParams;
  const views: Record<string, React.ReactNode> = {
    wrapped: <SampleWrapped />,
    challenges: <DemoChallenges />,
    'earning-days': <DemoEarningDays />,
    ledger: <DemoLedger />,
    analytics: <DemoAnalytics />,
  };
  return (
    <AppShell demo demoView={view} displayName="Alex Morgan" username="alexm">
      {view && Object.hasOwn(views, view) ? (
        views[view]
      ) : (
        <Dashboard
          demo
          name="Alex"
          currency="USD"
          income="824000"
          expenses="36000"
          net="788000"
          points={demoPoints}
          challenges={challenges}
          earningStreak={
            <EarningDaysSummary
              rows={demoEarningDays}
              uid="alexm"
              round={challenges[0].name}
              href="/demo?view=earning-days"
            />
          }
          activities={activities}
          invites={1}
          reviews={2}
        />
      )}
    </AppShell>
  );
}
