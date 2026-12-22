import 'server-only';
import { cache } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Row } from './database.types';

export type Db = SupabaseClient<Database>;
export const requestTime = cache(() => new Date());

export async function earningDays(db: Db, cid: string) {
  const { data } = await db.rpc('earning_days_leaderboard', { cid });
  return data;
}

export async function ledgerRows(db: Db) {
  const entries: Row<'transactions'>[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await db
      .from('transactions')
      .select('*')
      .order('occurred_at', { ascending: false })
      .order('id')
      .range(offset, offset + 499);
    if (error) throw new Error('The ledger is temporarily unavailable.');
    entries.push(...data);
    if (data.length < 500) return entries;
  }
}

export function effectiveStatus(c: Row<'competitions'>) {
  if (!['scheduled', 'active', 'under_review'].includes(c.status))
    return c.status;
  const now = requestTime().getTime();
  if (now >= new Date(c.ends_at).getTime()) return 'under_review';
  if (now >= new Date(c.starts_at).getTime()) return 'active';
  return 'scheduled';
}

export function deadlineLabel(date: string) {
  const hours = Math.ceil(
    (new Date(date).getTime() - requestTime().getTime()) / 3600000,
  );
  return hours <= 0
    ? 'Window closed'
    : hours < 24
      ? `${hours}h left`
      : `${Math.ceil(hours / 24)} days left`;
}
