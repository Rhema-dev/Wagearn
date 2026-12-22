import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Download } from 'lucide-react';
import { deletionAction, preferenceAction } from '@/app/actions';
import { saveProfileAction } from '@/app/auth/actions';
import { account } from '@/lib/supabase/server';
import { ActionForm, ProfileFields, Submit } from '@/components/forms';
import { Button, Field, PageHeading } from '@/components/ui';

const navigation = [
  ['', 'Profile'],
  ['privacy', 'Privacy'],
  ['notifications', 'Notifications'],
];
const kinds = [
  ['invitations', 'Invitations and responses'],
  ['review', 'Verification and disputes'],
  ['competition', 'Competition updates and Wrapped'],
  ['rank', 'Rank changes'],
  ['goals', 'Goal milestones'],
];

export default async function Settings({
  params,
}: {
  params: Promise<{ tab?: string[] }>;
}) {
  const { tab } = await params;
  const mode = tab?.[0] ?? '';
  if ((tab?.length ?? 0) > 1 || !navigation.some(([key]) => key === mode))
    notFound();
  const { db, profile } = await account(`/settings${mode ? `/${mode}` : ''}`);
  const { data: prefs } =
    mode === 'notifications'
      ? await db.from('notification_preferences').select('*')
      : { data: [] };
  const { data: request } =
    mode === 'privacy'
      ? await db.from('deletion_requests').select('requested_at').maybeSingle()
      : { data: null };
  return (
    <>
      <PageHeading
        eyebrow="YOUR ACCOUNT"
        title="Settings"
        description="Manage your profile, privacy, and notifications."
      />
      <nav className="competition-tabs" aria-label="Settings tabs">
        {navigation.map(([key, label]) => (
          <Link
            href={key ? `/settings/${key}` : '/settings'}
            aria-current={mode === key ? 'page' : undefined}
            key={label}
          >
            {label}
          </Link>
        ))}
      </nav>
      {mode === 'privacy' ? (
        <div className="detail-columns">
          <section className="panel form-panel">
            <div className="panel-heading">
              <div>
                <h2>Data and evidence</h2>
                <p>
                  Export your private ledger and learn how information is
                  shared.
                </p>
              </div>
            </div>
            <p className="muted">
              Designated reviewers can see evidence attached to a submission.
              Your ledger and private notes are visible only to you. Evidence is
              retained for 90 days by default, with longer retention for active
              reviews.
            </p>
            <div className="inline-actions">
              <Button asChild variant="secondary">
                <Link href="/api/ledger/export" download prefetch={false}>
                  <Download size={16} /> Export ledger
                </Link>
              </Button>
              <Link className="text-link" href="/privacy">
                Privacy notice
              </Link>
            </div>
          </section>
          <section className="panel form-panel">
            <div className="panel-heading">
              <div>
                <h2>Request account deletion</h2>
                <p>
                  An operator reviews deletion requests and resolves outstanding
                  evidence retention before anonymizing historical results.
                </p>
              </div>
            </div>
            {request ? (
              <p className="form-success">Your deletion request is on file.</p>
            ) : (
              <ActionForm action={deletionAction}>
                <Field label="Type DELETE to confirm">
                  <input
                    name="confirmation"
                    required
                    pattern="DELETE"
                    maxLength={6}
                  />
                </Field>
                <Submit variant="danger">Request deletion</Submit>
              </ActionForm>
            )}
          </section>
        </div>
      ) : mode === 'notifications' ? (
        <section className="panel form-panel">
          <div className="panel-heading">
            <div>
              <h2>In-app notifications</h2>
              <p>Choose the updates you want to receive.</p>
            </div>
          </div>
          <ActionForm action={preferenceAction}>
            {kinds.map(([key, label]) => (
              <label className="check" key={key}>
                <input
                  type="checkbox"
                  name={key}
                  defaultChecked={
                    prefs?.find((pref) => pref.preference_key === key)
                      ?.enabled ?? true
                  }
                />
                {label}
              </label>
            ))}
            <Submit>Save preferences</Submit>
          </ActionForm>
        </section>
      ) : (
        <section className="panel form-panel">
          <div className="panel-heading">
            <h2>Profile details</h2>
          </div>
          <ActionForm action={saveProfileAction}>
            <ProfileFields profile={profile} />
            <Submit>Save profile</Submit>
          </ActionForm>
        </section>
      )}
    </>
  );
}
