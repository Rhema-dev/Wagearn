import { cookies } from 'next/headers';
import { account } from '@/lib/supabase/server';
import { AppShell } from '@/components/app-shell';

export const dynamic = 'force-dynamic';

export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [{ db, profile }, jar] = await Promise.all([account(), cookies()]);
  const { count } = await db
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .is('read_at', null);
  return (
    <AppShell
      displayName={profile.display_name || 'Wagearn member'}
      username={profile.username || ''}
      avatar={profile.avatar_path}
      dark={jar.get('wg-theme')?.value === 'dark'}
      unread={count ?? 0}
    >
      {children}
    </AppShell>
  );
}
