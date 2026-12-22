import { ledgerRows } from '@/lib/data';
import { decimalAmount, ledgerStats } from '@/lib/finance';
import { session } from '@/lib/supabase/server';

function cell(value: string) {
  const text = /^[\s\u0000-\u001f]*[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${text.replaceAll('"', '""')}"`;
}

export async function GET(request: Request) {
  const current = await session();
  if (!current?.profile?.onboarding_completed)
    return new Response('Sign in first.', { status: 401 });
  const query = new URL(request.url).searchParams;
  const [{ data: categories }, { data: sources }, rows] = await Promise.all([
    current.db.from('income_categories').select('id,name'),
    current.db.from('income_sources').select('id,name'),
    ledgerRows(current.db),
  ]);
  const cat = new Map(categories?.map((item) => [item.id, item.name]));
  const src = new Map(sources?.map((item) => [item.id, item.name]));
  const keyword = query.get('q')?.trim().toLowerCase();
  const filtered = rows.filter(
    (row) =>
      (!query.get('kind') || query.get('kind') === row.transaction_type) &&
      (!keyword ||
        [
          row.title,
          row.transaction_reference,
          cat.get(row.category_id ?? ''),
          src.get(row.source_id ?? ''),
        ]
          .join(' ')
          .toLowerCase()
          .includes(keyword)),
  );
  const codes = query.get('currency')
    ? [query.get('currency')!]
    : [...new Set(rows.map((row) => row.currency))];
  const lines = [
    'Title,Type,Amount,Currency,Occurred at (UTC),Category,Source,Payment method,Reference,Notes',
  ];
  for (const code of codes) {
    const { filtered: matches } = ledgerStats(
      filtered,
      code,
      current.profile.timezone,
      query.get('start') || undefined,
      query.get('end') || undefined,
    );
    for (const row of matches)
      lines.push(
        [
          row.title,
          row.transaction_type,
          decimalAmount(row.amount_minor, row.currency),
          row.currency,
          row.occurred_at,
          cat.get(row.category_id ?? '') || '',
          src.get(row.source_id ?? '') || '',
          row.payment_method || '',
          row.transaction_reference || '',
          row.private_notes || '',
        ]
          .map(cell)
          .join(','),
      );
  }
  return new Response(`\ufeff${lines.join('\r\n')}`, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="wagearn-ledger.csv"',
      'Cache-Control': 'private, no-store',
    },
  });
}
