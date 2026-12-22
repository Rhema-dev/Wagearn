import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { account } from '@/lib/supabase/server';
import { Reviews } from '@/components/competition-data';
import { Empty, PageHeading } from '@/components/ui';

export default async function VerificationInbox() {
  const { db, uid } = await account('/verification');
  const [submissions, competitions] = await Promise.all([
    db
      .from('competition_submissions')
      .select('*')
      .neq('submitted_by', uid)
      .in('status', ['pending', 'disputed'])
      .order('submitted_at', { ascending: false })
      .limit(100),
    db
      .from('competitions')
      .select('*')
      .in('status', ['scheduled', 'active', 'under_review'])
      .gt('review_deadline', new Date().toISOString()),
  ]);
  const pending = (competitions.data ?? []).filter((c) =>
    submissions.data?.some((s) => s.competition_id === c.id),
  );
  return (
    <>
      <PageHeading
        eyebrow="PEER REVIEW"
        title="Verification inbox"
        description="Entries you are authorized to review appear here until the round’s review deadline."
      />
      {pending.length ? (
        await Promise.all(
          pending.map(async (c) => {
            const { data: people } = await db.rpc('member_profiles', {
              cid: c.id,
            });
            return (
              <section className="panel dashboard-section" key={c.id}>
                <div className="panel-heading">
                  <div>
                    <h2>{c.name}</h2>
                    <Link
                      className="text-link"
                      href={`/competitions/${c.id}/rules`}
                    >
                      Read challenge rules
                    </Link>
                  </div>
                  <ShieldCheck size={20} />
                </div>
                <Reviews
                  c={c}
                  db={db}
                  uid={uid}
                  people={people ?? []}
                  entries={submissions.data?.filter(
                    (s) => s.competition_id === c.id,
                  )}
                />
              </section>
            );
          }),
        )
      ) : (
        <Empty
          title="You’re caught up"
          href="/competitions"
          label="View challenges"
        >
          There are no entries waiting for your review.
        </Empty>
      )}
    </>
  );
}
