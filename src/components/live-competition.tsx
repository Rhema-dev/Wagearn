'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { browserSupabase } from '@/lib/supabase/browser';

export function LiveCompetition({ id }: { id: string }) {
  const router = useRouter();
  useEffect(() => {
    const db = browserSupabase();
    const refresh = () => {
      if (document.visibilityState === 'visible') router.refresh();
    };
    const channel = db
      ?.channel(`wagearn-activity-${id}`, { config: { private: true } })
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'activities',
          filter: `competition_id=eq.${id}`,
        },
        refresh,
      )
      .subscribe();
    const timer = setInterval(refresh, 30000);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
      if (channel) void db?.removeChannel(channel);
    };
  }, [id, router]);
  return null;
}
