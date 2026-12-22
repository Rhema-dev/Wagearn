'use client';

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useId } from 'react';
import { money, precision } from '@/lib/finance';

export function EarningsChart({
  points,
  currency,
  compact = false,
}: {
  points: { day: string; total: string }[];
  currency: string;
  compact?: boolean;
}) {
  const id = useId().replace(/[^a-z0-9]/gi, '');
  if (!points.length)
    return (
      <div className="chart-blank">
        Your earnings timeline will appear here.
      </div>
    );
  const divisor = 10 ** precision(currency);
  const values = points.map((p) => ({ ...p, axis: Number(p.total) / divisor }));
  return (
    <div
      className={compact ? 'chart-compact' : 'chart-full'}
      aria-label="Recorded income over time"
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={values}
          margin={{ top: 12, right: 10, bottom: 0, left: compact ? -22 : 3 }}
        >
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#b5ef57" stopOpacity={0.36} />
              <stop offset="100%" stopColor="#b5ef57" stopOpacity={0.03} />
            </linearGradient>
          </defs>
          <CartesianGrid
            stroke="var(--chart-grid, #e5e9e1)"
            strokeDasharray="4 5"
            vertical={false}
          />
          <XAxis
            dataKey="day"
            tick={{
              fontSize: compact ? 10 : 11,
              fill: 'var(--chart-muted, #626e65)',
            }}
            tickLine={false}
            axisLine={false}
            minTickGap={15}
            tickFormatter={(key: string) =>
              /^\d{4}-/.test(key) ? key.slice(5) : key
            }
          />
          <YAxis
            tick={{ fontSize: 10, fill: 'var(--chart-muted, #626e65)' }}
            tickLine={false}
            axisLine={false}
            width={52}
            tickFormatter={(value: number) =>
              Intl.NumberFormat('en', {
                notation: 'compact',
                maximumFractionDigits: 1,
              }).format(value)
            }
          />
          <Tooltip
            content={({ active, payload }) =>
              active && payload?.[0] ? (
                <div className="chart-tooltip">
                  <span>{payload[0].payload.day}</span>
                  <strong>{money(payload[0].payload.total, currency)}</strong>
                </div>
              ) : null
            }
          />
          <Area
            dataKey="axis"
            type="monotone"
            stroke="var(--chart-line, #5d9a24)"
            strokeWidth={2.7}
            fill={`url(#${id})`}
            dot={values.length === 1}
            activeDot={{ r: 4 }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
