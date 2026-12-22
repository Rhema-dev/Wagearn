import Link from 'next/link';
import { notFound } from 'next/navigation';
import { account } from '@/lib/supabase/server';
import { handle, uuid } from '@/lib/form';
import { Avatar, Button, PageHeading } from '@/components/ui';

export default async function UserProfile({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ challenge?: string }>;
}) {
  const [{ username }, { challenge }] = await Promise.all([
    params,
    searchParams,
  ]);
  const name = handle.safeParse(username);
  if (!name.success) notFound();
  const { db } = await account(`/profile/${username}`);
  const { data } = await db.rpc('find_profile', {
    handle: name.data,
    cid: challenge && uuid.safeParse(challenge).success ? challenge : null,
  });
  const person = data?.[0];
  if (!person) notFound();
  return (
    <>
      <PageHeading
        eyebrow="WAGEARN PROFILE"
        title={person.display_name || 'Wagearn member'}
        description={`@${person.username}`}
        action={
          <Avatar
            name={person.display_name || 'Wagearn member'}
            path={person.avatar_path}
          />
        }
      />
      <div className="panel form-panel">
        <p className="muted">
          Challenge scores and activity are available within each shared
          challenge.
        </p>
        <Button asChild variant="secondary">
          <Link
            href={
              challenge && uuid.safeParse(challenge).success
                ? `/competitions/${challenge}/participants`
                : '/friends'
            }
          >
            Go back
          </Link>
        </Button>
      </div>
    </>
  );
}
