import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import type { Database } from '@/lib/database.types';
import { publicConfig, safeNext } from './config';

export async function serverSupabase() {
  const config = publicConfig();
  if (!config) return null;
  const jar = await cookies();
  return createServerClient<Database>(config.url, config.key, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll(pairs) {
        try {
          pairs.forEach(({ name, value, options }) =>
            jar.set(name, value, options),
          );
        } catch {
          /* Proxy refreshes cookies before render. */
        }
      },
    },
  });
}

export function serviceSupabase() {
  const config = publicConfig();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return config && key
    ? createClient<Database>(config.url, key, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;
}

export const session = cache(async () => {
  const db = await serverSupabase();
  if (!db) return null;
  const { data } = await db.auth.getClaims();
  if (!data?.claims.sub) return null;
  const uid = data.claims.sub;
  const { data: profile } = await db
    .from('profiles')
    .select('*')
    .eq('id', uid)
    .maybeSingle();
  return { db, uid, profile };
});

export async function account(destination = '/dashboard') {
  const current = await session();
  if (!current)
    redirect(`/login?next=${encodeURIComponent(safeNext(destination))}`);
  if (!current.profile?.onboarding_completed || current.profile.disabled_at)
    redirect(`/onboarding?next=${encodeURIComponent(safeNext(destination))}`);
  return { ...current, profile: current.profile };
}
