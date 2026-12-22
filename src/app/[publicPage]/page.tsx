import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, LockKeyhole, ShieldCheck, Trophy } from 'lucide-react';
import { ActionForm, Submit } from '@/components/forms';
import { Brand, Button, Field, Notice } from '@/components/ui';
import { authAction } from '@/app/auth/actions';
import { publicConfig, safeNext } from '@/lib/supabase/config';

const pages: Record<
  string,
  { heading: string; caption: string; action: string; mode: string }
> = {
  login: {
    heading: 'Welcome back.',
    caption: 'Sign in to see how your challenges are going.',
    action: 'Log in',
    mode: 'login',
  },
  signup: {
    heading: 'Join Wagearn.',
    caption: 'Create an account to start your first earnings challenge.',
    action: 'Create account',
    mode: 'signup',
  },
  'forgot-password': {
    heading: 'Reset your password.',
    caption: 'We’ll send a recovery link to your email address.',
    action: 'Send recovery email',
    mode: 'forgot',
  },
  'reset-password': {
    heading: 'Choose a new password.',
    caption: 'Use at least eight characters for your new password.',
    action: 'Update password',
    mode: 'reset',
  },
};

export default async function PublicPage({
  params,
  searchParams,
}: {
  params: Promise<{ publicPage: string }>;
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { publicPage } = await params;
  if (publicPage === 'privacy' || publicPage === 'terms')
    return (
      <main className="site-wrap legal">
        <Brand />
        <h1>{publicPage === 'privacy' ? 'Privacy notice' : 'Terms of use'}</h1>
        <p className="notice">Draft for legal review.</p>
        {publicPage === 'privacy' ? (
          <>
            <p>
              Wagearn keeps your personal ledger private. Other people in a
              challenge can see the score and details allowed by the rules.
              Designated reviewers can access submitted evidence.
            </p>
            <p>
              Uploaded evidence is scheduled for removal after 90 days by
              default, with an exception for unresolved rounds under review. You
              can export your ledger and request account deletion in Settings.
            </p>
          </>
        ) : (
          <>
            <p>
              Wagearn lets friends track and compare recorded earnings. Use
              evidence you are authorized to share and redact unrelated personal
              information before uploading.
            </p>
            <p>
              Peer reviews are limited to the rules of the challenge. Wagearn
              handles no payments, wagers, entry fees, or cash prizes.
            </p>
          </>
        )}
        <Button asChild variant="secondary">
          <Link href="/">Back to Wagearn</Link>
        </Button>
      </main>
    );
  const page = pages[publicPage];
  if (!Object.hasOwn(pages, publicPage)) notFound();
  const query = await searchParams;
  const next = safeNext(
    query.next,
    publicPage === 'signup' ? '/competitions/new' : '/dashboard',
  );
  const withPassword = page.mode !== 'forgot';
  const canGoogle = page.mode === 'login' || page.mode === 'signup';
  return (
    <main className="auth-layout">
      <section className="auth-content">
        <Brand />
        <div className="auth-form">
          <h1>{page.heading}</h1>
          <p>{page.caption}</p>
          <Notice>
            {query.error === 'callback'
              ? 'The sign-in link could not be verified. Request a new link or sign in again.'
              : !publicConfig()
                ? 'Live accounts require a Supabase connection. You can explore Wagearn in the demo.'
                : null}
          </Notice>
          <ActionForm action={authAction.bind(null, page.mode)}>
            <input type="hidden" name="next" value={next} />
            {page.mode !== 'reset' && (
              <Field label="Email">
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  required
                />
              </Field>
            )}
            {withPassword && (
              <Field label="Password">
                <input
                  type="password"
                  name="password"
                  autoComplete={
                    page.mode === 'login' ? 'current-password' : 'new-password'
                  }
                  minLength={page.mode === 'login' ? 1 : 8}
                  required
                />
              </Field>
            )}
            {page.mode === 'login' && (
              <Link className="text-link right-link" href="/forgot-password">
                Forgot password?
              </Link>
            )}
            <Submit>
              {page.action}
              <ArrowRight size={17} />
            </Submit>
          </ActionForm>
          {canGoogle && (
            <>
              <div className="auth-divider">or</div>
              <ActionForm action={authAction.bind(null, 'google')}>
                <input type="hidden" name="next" value={next} />
                <Submit variant="secondary">Continue with Google</Submit>
              </ActionForm>
            </>
          )}
          <div className="auth-tail">
            {page.mode === 'signup' ? (
              <>
                Already have an account?{' '}
                <Link href={`/login?next=${encodeURIComponent(next)}`}>
                  Log in
                </Link>
              </>
            ) : page.mode === 'login' ? (
              <>
                New to Wagearn?{' '}
                <Link href={`/signup?next=${encodeURIComponent(next)}`}>
                  Create an account
                </Link>
              </>
            ) : (
              <Link href="/login">Back to log in</Link>
            )}
            <Link href="/demo">
              Explore the demo <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </section>
      <aside className="auth-aside">
        <div className="hero-grid" />
        <div className="hero-orbit" />
        <Trophy size={39} />
        <h2>
          Earn together.
          <br />
          <em>Go further.</em>
        </h2>
        <p>
          A private challenge, a clear set of rules, and a leaderboard for your
          circle.
        </p>
        <div>
          <LockKeyhole size={16} /> Private ledger <ShieldCheck size={16} />{' '}
          Peer-reviewed proof
        </div>
      </aside>
    </main>
  );
}
