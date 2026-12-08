import type { BadgePeriod } from './dashboard.models';

const PERIOD_DAYS: Partial<Record<BadgePeriod, number>> = {
  today: 1,
  '7d': 7,
  '30d': 30,
  '90d': 90,
};

/** Parses a `YYYY-MM-DD` string as local midnight; returns null if invalid. */
export function parseLocalDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(0);
  date.setFullYear(year, month - 1, day);
  date.setHours(0, 0, 0, 0);

  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
    ? date
    : null;
}

/**
 * Returns local midnight of the first day included in the period
 * (the reference day counts as day one), or null for "all time".
 */
export function getPeriodStartDate(period: BadgePeriod, referenceDate = new Date()): Date | null {
  const days = PERIOD_DAYS[period];

  if (!days) {
    return null;
  }

  const start = new Date(referenceDate);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - days + 1);

  return start;
}

export function getLocalDateString(date: Date): string {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}
