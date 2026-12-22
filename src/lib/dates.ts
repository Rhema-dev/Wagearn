import { TZDate } from '@date-fns/tz';
import {
  addDays,
  addMonths,
  addYears,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from 'date-fns';

export function inZone(value: string, zone: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) throw new Error('Enter a valid local date and time.');
  const [, year, month, day, hour, minute] = match.map(Number);
  const result = new TZDate(year, month - 1, day, hour, minute, 0, 0, zone);
  if (
    result.getFullYear() !== year ||
    result.getMonth() !== month - 1 ||
    result.getDate() !== day ||
    result.getHours() !== hour ||
    result.getMinutes() !== minute
  )
    throw new Error('That local time does not exist in the selected timezone.');
  return new Date(result.getTime()).toISOString();
}

export function localInput(value: string | Date, zone: string) {
  const date = TZDate.tz(zone, new Date(value).getTime());
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function endOfRound(start: string, duration: string, zone: string) {
  const date = TZDate.tz(zone, new Date(start).getTime());
  const end =
    duration === 'day'
      ? addDays(date, 1)
      : duration === 'week'
        ? addDays(date, 7)
        : duration === 'year'
          ? addYears(date, 1)
          : addMonths(
              date,
              duration === 'quarter' ? 3 : duration === 'half' ? 6 : 1,
            );
  return new Date(end.getTime()).toISOString();
}

export function dateLabel(value: string, zone = 'UTC') {
  return new Intl.DateTimeFormat('en', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: zone,
  }).format(new Date(value));
}

export function rangeFor(
  period: string | undefined,
  timezone: string,
  start?: string,
  end?: string,
) {
  const date = TZDate.tz(timezone, Date.now());
  const iso = (value: Date) => new Date(value.getTime()).toISOString();
  if (period === 'today')
    return {
      since_at: iso(startOfDay(date)),
      until_at: iso(addDays(startOfDay(date), 1)),
    };
  if (period === 'week')
    return {
      since_at: iso(startOfWeek(date, { weekStartsOn: 1 })),
      until_at: iso(addDays(startOfWeek(date, { weekStartsOn: 1 }), 7)),
    };
  if (period === 'month')
    return {
      since_at: iso(startOfMonth(date)),
      until_at: iso(addMonths(startOfMonth(date), 1)),
    };
  const valid = (value?: string) => value && /^\d{4}-\d{2}-\d{2}$/.test(value);
  try {
    if (period === 'custom')
      return {
        since_at: valid(start) ? inZone(`${start}T00:00`, timezone) : undefined,
        until_at: valid(end)
          ? iso(
              addDays(
                TZDate.tz(
                  timezone,
                  new Date(inZone(`${end}T00:00`, timezone)).getTime(),
                ),
                1,
              ),
            )
          : undefined,
      };
  } catch {
    return {};
  }
  return {};
}
