import { zonedDayKey } from '@kwtech/module-kit';
import type { PayrollDay } from '../types.js';

/**
 * Days of the WORKSPACE's calendar — a pay period, a start day, an end day —
 * never instants (PLAN §13, 2026-09-29; `.claude/rules/typescript.md`).
 *
 * ⚠ CARRIED AS `YYYY-MM-DD` and stored as a Postgres `DATE`. The books'
 * `prepareBooksDay` and its converters, copied structurally: a module never
 * imports another. Arithmetic is on UTC dates, which have no daylight saving,
 * so a day is always exactly one step.
 */

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/u;
const DAY_MS = 86_400_000;

/** A real calendar day from 2000 to 2999 (`2026-02-30` is refused, not rolled into March). */
export function isPayrollDay(raw: string): boolean {
  const match = DAY.exec(raw);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (year < 2000 || year > 2999) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** The day as Prisma writes it to a `DATE` column: midnight UTC of that day. Only at the database boundary. */
export function payrollDayToDate(day: PayrollDay): Date {
  return new Date(`${day}T00:00:00.000Z`);
}

/** A `DATE` column as Prisma reads it (midnight UTC) back to its day. */
export function payrollDayFromDate(date: Date): PayrollDay {
  return date.toISOString().slice(0, 10);
}

/** The WORKSPACE's today, at `now`. */
export function workspacePayrollDay(now: Date, timeZone: string): PayrollDay {
  return zonedDayKey(now, timeZone);
}

/** `day` moved by `count` days (negative: back). */
export function shiftPayrollDay(day: PayrollDay, count: number): PayrollDay {
  return payrollDayFromDate(new Date(payrollDayToDate(day).getTime() + count * DAY_MS));
}

/** How many days from `from` to `to`, both counted: 1 for one day, 0 when `to` is before `from`. */
export function payrollDaysInclusive(from: PayrollDay, to: PayrollDay): number {
  if (to < from) return 0;
  return Math.round((payrollDayToDate(to).getTime() - payrollDayToDate(from).getTime()) / DAY_MS) + 1;
}

/** 0 for Sunday … 6 for Saturday, as `Date.getUTCDay`. */
export function payrollWeekday(day: PayrollDay): number {
  return payrollDayToDate(day).getUTCDay();
}

/** The last day of the month `day` is in. */
export function lastDayOfMonth(day: PayrollDay): PayrollDay {
  const date = payrollDayToDate(day);
  return payrollDayFromDate(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)));
}

/** The later of two days. */
export function laterDay(a: PayrollDay, b: PayrollDay): PayrollDay {
  return a > b ? a : b;
}

/** The earlier of two days. */
export function earlierDay(a: PayrollDay, b: PayrollDay): PayrollDay {
  return a < b ? a : b;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "1 Dec", or "1 Dec 2026" with the year. Words, not a locale: a printed payslip reads the same everywhere. */
export function payrollDayText(day: PayrollDay, withYear = false): string {
  const [year, month, date] = day.split('-');
  const name = MONTHS[Number(month) - 1] ?? month;
  return withYear ? `${Number(date)} ${name} ${year}` : `${Number(date)} ${name}`;
}
