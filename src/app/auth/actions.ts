'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { serverSupabase, session } from '@/lib/supabase/server';
import { safeNext } from '@/lib/supabase/config';
import { type ActionResult, formError, profileSchema, value } from '@/lib/form';

function callback(next: string) {
  return `${(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '')}/auth/callback?next=${encodeURIComponent(next)}`;
}

export async function authAction(
  mode: string,
  _: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const db = await serverSupabase();
  if (!db) return { error: 'Connect Supabase to enable authentication.' };
  const next = safeNext(value(form, 'next'));
  if (mode === 'google') {
    const { data, error } = await db.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: callback(next) },
    });
    if (error || !data.url)
      return {
        error:
          'Google sign-in is unavailable. Try email or verify the provider setup.',
      };
    redirect(data.url);
  }
  if (mode === 'reset') {
    const pass = z
      .string()
      .min(8, 'Use at least 8 characters.')
      .max(128)
      .safeParse(String(form.get('password') ?? ''));
    if (!pass.success) return formError(pass.error);
    if (!(await db.auth.getClaims()).data?.claims.sub)
      return { error: 'Open the recovery link from your email first.' };
    const { error } = await db.auth.updateUser({ password: pass.data });
    if (error) return { error: error.message };
    redirect('/dashboard');
  }
  const email = z
    .email('Enter a valid email address.')
    .safeParse(value(form, 'email'));
  if (!email.success) return formError(email.error);
  if (mode === 'forgot') {
    await db.auth.resetPasswordForEmail(email.data, {
      redirectTo: callback('/reset-password'),
    });
    return {
      message: 'If this address has an account, a recovery link has been sent.',
    };
  }
  const pass = String(form.get('password') ?? '');
  if (!pass || pass.length > 128 || (mode === 'signup' && pass.length < 8))
    return {
      error:
        'Enter a password of at least 8 characters when creating your account.',
    };
  if (mode === 'signup') {
    const { data, error } = await db.auth.signUp({
      email: email.data,
      password: pass,
      options: { emailRedirectTo: callback(next) },
    });
    if (error) return { error: error.message };
    if (data.session) redirect(`/onboarding?next=${encodeURIComponent(next)}`);
    return {
      message:
        'Check your inbox for a link to verify your email and finish setting up your account.',
    };
  }
  const { error, data } = await db.auth.signInWithPassword({
    email: email.data,
    password: pass,
  });
  if (error)
    return { error: 'Check your email, password, and verification status.' };
  const { data: profile } = await db
    .from('profiles')
    .select('onboarding_completed')
    .eq('id', data.user.id)
    .maybeSingle();
  if (!profile?.onboarding_completed)
    redirect(`/onboarding?next=${encodeURIComponent(next)}`);
  redirect(next);
}

export async function saveProfileAction(
  _: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const current = await session();
  if (!current) return { error: 'Sign in first.' };
  const parsed = profileSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return formError(parsed.error);
  const { error } = await current.db.rpc('save_profile', {
    payload: parsed.data,
  });
  if (error)
    return {
      error:
        error.code === '23505'
          ? 'That username is already in use.'
          : error.message,
    };
  if (value(form, 'next')) redirect(safeNext(value(form, 'next')));
  return { message: 'Profile saved.' };
}

export async function logout() {
  const db = await serverSupabase();
  await db?.auth.signOut();
  redirect('/');
}
