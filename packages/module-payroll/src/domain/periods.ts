import type { PayrollDay, PayrollFrequency, PayrollPeriod } from '../types.js';
import { lastDayOfMonth, payrollDayText, payrollWeekday, shiftPayrollDay } from './days.js';

/**
 * PAY PERIODS (#286). Every run covers exactly one period of one frequency,
 * so two runs of a frequency never half-overlap and "the next run" always has
 * one answer:
 *
 * - **weekly**: seven days from the workspace's week-start day (Monday unless
 *   the owner changes it), so every weekly run lines up;
 * - **semi_monthly**: the 1st–15th, and the 16th to the end of the month;
 * - **monthly**: the calendar month.
 */

export const PAYROLL_FREQUENCIES: readonly PayrollFrequency[] = ['weekly', 'semi_monthly', 'monthly'];

export const PAYROLL_FREQUENCY_LABELS: Readonly<Record<PayrollFrequency, string>> = {
  weekly: 'Weekly',
  semi_monthly: 'Twice a month',
  monthly: 'Monthly',
};

export function isPayrollFrequency(value: string): value is PayrollFrequency {
  return (PAYROLL_FREQUENCIES as readonly string[]).includes(value);
}

/** 0 for Sunday … 6 for Saturday. */
export function isWeekday(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= 6;
}

/** The period of `frequency` that `day` falls in. `weekStartsOn` matters only for weekly. */
export function payrollPeriodContaining(
  frequency: PayrollFrequency,
  day: PayrollDay,
  weekStartsOn: number,
): PayrollPeriod {
  switch (frequency) {
    case 'weekly': {
      const back = (payrollWeekday(day) - weekStartsOn + 7) % 7;
      const from = shiftPayrollDay(day, -back);
      return { frequency, from, to: shiftPayrollDay(from, 6) };
    }
    case 'semi_monthly': {
      const month = day.slice(0, 8);
      return Number(day.slice(8)) <= 15
        ? { frequency, from: `${month}01`, to: `${month}15` }
        : { frequency, from: `${month}16`, to: lastDayOfMonth(day) };
    }
    case 'monthly':
      return { frequency, from: `${day.slice(0, 8)}01`, to: lastDayOfMonth(day) };
  }
}

/** The period right after this one. */
export function nextPayrollPeriod(period: PayrollPeriod, weekStartsOn: number): PayrollPeriod {
  return payrollPeriodContaining(period.frequency, shiftPayrollDay(period.to, 1), weekStartsOn);
}

/** The period right before this one. */
export function previousPayrollPeriod(period: PayrollPeriod, weekStartsOn: number): PayrollPeriod {
  return payrollPeriodContaining(period.frequency, shiftPayrollDay(period.from, -1), weekStartsOn);
}

/** True when `from`…`to` is exactly one period of the frequency — what a new run must cover. */
export function isPayrollPeriod(period: PayrollPeriod, weekStartsOn: number): boolean {
  const real = payrollPeriodContaining(period.frequency, period.from, weekStartsOn);
  return real.from === period.from && real.to === period.to;
}

/** "1–15 Dec 2026", "28 Dec 2026 – 3 Jan 2027", "Dec 2026". */
export function payrollPeriodText(period: Pick<PayrollPeriod, 'from' | 'to'>): string {
  const [fromYear, fromMonth] = period.from.split('-');
  const [toYear, toMonth] = period.to.split('-');
  if (fromYear === toYear && fromMonth === toMonth) {
    return `${Number(period.from.slice(8))}–${payrollDayText(period.to, true)}`;
  }
  return `${payrollDayText(period.from, fromYear !== toYear)} – ${payrollDayText(period.to, true)}`;
}

/** Whether two inclusive day ranges share at least one day. */
export function daysOverlap(a: { from: PayrollDay; to: PayrollDay }, b: { from: PayrollDay; to: PayrollDay }): boolean {
  return a.from <= b.to && b.from <= a.to;
}
