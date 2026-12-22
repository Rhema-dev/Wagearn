import { writeFile } from 'node:fs/promises';
import { format } from 'prettier';
import { migrationDatabase } from './database.mjs';

const db = await migrationDatabase();
const columnType = (type) => {
  if (type.endsWith('[]')) return `${columnType(type.slice(0, -2))}[]`;
  if (
    [
      'integer',
      'bigint',
      'smallint',
      'numeric',
      'real',
      'double precision',
    ].includes(type.split('(')[0])
  )
    return 'number';
  return type === 'boolean'
    ? 'boolean'
    : type === 'jsonb' || type === 'json'
      ? 'Json'
      : type === 'void'
        ? 'undefined'
        : 'string';
};
const { rows: columns } =
  await db.query(`select c.relname as table_name,a.attname as column_name,format_type(a.atttypid,a.atttypmod) as type,
  not a.attnotnull as nullable,ad.oid is not null as has_default from pg_attribute a join pg_class c on c.oid=a.attrelid
  join pg_namespace n on n.oid=c.relnamespace left join pg_attrdef ad on ad.adrelid=c.oid and ad.adnum=a.attnum
  where n.nspname='public' and c.relkind='r' and a.attnum>0 and not a.attisdropped order by c.relname,a.attnum`);
const { rows: functions } =
  await db.query(`select p.proname as name, p.proargnames as names, p.proargmodes::text[] as modes, p.pronargdefaults as defaults,
  p.pronargs as argc, p.proretset as returns_set, format_type(p.prorettype,null) as return_type,
  array(select format_type(oid,null) from unnest(coalesce(p.proallargtypes,p.proargtypes::oid[])) oid) as types
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' order by p.proname`);
const tables = Map.groupBy(columns, (c) => c.table_name);
const { rows: foreignKeys } =
  await db.query(`select source.relname as table_name, fk.conname as name,target.relname as referenced_relation,
  array(select a.attname from unnest(fk.conkey) with ordinality k(number,position) join pg_attribute a on a.attrelid=source.oid and a.attnum=k.number order by k.position) as columns,
  array(select a.attname from unnest(fk.confkey) with ordinality k(number,position) join pg_attribute a on a.attrelid=target.oid and a.attnum=k.number order by k.position) as referenced_columns,
  exists(select 1 from pg_constraint u where u.conrelid=source.oid and u.contype in ('p','u') and u.conkey=fk.conkey) as one_to_one
  from pg_constraint fk join pg_class source on source.oid=fk.conrelid join pg_namespace ns on ns.oid=source.relnamespace
  join pg_class target on target.oid=fk.confrelid join pg_namespace ts on ts.oid=target.relnamespace
  where fk.contype='f' and ns.nspname='public' and ts.nspname='public' order by fk.conname`);
const relationships = Map.groupBy(foreignKeys, (key) => key.table_name);
const type = (c) => `${columnType(c.type)}${c.nullable ? ' | null' : ''}`;
const lines = [
  '// Generated from the SQL migrations. Run npm run db:types to refresh.',
  'export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];',
  'export type Database = { public: { Tables: {',
];
for (const [table, fields] of tables) {
  lines.push(
    `  ${table}: {`,
    `    Row: { ${fields.map((c) => `${c.column_name}: ${type(c)}`).join('; ')} };`,
    `    Insert: { ${fields.map((c) => `${c.column_name}${c.has_default || c.nullable ? '?' : ''}: ${type(c)}`).join('; ')} };`,
    `    Update: { ${fields.map((c) => `${c.column_name}?: ${type(c)}`).join('; ')} };`,
    `    Relationships: [${(relationships.get(table) ?? []).map((key) => `{ foreignKeyName: ${JSON.stringify(key.name)}; columns: ${JSON.stringify(key.columns)}; isOneToOne: ${key.one_to_one}; referencedRelation: ${JSON.stringify(key.referenced_relation)}; referencedColumns: ${JSON.stringify(key.referenced_columns)} }`).join(',')}];`,
    '  };',
  );
}
lines.push('}; Views: Record<never, never>; Functions: {');
for (const fn of functions) {
  const args =
    fn.names
      ?.slice(0, fn.argc)
      .map(
        (name, i) =>
          `${name}${i >= fn.argc - fn.defaults ? '?' : ''}: ${columnType(fn.types[i])} | null`,
      ) ?? [];
  const outputs =
    fn.names
      ?.slice(fn.argc)
      .map(
        (name, i) => `${name}: ${columnType(fn.types[i + fn.argc])} | null`,
      ) ?? [];
  const returns = outputs.length
    ? `{ ${outputs.join('; ')} }`
    : columnType(fn.return_type);
  lines.push(
    `  ${fn.name}: { Args: ${args.length ? `{ ${args.join('; ')} }` : 'Record<never, never>'}; Returns: ${returns}${fn.returns_set ? '[]' : ''} };`,
  );
}
lines.push(
  '}; Enums: Record<never, never>; CompositeTypes: Record<never, never> } };',
  '',
  "export type Row<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Row'];",
  "export type RpcRow<T extends keyof Database['public']['Functions']> = Database['public']['Functions'][T]['Returns'] extends (infer R)[] ? R : never;",
  '',
);
await writeFile(
  new URL('../src/lib/database.types.ts', import.meta.url),
  await format(lines.join('\n'), {
    parser: 'typescript',
    singleQuote: true,
    trailingComma: 'all',
  }),
);
await db.close();
