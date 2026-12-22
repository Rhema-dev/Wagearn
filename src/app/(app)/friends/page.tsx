import Link from 'next/link';
import { ArrowRight, Search, Swords } from 'lucide-react';
import { inviteAction } from '@/app/actions';
import { account } from '@/lib/supabase/server';
import { handle } from '@/lib/form';
import { Avatar, Button, Empty, Field, PageHeading } from '@/components/ui';
import { ActionForm, Submit } from '@/components/forms';

export default async function Friends({
  searchParams,
}: {
  searchParams: Promise<{ username?: string }>;
}) {
  const [{ db, uid }, query] = await Promise.all([
    account('/friends'),
    searchParams,
  ]);
  const name = handle.safeParse(query.username || '');
  const { data: found } = name.success
    ? await db.rpc('find_profile', { handle: name.data })
    : { data: [] };
  const person = found?.[0];
  const { data: roles } = person
    ? await db
        .from('competition_roles')
        .select('competition_id')
        .eq('role', 'organizer')
        .eq('user_id', uid)
    : { data: [] };
  const { data: challenges } = roles?.length
    ? await db
        .from('competitions')
        .select('id,name')
        .in(
          'id',
          roles.map((role) => role.competition_id),
        )
        .in('status', ['draft', 'scheduled'])
        .gt('starts_at', new Date().toISOString())
    : { data: [] };
  return (
    <>
      <PageHeading
        eyebrow="YOUR CIRCLE"
        title="Find friends"
        description="Find friends by Wagearn username, start a head-to-head, or invite them to an upcoming round."
      />
      <section className="panel form-panel">
        <form className="filter-form">
          <Field label="Exact username">
            <input
              name="username"
              defaultValue={query.username}
              placeholder="alexm"
              minLength={3}
              maxLength={24}
              required
            />
          </Field>
          <Button type="submit" variant="secondary">
            <Search size={17} /> Search
          </Button>
        </form>
        {person ? (
          <div className="friend-result">
            <Avatar
              path={person.avatar_path}
              name={person.display_name || 'Wagearn member'}
            />
            <div>
              <Link className="table-link" href={`/profile/${person.username}`}>
                {person.display_name}
              </Link>
              <p>@{person.username}</p>
            </div>
          </div>
        ) : (
          query.username && (
            <Empty title="No matching username">
              Check the exact spelling and try again.
            </Empty>
          )
        )}
        {person?.username && person.id !== uid && (
          <div className="form-stack">
            <div className="inline-actions">
              <Button asChild>
                <Link
                  href={{
                    pathname: '/competitions/new',
                    query: { format: 'duel', opponent: person.username },
                  }}
                >
                  <Swords size={17} aria-hidden="true" /> Start a head-to-head
                </Link>
              </Button>
            </div>
            {challenges?.map((c) => (
              <details className="disclosure" key={c.id}>
                <summary>Invite to {c.name}</summary>
                <ActionForm action={inviteAction.bind(null, c.id)}>
                  <input
                    type="hidden"
                    name="username"
                    value={person.username ?? ''}
                  />
                  <Submit>Send invitation</Submit>
                </ActionForm>
              </details>
            ))}
            <Link className="text-link" href="/competitions/new">
              Create a group challenge{' '}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        )}
      </section>
    </>
  );
}
