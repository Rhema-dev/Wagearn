import { describe, expect, it } from 'vitest';
import {
  convertMinor,
  decimalAmount,
  ledgerStats,
  money,
  percentage,
  toMinor,
} from '../src/lib/finance';
import { endOfRound, inZone, localInput, rangeFor } from '../src/lib/dates';

describe('Money', () => {
  it('uses ISO precision and preserves exact minor units', () => {
    expect(toMinor('1600.01', 'USD')).toBe(160001n);
    expect(toMinor('7', 'JPY')).toBe(7n);
    expect(toMinor('1.002', 'KWD')).toBe(1002n);
    expect(() => toMinor('1.01', 'JPY')).toThrow();
    expect(() => toMinor('1e5', 'USD')).toThrow();
    expect(decimalAmount(-5n, 'USD')).toBe('-0.05');
    expect(money(-5n, 'USD')).toBe('-$0.05');
    expect(money('900719925474099301', 'USD')).toBe(
      '$9,007,199,254,740,993.01',
    );
  });
  it('uses half-up FX rounding across currency scales', () => {
    expect(convertMinor(101n, 'JPY', 'USD', '0.005')).toBe(51n);
    expect(convertMinor(12345n, 'USD', 'JPY', '1')).toBe(123n);
    expect(convertMinor(33n, 'USD', 'KWD', '1.234')).toBe(407n);
    expect(() => convertMinor(5n, 'USD', 'NGN', '0')).toThrow();
  });
  it('handles negative and zero-denominator target calculations', () => {
    expect(percentage(1n, 3n)).toBe('33.33');
    expect(percentage(2n, 3n)).toBe('66.67');
    expect(percentage(-6n, 10n)).toBe('-60.00');
    expect(percentage(5n, 0n)).toBeNull();
  });
});

describe('Private analytics', () => {
  it('keeps currencies distinct and counts refunds, business and personal expenses separately', () => {
    const row = (
      amount_minor: number,
      transaction_type: string,
      currency = 'USD',
    ) => ({
      amount_minor,
      transaction_type,
      currency,
      occurred_at: '2026-12-09T01:00:00Z',
    });
    const metrics = ledgerStats(
      [
        row(100, 'income'),
        row(150, 'business_expense'),
        row(10, 'refund'),
        row(25, 'personal_expense'),
        row(10000, 'income', 'NGN'),
      ],
      'USD',
      'America/Los_Angeles',
      '2026-12-08',
      '2026-12-08',
    );
    expect(metrics).toMatchObject({
      income: 100n,
      business: 150n,
      refunds: 10n,
      personal: 25n,
      net: -60n,
      payments: 1,
      largest: 100n,
    });
    expect(metrics.chart).toEqual([{ day: '2026-12-08', total: '100' }]);
  });
  it('has no fabricated values for an empty ledger', () => {
    expect(ledgerStats([], 'USD', 'UTC')).toMatchObject({
      income: 0n,
      net: 0n,
      average: 0n,
      chart: [],
      bestDay: undefined,
    });
  });
});

describe('Challenge time boundaries', () => {
  it('preserves local wall-clock time across DST', () => {
    const start = inZone('2026-03-07T12:00', 'America/New_York');
    expect(start).toBe('2026-03-07T17:00:00.000Z');
    expect(endOfRound(start, 'day', 'America/New_York')).toBe(
      '2026-03-08T16:00:00.000Z',
    );
    expect(localInput(start, 'America/New_York')).toBe('2026-03-07T12:00');
    expect(() => inZone('2026-03-08T02:30', 'America/New_York')).toThrow();
  });
  it('uses the day after a custom end as its exclusive upper limit', () => {
    expect(
      rangeFor('custom', 'Africa/Lagos', '2026-12-08', '2026-12-10'),
    ).toEqual({
      since_at: '2026-12-07T23:00:00.000Z',
      until_at: '2026-12-10T23:00:00.000Z',
    });
    expect(() => inZone('2026-02-31T12:00', 'UTC')).toThrow();
  });
});
