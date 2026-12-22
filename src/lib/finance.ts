export const currencies = [
  'USD',
  'NGN',
  'GBP',
  'EUR',
  'CAD',
  'AUD',
  'ZAR',
  'GHS',
  'KES',
  'JPY',
  'INR',
  'CHF',
  'NZD',
  'CNY',
  'BRL',
  'MXN',
  'AED',
  'SGD',
  'UGX',
  'XOF',
  'KWD',
  'BHD',
  'CLP',
  'KRW',
] as const;
export const incomeCategories = [
  'Freelance',
  'Salary',
  'Business',
  'Commission',
  'Royalty',
  'Rent',
  'Investment income',
  'Passive income',
  'Gifts',
  'Allowances',
  'Digital products',
  'Other income',
];
export const expenseCategories = [
  'Equipment',
  'Software',
  'Marketing',
  'Travel',
  'Services',
];
export const kinds = [
  'income',
  'business_expense',
  'refund',
  'personal_expense',
  'transfer',
  'other',
] as const;
export type Kind = (typeof kinds)[number];
export const kindLabel: Record<Kind, string> = {
  income: 'Income',
  business_expense: 'Business expense',
  refund: 'Refund or reversal',
  personal_expense: 'Personal expense',
  transfer: 'Transfer',
  other: 'Other',
};
export const scoringLabels: Record<string, string> = {
  gross: 'Gross earnings',
  net: 'Net earnings',
  target: 'Target completion',
};
export const statusLabel = (value: string) =>
  value.replaceAll('_', ' ').replace(/^./, (letter) => letter.toUpperCase());

export function precision(currency: string) {
  if (['JPY', 'UGX', 'XOF', 'CLP', 'KRW'].includes(currency)) return 0;
  if (['KWD', 'BHD'].includes(currency)) return 3;
  return 2;
}

export function toMinor(input: string, currency: string): bigint {
  const value = input.trim();
  if (!/^\d{1,12}(\.\d{1,4})?$/.test(value))
    throw new Error('Use a positive amount with digits and a decimal point.');
  const [whole, fraction = ''] = value.split('.');
  const scale = precision(currency);
  if (fraction.length > scale)
    throw new Error(`${currency} supports ${scale} decimal places.`);
  const minor =
    BigInt(whole) * 10n ** BigInt(scale) +
    BigInt(fraction.padEnd(scale, '0') || '0');
  if (minor < 1n || minor > 999999999999n)
    throw new Error('Amount is outside the supported range.');
  return minor;
}

export function decimalAmount(
  value: string | number | bigint,
  currency: string,
) {
  const minor = BigInt(value);
  const scale = precision(currency);
  const digits = (minor < 0n ? -minor : minor)
    .toString()
    .padStart(scale + 1, '0');
  return (
    (minor < 0n ? '-' : '') +
    (scale ? `${digits.slice(0, -scale)}.${digits.slice(-scale)}` : digits)
  );
}

export function money(value: string | number | bigint, currency: string) {
  const minor = BigInt(value);
  const scale = precision(currency);
  const display = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: scale,
    maximumFractionDigits: scale,
  });
  const unit = 10n ** BigInt(scale);
  const absolute = minor < 0n ? -minor : minor;
  const whole = absolute / unit;
  const fraction = (absolute % unit).toString().padStart(scale, '0');
  return display
    .formatToParts(minor < 0n ? (whole === 0n ? -0 : -whole) : whole)
    .map((part) => (part.type === 'fraction' ? fraction : part.value))
    .join('');
}

export function convertMinor(
  amount: bigint,
  original: string,
  base: string,
  rate: string,
) {
  if (!/^\d{1,18}(\.\d{1,12})?$/.test(rate))
    throw new Error('Enter a valid conversion rate.');
  const [whole, fraction = ''] = rate.split('.');
  const multiplier = BigInt(whole + fraction);
  if (multiplier <= 0n) throw new Error('Use a positive conversion rate.');
  const numerator = amount * multiplier * 10n ** BigInt(precision(base));
  const divisor = 10n ** BigInt(precision(original) + fraction.length);
  return (numerator * 2n + divisor) / (divisor * 2n);
}

export function percentage(value: bigint, target: bigint) {
  if (target <= 0n) return null;
  const magnitude = value < 0n ? -value : value;
  const rounded = (magnitude * 20000n + target) / (2n * target);
  const basisPoints = value < 0n ? -rounded : rounded;
  return decimalAmount(basisPoints, 'USD');
}

export type LedgerInput = {
  amount_minor: number;
  transaction_type: string;
  occurred_at: string;
  currency: string;
};
export function ledgerStats<T extends LedgerInput>(
  entries: T[],
  currency: string,
  timezone: string,
  start?: string,
  end?: string,
) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const daily = new Map<string, bigint>();
  const filtered = entries.filter((entry) => {
    const day = formatter.format(new Date(entry.occurred_at));
    return (
      entry.currency === currency &&
      (!start || day >= start) &&
      (!end || day <= end)
    );
  });
  let income = 0n,
    business = 0n,
    personal = 0n,
    refunds = 0n,
    largest = 0n,
    payments = 0;
  for (const entry of filtered) {
    const amount = BigInt(entry.amount_minor);
    switch (entry.transaction_type) {
      case 'income': {
        income += amount;
        payments++;
        if (amount > largest) largest = amount;
        const day = formatter.format(new Date(entry.occurred_at));
        daily.set(day, (daily.get(day) ?? 0n) + amount);
        break;
      }
      case 'business_expense':
        business += amount;
        break;
      case 'personal_expense':
        personal += amount;
        break;
      case 'refund':
        refunds += amount;
        break;
    }
  }
  const chart = [...daily]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, total]) => ({ day, total: total.toString() }));
  const bestDay = [...daily].sort((a, b) =>
    a[1] === b[1] ? a[0].localeCompare(b[0]) : a[1] > b[1] ? -1 : 1,
  )[0];
  return {
    income,
    business,
    personal,
    refunds,
    net: income - business - refunds,
    largest,
    payments,
    average: payments ? income / BigInt(payments) : 0n,
    chart,
    bestDay,
    filtered,
  };
}
