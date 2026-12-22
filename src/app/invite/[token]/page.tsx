import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { acceptInvitation, invitationDecision } from '@/app/actions';
import { ActionForm, Submit } from '@/components/forms';
import { Brand, Button, Empty, PageHeading } from '@/components/ui';
import {
  Rules,
  type RuleCompetition,
  type RulesData,
} from '@/components/rules';
import { serverSupabase, session } from '@/lib/supabase/server';
import { uuid } from '@/lib/form';

export default async function InvitationPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const db = await serverSupabase();
  const current = await session();
  const targeted = uuid.safeParse(token).success;
  const valid = targeted || /^[a-f0-9]{64}$/.test(token);
  const response =
    valid && db
      ? await db.rpc('invitation_preview', {
          token: targeted ? null : token,
          invitation: targeted ? token : null,
        })
      : null;
  const preview = response?.data as {
    id: string;
    referee: boolean;
    competition: RuleCompetition;
    rules: RulesData;
  } | null;
  const next = encodeURIComponent(`/invite/${token}`);
  return (
    <main className="site-wrap invite-page">
      <Brand />
      <div className="panel invite-content">
        {preview ? (
          <>
            <PageHeading
              eyebrow={
                preview.referee ? 'Referee invitation' : 'Challenge invitation'
              }
              title={preview.competition.name}
              description={
                preview.competition.description ||
                'Review the rules for this private challenge.'
              }
            />
            <Rules competition={preview.competition} rules={preview.rules} />
          </>
        ) : (
          <Empty
            title={
              current
                ? 'Invitation unavailable'
                : 'You’ve been invited to Wagearn'
            }
          >
            {current
              ? 'This link may have expired, been revoked, or belong to a different account.'
              : 'Sign in to open an invitation addressed to your Wagearn username.'}
          </Empty>
        )}
        {!current && valid ? (
          <div className="inline-actions">
            <Button asChild>
              <Link href={`/login?next=${next}`}>
                Log in to continue <ArrowRight size={17} />
              </Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href={`/signup?next=${next}`}>Create account</Link>
            </Button>
          </div>
        ) : preview && !current?.profile?.onboarding_completed ? (
          <Button asChild>
            <Link href={`/onboarding?next=${next}`}>Finish account setup</Link>
          </Button>
        ) : preview ? (
          <>
            <ActionForm action={acceptInvitation.bind(null, token)}>
              <input
                type="hidden"
                name="version"
                value={preview.rules.version}
              />
              <label className="check">
                <input type="checkbox" name="consent" required /> I accept these
                rules and agree to the financial sharing described above.
              </label>
              <Submit>
                {preview.referee ? 'Join as referee' : 'Accept and join'}{' '}
                <ArrowRight size={17} />
              </Submit>
            </ActionForm>
            {targeted && (
              <ActionForm
                action={invitationDecision.bind(null, preview.id, 'declined')}
              >
                <Submit variant="secondary">Decline invitation</Submit>
              </ActionForm>
            )}
          </>
        ) : (
          <Button asChild variant="secondary">
            <Link href={current ? '/competitions' : '/'}>Back to Wagearn</Link>
          </Button>
        )}
      </div>
    </main>
  );
}
