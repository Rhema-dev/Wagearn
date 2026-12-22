import { NextResponse, type NextRequest } from 'next/server';
import { serverSupabase } from '@/lib/supabase/server';
import { safeNext } from '@/lib/supabase/config';

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams;
  const code = query.get('code');
  const token = query.get('token_hash');
  const type = query.get('type');
  const next =
    type === 'recovery' ? '/reset-password' : safeNext(query.get('next'));
  const origin = process.env.NEXT_PUBLIC_SITE_URL || request.nextUrl.origin;
  const db = await serverSupabase();
  if (db) {
    const verification = code
      ? await db.auth.exchangeCodeForSession(code)
      : token &&
          /^[a-zA-Z0-9_-]{16,256}$/.test(token) &&
          (type === 'email' || type === 'recovery')
        ? await db.auth.verifyOtp({ token_hash: token, type })
        : null;
    if (verification?.data.user && !verification.error) {
      const { data: profile } = await db
        .from('profiles')
        .select('onboarding_completed')
        .eq('id', verification.data.user.id)
        .maybeSingle();
      const target =
        next === '/reset-password' || profile?.onboarding_completed
          ? next
          : `/onboarding?next=${encodeURIComponent(next)}`;
      return NextResponse.redirect(new URL(target, origin));
    }
  }
  return NextResponse.redirect(
    new URL(`/login?error=callback&next=${encodeURIComponent(next)}`, origin),
  );
}
