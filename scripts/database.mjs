import { readdir, readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

export const bootstrapSql = `
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create schema storage;
    create schema realtime;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema auth,storage to anon,authenticated;
    create table storage.buckets (id text primary key,name text,public boolean,file_size_limit int,allowed_mime_types text[]);
    create table storage.objects (id uuid primary key,bucket_id text);
    alter table storage.objects enable row level security;
    create table realtime.messages (id int primary key);
    insert into realtime.messages values(1);
    create function realtime.topic() returns text language sql stable as $$ select current_setting('realtime.topic',true) $$;
    alter table realtime.messages enable row level security;
    grant usage on schema realtime to anon,authenticated;
    grant select on realtime.messages to anon,authenticated;
`;

export async function migrationSources() {
  const directory = new URL('../supabase/migrations/', import.meta.url);
  const files = (await readdir(directory))
    .filter((file) => file.endsWith('.sql'))
    .sort();
  return Promise.all(
    files.map(async (file) => ({
      file,
      sql: await readFile(new URL(file, directory), 'utf8'),
    })),
  );
}

export async function migrationDatabase() {
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(bootstrapSql);
  for (const { file, sql } of await migrationSources()) {
    try {
      await db.exec(sql);
    } catch (error) {
      throw new Error(`${file}: ${error.message}`, { cause: error });
    }
  }
  return db;
}
