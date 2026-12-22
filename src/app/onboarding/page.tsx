import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRight, LockKeyhole, ShieldCheck, Trophy } from 'lucide-react';
import { session } from '@/lib/supabase/server';
import { safeNext } from '@/lib/supabase/config';
import { Brand, Notice } from '@/components/ui';
import { ActionForm, ProfileFields, Submit } from '@/components/forms';
import { saveProfileAction } from '@/app/auth/actions';

export default async function Onboarding({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next: raw } = await searchParams;
  const next = safeNext(raw, '/competitions/new');
  const current = await session();
  if (!current) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (current.profile?.onboarding_completed) redirect(next);
  return (
    <main className="auth-layout">
      <section className="auth-content">
        <Brand />
        <div className="auth-form">
          <h1>Make it yours.</h1>
          <p>Choose how friends will see you in your challenges.</p>
          {current.profile?.disabled_at ? (
            <Notice>
              This account is disabled. <Link href="/">Back to Wagearn</Link>
            </Notice>
          ) : (
            <ActionForm action={saveProfileAction}>
              <ProfileFields profile={current.profile} next={next} />
              <Submit>
                {next.startsWith('/invite/')
                  ? 'Continue to invitation'
                  : 'Create a challenge'}
                <ArrowRight size={18} />
              </Submit>
            </ActionForm>
          )}
        </div>
      </section>
      <aside className="auth-aside onboarding-aside">
        <h2>How Wagearn works</h2>
        <article>
          <Trophy size={22} />
          <div>
            <h3>Play by the same rules</h3>
            <p>
              Challenges use gross earnings, net earnings, or a shared target.
              Everyone starts at zero.
            </p>
          </div>
        </article>
        <article>
          <LockKeyhole size={22} />
          <div>
            <h3>Keep your ledger private</h3>
            <p>
              Only challenge submissions contribute to a shared score. Your
              private notes and sources stay in your ledger.
            </p>
          </div>
        </article>
        <article>
          <ShieldCheck size={22} />
          <div>
            <h3>Give reviewers context</h3>
            <p>
              Submit redacted proof of received funds when required. In verified
              rounds, an independent peer checks the entry before it
              contributes.
            </p>
          </div>
        </article>
      </aside>
    </main>
  );
}
