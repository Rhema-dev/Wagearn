'use client';

import { createBrowserClient } from '@supabase/ssr';
import type { Database } from '@/lib/database.types';
import { publicConfig } from './config';

export function browserSupabase() {
  const config = publicConfig();
  return config ? createBrowserClient<Database>(config.url, config.key) : null;
}
