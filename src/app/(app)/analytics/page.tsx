import { account } from '@/lib/supabase/server';
import { goalAction } from '@/app/actions';
import { ledgerRows } from '@/lib/data';
import { currencies, ledgerStats, money, percentage } from '@/lib/finance';
import { localInput } from '@/lib/dates';
import { ActionForm, CurrencySelect, Submit } from '@/components/forms';
import { Field, PageHeading } from '@/components/ui';
import { FinanceFilters, Metric } from '@/components/dashboard';
import { EarningsChart } from '@/components/earnings-chart';

function bestPeriod(
  points: { day: string; total: string }[],
  key: (day: string) => string,
) {
  const totals = new Map<string, bigint>();
  for (const point of points) {
    const period = key(point.day);
    totals.set(period, (totals.get(period) ?? 0n) + BigInt(point.total));
  }
  return [...totals].sort((a, b) =>
    a[1] === b[1] ? a[0].localeCompare(b[0]) : a[1] > b[1] ? -1 : 1,
  )[0];
}

function weekOf(day: string) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date.toISOString().slice(0, 10);
}

export default async function Analytics({
  searchParams,
}: {
  searchParams: Promise<{ currency?: string; start?: string; end?: string }>;
}) {
  const [{ db, profile, uid }, query] = await Promise.all([
    account('/analytics'),
    searchParams,
  ]);
  const code =
    currencies.find((value) => value === query.currency) ??
    profile.preferred_currency;
  const [entries, categories, sources, goals, submissions] = await Promise.all([
    ledgerRows(db),
    db.from('income_categories').select('id,name'),
    db.from('income_sources').select('id,name'),
    db.from('financial_goals').select('*').is('competition_id', null),
    db
      .from('competition_submissions')
      .select(
        'id,transaction_id,status,original_amount_minor,occurred_at_snapshot',
      )
      .eq('submitted_by', uid)
      .eq('original_currency', code)
      .eq('transaction_type_snapshot', 'income')
      .in('status', ['pending', 'accepted', 'disputed']),
  ]);
  const rows = ledgerStats(
    entries,
    code,
    profile.timezone,
    query.start,
    query.end,
  );
  const categoryNames = new Map(categories.data?.map((c) => [c.id, c.name]));
  const sourceNames = new Map(sources.data?.map((s) => [s.id, s.name]));
  const group = (label: (entry: (typeof entries)[number]) => string) => {
    const sums = new Map<string, bigint>();
    for (const entry of rows.filtered.filter(
      (row) => row.transaction_type === 'income',
    )) {
      const key = label(entry);
      sums.set(key, (sums.get(key) ?? 0n) + BigInt(entry.amount_minor));
    }
    return [...sums]
      .sort((a, b) =>
        a[1] === b[1] ? a[0].localeCompare(b[0]) : a[1] > b[1] ? -1 : 1,
      )
      .slice(0, 10);
  };
  const date = new Date(),
    month = localInput(date, profile.timezone).slice(0, 7),
    previousDate = new Date(`${month}-01T00:00:00Z`);
  previousDate.setUTCMonth(previousDate.getUTCMonth() - 1);
  const previousMonth = previousDate.toISOString().slice(0, 7);
  const sumFor = (period: string) =>
    rows.chart
      .filter((p) => p.day.startsWith(period))
      .reduce((sum, p) => sum + BigInt(p.total), 0n);
  const prev = sumFor(previousMonth),
    growth = prev > 0n ? percentage(sumFor(month) - prev, prev) : null;
  const bestWeek = bestPeriod(rows.chart, weekOf),
    bestMonth = bestPeriod(rows.chart, (day) => day.slice(0, 7));
  const ownDays = new Intl.DateTimeFormat('en-CA', {
    timeZone: profile.timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const filteredSubmissions = (submissions.data ?? []).filter((s) => {
    const day = ownDays.format(new Date(s.occurred_at_snapshot));
    return (
      (!query.start || day >= query.start) && (!query.end || day <= query.end)
    );
  });
  const ids = filteredSubmissions
    .filter((s) => s.status === 'accepted')
    .map((s) => s.id);
  const approved = new Set<string>();
  for (let offset = 0; offset < ids.length; offset += 200) {
    const { data, error } = await db
      .from('submission_reviews')
      .select('submission_id')
      .eq('decision', 'approve')
      .in('submission_id', ids.slice(offset, offset + 200));
    if (error) throw new Error('Review totals are temporarily unavailable.');
    data.forEach((s) => approved.add(s.submission_id));
  }
  const verified = new Map<string, bigint>(),
    pending = new Map<string, bigint>();
  for (const entry of filteredSubmissions) {
    if (approved.has(entry.id))
      verified.set(entry.transaction_id, BigInt(entry.original_amount_minor));
    else if (entry.status === 'pending' || entry.status === 'disputed')
      pending.set(entry.transaction_id, BigInt(entry.original_amount_minor));
  }
  const sum = (values: Map<string, bigint>) =>
    [...values.values()].reduce((total, amount) => total + amount, 0n);
  return (
    <>
      <PageHeading
        eyebrow="PERSONAL INSIGHTS"
        title="Earnings analytics"
        description="These metrics reflect the transactions you’ve recorded in Wagearn."
      />
      <FinanceFilters currency={code} start={query.start} end={query.end} />
      <div className="metric-grid">
        <Metric label="Gross earnings" value={money(rows.income, code)} />
        <Metric
          label="Business expenses"
          value={money(rows.business, code)}
          kind="expenses"
        />
        <Metric label="Net earnings" value={money(rows.net, code)} kind="net" />
      </div>
      <section className="panel dashboard-section">
        <div className="panel-heading">
          <div>
            <h2>Earnings timeline</h2>
            <p>
              Recorded income · {profile.timezone} · {code}
            </p>
          </div>
        </div>
        <EarningsChart points={rows.chart} currency={code} />
      </section>
      <div className="detail-columns dashboard-section">
        {[
          [
            'Income by category',
            group(
              (entry) =>
                categoryNames.get(entry.category_id ?? '') || 'Uncategorized',
            ),
          ],
          [
            'Income by source',
            group(
              (entry) =>
                sourceNames.get(entry.source_id ?? '') || 'Unspecified',
            ),
          ],
        ].map(([label, data]) => (
          <section className="panel" key={label as string}>
            <div className="panel-heading">
              <h2>{label as string}</h2>
            </div>
            {(data as [string, bigint][]).length ? (
              <ul className="breakdown-list">
                {(data as [string, bigint][]).map(([name, total]) => (
                  <li key={name}>
                    <div>
                      <strong>{name}</strong>
                      <span>{money(total, code)}</span>
                    </div>
                    <progress
                      max={100}
                      value={Number(percentage(total, rows.income) ?? '0')}
                      aria-label={`${name} share of recorded income`}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">No recorded income in this range.</p>
            )}
          </section>
        ))}
      </div>
      <div className="detail-columns dashboard-section">
        <section className="panel">
          <div className="panel-heading">
            <h2>Payment insights</h2>
          </div>
          <dl className="summary-list">
            <div>
              <dt>Payments recorded</dt>
              <dd>{rows.payments}</dd>
            </div>
            <div>
              <dt>Average payment</dt>
              <dd>{rows.payments ? money(rows.average, code) : '—'}</dd>
            </div>
            <div>
              <dt>Highest payment</dt>
              <dd>{rows.payments ? money(rows.largest, code) : '—'}</dd>
            </div>
            <div>
              <dt>Best day</dt>
              <dd>
                {rows.bestDay
                  ? `${rows.bestDay[0]} · ${money(rows.bestDay[1], code)}`
                  : '—'}
              </dd>
            </div>
            <div>
              <dt>Best week</dt>
              <dd>
                {bestWeek
                  ? `Week of ${bestWeek[0]} · ${money(bestWeek[1], code)}`
                  : '—'}
              </dd>
            </div>
            <div>
              <dt>Best month</dt>
              <dd>
                {bestMonth
                  ? `${bestMonth[0]} · ${money(bestMonth[1], code)}`
                  : '—'}
              </dd>
            </div>
            <div>
              <dt>Month-over-month growth</dt>
              <dd>
                {growth === null ? 'No prior-month baseline' : `${growth}%`}
              </dd>
            </div>
            <div>
              <dt>Days with recorded income</dt>
              <dd>{rows.chart.length}</dd>
            </div>
          </dl>
        </section>
        <section className="panel">
          <div className="panel-heading">
            <h2>Private tracking</h2>
          </div>
          <dl className="summary-list">
            <div>
              <dt>Personal expenses</dt>
              <dd>{money(rows.personal, code)}</dd>
            </div>
            <div>
              <dt>Refunds</dt>
              <dd>{money(rows.refunds, code)}</dd>
            </div>
            <div>
              <dt>Income peer-approved in a challenge</dt>
              <dd>{money(sum(verified), code)}</dd>
            </div>
            <div>
              <dt>Income awaiting review in a challenge</dt>
              <dd>{money(sum(pending), code)}</dd>
            </div>
          </dl>
          <p className="muted">
            Competition review totals count a ledger entry once per status
            group, in its original currency.
          </p>
        </section>
      </div>
      <section className="panel form-panel dashboard-section">
        <div className="panel-heading">
          <div>
            <h2>Personal goals</h2>
            <p>
              Private goals track recorded gross income over the dates you
              choose.
            </p>
          </div>
        </div>
        {goals.data?.map((goal) => {
          const amount = entries
            .filter(
              (t) =>
                t.currency === goal.currency &&
                t.transaction_type === 'income' &&
                Date.parse(t.occurred_at) >= Date.parse(goal.starts_at) &&
                Date.parse(t.occurred_at) < Date.parse(goal.ends_at),
            )
            .reduce((sum, t) => sum + BigInt(t.amount_minor), 0n);
          const progress =
            percentage(amount, BigInt(goal.target_amount_minor)) ?? '0';
          const milestone = [100, 75, 50, 25].find(
            (step) => Number(progress) >= step,
          );
          return (
            <div className="milestone" key={goal.id}>
              <div>
                <strong>{goal.title}</strong>
                <span>
                  {money(amount, goal.currency)} /{' '}
                  {money(goal.target_amount_minor, goal.currency)}
                </span>
              </div>
              <progress
                max={100}
                value={Math.min(100, Number(progress))}
                aria-label={`${goal.title} progress`}
              />
              {milestone && (
                <p className="form-success">{milestone}% milestone reached</p>
              )}
            </div>
          );
        })}
        <ActionForm action={goalAction}>
          <Field label="Goal name">
            <input name="title" maxLength={120} required />
          </Field>
          <div className="form-grid">
            <Field label="Target amount">
              <input name="amount" inputMode="decimal" required />
            </Field>
            <Field label="Currency">
              <CurrencySelect value={code} />
            </Field>
            <Field label="Starts">
              <input type="date" name="starts" required />
            </Field>
            <Field label="End date (exclusive)">
              <input type="date" name="ends" required />
            </Field>
          </div>
          <Submit>Set goal</Submit>
        </ActionForm>
      </section>
    </>
  );
}
