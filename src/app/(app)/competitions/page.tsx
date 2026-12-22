import Link from 'next/link';
import { CalendarClock, Plus } from 'lucide-react';
import { ChallengeTile } from '@/components/dashboard';
import { Button, Empty, PageHeading } from '@/components/ui';
import { account } from '@/lib/supabase/server';
import { deadlineLabel, effectiveStatus } from '@/lib/data';
import { dateLabel } from '@/lib/dates';

export default async function Competitions() {
  const { db, uid } = await account('/competitions');
  const [rounds, invitations] = await Promise.all([
    db
      .from('competitions')
      .select('*')
      .order('created_at', { ascending: false }),
    db
      .from('invitations')
      .select('id,expires_at')
      .eq('invited_user_id', uid)
      .eq('status', 'open')
      .eq('use_count', 0)
      .gt('expires_at', new Date().toISOString()),
  ]);
  return (
    <>
      <PageHeading
        eyebrow="PRIVATE COMPETITIONS"
        title="Challenges"
        description="See your live rounds, upcoming challenges, and past results."
        action={
          <Button asChild>
            <Link href="/competitions/new">
              <Plus size={18} /> New challenge
            </Link>
          </Button>
        }
      />
      {invitations.data?.length ? (
        <section className="panel dashboard-section">
          <div className="panel-heading">
            <h2>Incoming invitations</h2>
          </div>
          <ul className="activity-rows">
            {invitations.data.map((invite) => (
              <li key={invite.id}>
                <CalendarClock size={18} />
                <div>
                  <strong>Challenge invitation</strong>
                  <small>Expires {dateLabel(invite.expires_at)}</small>
                </div>
                <Link className="text-link" href={`/invite/${invite.id}`}>
                  View invitation
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {!rounds.data?.length ? (
        <Empty
          title="Your first challenge starts here"
          href="/competitions/new"
          label="Create a challenge"
        >
          Set the rules, invite your circle, and track progress together.
        </Empty>
      ) : (
        <div className="challenge-grid">
          {rounds.data.map((c, index) => {
            const status = effectiveStatus(c);
            return (
              <ChallengeTile
                key={c.id}
                index={index}
                challenge={{
                  id: c.id,
                  name: c.name,
                  description: c.description,
                  currency: c.base_currency,
                  status,
                  time:
                    status === 'scheduled'
                      ? `Starts ${dateLabel(c.starts_at, c.timezone)}`
                      : status === 'completed'
                        ? 'Wrapped ready'
                        : status === 'draft'
                          ? 'Draft setup'
                          : status === 'cancelled'
                            ? 'Round cancelled'
                            : deadlineLabel(
                                status === 'under_review'
                                  ? c.review_deadline
                                  : c.ends_at,
                              ),
                }}
              />
            );
          })}
        </div>
      )}
    </>
  );
}
