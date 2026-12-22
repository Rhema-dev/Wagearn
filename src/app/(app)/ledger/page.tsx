import Link from 'next/link';
import { Download, Plus, Search } from 'lucide-react';
import { account } from '@/lib/supabase/server';
import { ledgerRows } from '@/lib/data';
import { dateLabel } from '@/lib/dates';
import {
  currencies,
  kindLabel,
  kinds,
  ledgerStats,
  money,
  type Kind,
} from '@/lib/finance';
import { Button, Empty, PageHeading } from '@/components/ui';

type Query = {
  q?: string;
  kind?: string;
  currency?: string;
  start?: string;
  end?: string;
  sort?: string;
  page?: string;
};

export default async function Ledger({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const [{ db, profile }, query] = await Promise.all([
    account('/ledger'),
    searchParams,
  ]);
  const [entries, categories, sources] = await Promise.all([
    ledgerRows(db),
    db.from('income_categories').select('id,name'),
    db.from('income_sources').select('id,name'),
  ]);
  const categoryNames = new Map(
    categories.data?.map((row) => [row.id, row.name]),
  );
  const sourceNames = new Map(sources.data?.map((row) => [row.id, row.name]));
  const keyword = query.q?.trim().toLowerCase();
  const all = entries.filter(
    (row) =>
      (!query.kind || row.transaction_type === query.kind) &&
      (!keyword ||
        [
          row.title,
          row.transaction_reference,
          categoryNames.get(row.category_id ?? ''),
          sourceNames.get(row.source_id ?? ''),
        ]
          .join(' ')
          .toLowerCase()
          .includes(keyword)),
  );
  const inRange = currencies.flatMap((code) =>
    !query.currency || code === query.currency
      ? ledgerStats(all, code, profile.timezone, query.start, query.end)
          .filtered
      : [],
  );
  inRange.sort((a, b) =>
    query.sort === 'oldest'
      ? a.occurred_at.localeCompare(b.occurred_at)
      : query.sort === 'amount'
        ? a.currency.localeCompare(b.currency) ||
          b.amount_minor - a.amount_minor
        : b.occurred_at.localeCompare(a.occurred_at),
  );
  const page = Math.max(
    1,
    Math.min(
      Math.ceil(inRange.length / 40) || 1,
      Number.parseInt(query.page || '1', 10) || 1,
    ),
  );
  const links = new URLSearchParams(
    Object.entries(query).filter((pair): pair is [string, string] =>
      Boolean(pair[1]),
    ),
  );
  links.delete('page');
  return (
    <>
      <PageHeading
        eyebrow="YOUR PRIVATE FINANCES"
        title="Personal ledger"
        description="Log each transaction once and send it to any challenge it qualifies for."
        action={
          <div className="inline-actions">
            <Button variant="secondary" asChild>
              <a href={`/api/ledger/export?${links}`}>
                <Download size={16} /> Export CSV
              </a>
            </Button>
            <Button asChild>
              <Link href="/ledger/new">
                <Plus size={17} /> Log earnings
              </Link>
            </Button>
          </div>
        }
      />
      <section className="panel">
        <form className="filter-form ledger-filter">
          <label>
            <span>Search</span>
            <input
              name="q"
              defaultValue={query.q}
              placeholder="Title, category, or source"
            />
          </label>
          <label>
            <span>Type</span>
            <select name="kind" defaultValue={query.kind || ''}>
              <option value="">All types</option>
              {kinds.map((kind) => (
                <option key={kind} value={kind}>
                  {kindLabel[kind]}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Currency</span>
            <select name="currency" defaultValue={query.currency || ''}>
              <option value="">All currencies</option>
              {currencies.map((code) => (
                <option key={code}>{code}</option>
              ))}
            </select>
          </label>
          <label>
            <span>From</span>
            <input type="date" name="start" defaultValue={query.start} />
          </label>
          <label>
            <span>To</span>
            <input type="date" name="end" defaultValue={query.end} />
          </label>
          <label>
            <span>Sort</span>
            <select name="sort" defaultValue={query.sort || ''}>
              <option value="">Newest</option>
              <option value="oldest">Oldest</option>
              <option value="amount">Largest by currency</option>
            </select>
          </label>
          <Button size="small" variant="secondary">
            <Search size={15} /> Apply
          </Button>
        </form>
        {inRange.length ? (
          <>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Transaction</th>
                    <th>Type</th>
                    <th>Date</th>
                    <th className="numeric">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {inRange.slice((page - 1) * 40, page * 40).map((row) => (
                    <tr key={row.id}>
                      <td>
                        <Link className="table-link" href={`/ledger/${row.id}`}>
                          {row.title}
                        </Link>
                        <small>
                          {categoryNames.get(row.category_id ?? '') ??
                            'Uncategorized'}
                        </small>
                      </td>
                      <td>{kindLabel[row.transaction_type as Kind]}</td>
                      <td>{dateLabel(row.occurred_at, profile.timezone)}</td>
                      <td className="numeric">
                        <strong>{money(row.amount_minor, row.currency)}</strong>
                        <small>{row.currency}</small>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {inRange.length > 40 && (
              <div className="pagination">
                {page > 1 && (
                  <Link href={`?${links}&page=${page - 1}`}>Previous</Link>
                )}
                <span>
                  Page {page} of {Math.ceil(inRange.length / 40)}
                </span>
                {page * 40 < inRange.length && (
                  <Link href={`?${links}&page=${page + 1}`}>Next</Link>
                )}
              </div>
            )}
          </>
        ) : (
          <Empty
            title={
              entries.length
                ? 'No results match your filters'
                : 'Your ledger is empty'
            }
            href={entries.length ? '/ledger' : '/ledger/new'}
            label={entries.length ? 'Clear filters' : 'Log earnings'}
          >
            Entries stay in your private ledger until you choose to submit one.
          </Empty>
        )}
      </section>
    </>
  );
}
