import type { PayrollBasis, PayrollDay, PayrollLineKind, PayrollPeriod, PayrollRefusal } from '../types.js';
import { earlierDay, laterDay, payrollDaysInclusive, payrollDayText } from './days.js';

/**
 * WHAT SOMEBODY IS PAID (#286), pure.
 *
 * ⚠ MONEY IS AN INTEGER NUMBER OF CENTAVOS (₱12.50 is 1250), and every step
 * that divides ROUNDS HALF UP TO THE CENTAVO, once, per line: the gross of
 * the base pay, the overtime, each addition and deduction. The payslip adds
 * up the rounded lines, so what is printed always adds up.
 *
 * ⚠ DAYS ARE KEPT IN HUNDREDTHS (5.5 days is 550) and HOURS IN MINUTES (8 h
 * 30 min is 510): integers, so a sum of a month of half-days never drifts.
 */

/** The most any one amount may be: a rate, a line, a payslip's gross. ₱10,000,000 — far below 2^31 centavos. */
export const PAYROLL_AMOUNT_MAX = 1_000_000_000;
/** A label: "SSS", "Cash advance 3 Dec". */
export const PAYROLL_LABEL_MAX = 60;
/** A name or a position. */
export const PAYROLL_NAME_MAX = 120;
/** The overtime multiplier, in basis points: 12,500 is ×1.25 (the default), between ×1 and ×3. */
export const PAYROLL_OVERTIME_DEFAULT_BP = 12_500;
export const PAYROLL_OVERTIME_MIN_BP = 10_000;
export const PAYROLL_OVERTIME_MAX_BP = 30_000;

export const PAYROLL_BASES: readonly PayrollBasis[] = ['salary', 'daily', 'hourly'];

export const PAYROLL_BASIS_LABELS: Readonly<Record<PayrollBasis, string>> = {
  salary: 'Salary',
  daily: 'Daily rate',
  hourly: 'Hourly rate',
};

/** What the rate means, beside its field. */
export const PAYROLL_RATE_HINTS: Readonly<Record<PayrollBasis, string>> = {
  salary: 'The amount for each pay period',
  daily: 'For each day worked',
  hourly: 'For each hour worked',
};

export function isPayrollBasis(value: string): value is PayrollBasis {
  return (PAYROLL_BASES as readonly string[]).includes(value);
}

export function isPayrollLineKind(value: string): value is PayrollLineKind {
  return value === 'addition' || value === 'deduction';
}

/** n / d rounded half up, for n ≥ 0 and d > 0. BigInt inside: rate × minutes × multiplier passes 2^53. */
export function roundDiv(numerator: number, denominator: number): number {
  const n = BigInt(Math.trunc(numerator));
  const d = BigInt(Math.trunc(denominator));
  return Number((2n * n + d) / (2n * d));
}

/** A rate or an amount: whole centavos, 1 … ₱10M. A rate of zero pays nothing and is refused. */
export function checkPayrollAmount(value: number): PayrollRefusal | null {
  return Number.isSafeInteger(value) && value > 0 && value <= PAYROLL_AMOUNT_MAX ? null : 'invalid_amount';
}

/** A label, trimmed: 1 … 60 characters, no line breaks. */
export function preparePayrollLabel(raw: string): { label: string } | { refused: PayrollRefusal } {
  const label = raw.replace(/\s+/gu, ' ').trim();
  if (label === '' || label.length > PAYROLL_LABEL_MAX) return { refused: 'invalid_label' };
  return { label };
}

/** The days of a period an employee is on, after their start, end and any change of frequency. Null: none. */
export function payrollCoverage(
  period: Pick<PayrollPeriod, 'from' | 'to'>,
  employee: { startDay: PayrollDay; endDay: PayrollDay | null; frequencySince: PayrollDay | null },
): { from: PayrollDay; to: PayrollDay } | null {
  const from = laterDay(laterDay(period.from, employee.startDay), employee.frequencySince ?? period.from);
  const to = employee.endDay ? earlierDay(period.to, employee.endDay) : period.to;
  return from <= to ? { from, to } : null;
}

/** What a payslip's base pay is worked out from. */
export interface PayrollBaseInput {
  basis: PayrollBasis;
  /** Centavos: per period (salary), per day, per hour. */
  rate: number;
  /** Days of the period, and the days the employee is on it (proration of a salary). */
  periodDays: number;
  coveredDays: number;
  /** Days worked, in hundredths (daily). */
  dayHundredths: number;
  /** Hours worked and overtime hours, in minutes (hourly). */
  hourMinutes: number;
  overtimeMinutes: number;
  /** The workspace's overtime multiplier, in basis points. */
  overtimeBp: number;
}

/**
 * The gross of the base pay, as one or two lines: the pay itself, and the
 * overtime for an hourly employee. Each rounded once.
 */
export function payrollBasePay(input: PayrollBaseInput): { base: number; overtime: number } {
  switch (input.basis) {
    case 'salary':
      // A salary is for the whole period; somebody on part of it gets the calendar days' share.
      return {
        base:
          input.coveredDays >= input.periodDays || input.periodDays <= 0
            ? input.rate
            : roundDiv(input.rate * input.coveredDays, input.periodDays),
        overtime: 0,
      };
    case 'daily':
      return { base: roundDiv(input.rate * input.dayHundredths, 100), overtime: 0 };
    case 'hourly':
      return {
        base: roundDiv(input.rate * input.hourMinutes, 60),
        overtime: roundDiv(input.rate * input.overtimeMinutes * input.overtimeBp, 60 * 10_000),
      };
  }
}

/** What a payslip adds up to. */
export interface PayrollTotals {
  gross: number;
  additions: number;
  deductions: number;
  net: number;
}

/** Gross (base + overtime) + additions − deductions. Net may come out below zero; finalizing refuses it. */
export function payrollTotals(
  pay: { base: number; overtime: number },
  lines: ReadonlyArray<{ kind: PayrollLineKind; amount: number }>,
): PayrollTotals {
  let additions = 0;
  let deductions = 0;
  for (const line of lines) {
    if (line.kind === 'addition') additions += line.amount;
    else deductions += line.amount;
  }
  const gross = pay.base + pay.overtime;
  return { gross, additions, deductions, net: gross + additions - deductions };
}

/** "Started 10 Dec: 6 of 15 days", "Left 20 Dec: 20 of 31 days", or null when they are on the whole period. */
export function payrollProrationNote(
  basis: PayrollBasis,
  period: Pick<PayrollPeriod, 'from' | 'to'>,
  covered: { from: PayrollDay; to: PayrollDay },
): string | null {
  if (basis !== 'salary') return null;
  const periodDays = payrollDaysInclusive(period.from, period.to);
  const coveredDays = payrollDaysInclusive(covered.from, covered.to);
  if (coveredDays >= periodDays) return null;
  const parts: string[] = [];
  if (covered.from > period.from) parts.push(`From ${payrollDayText(covered.from)}`);
  if (covered.to < period.to) parts.push(`to ${payrollDayText(covered.to)}`);
  return `${parts.join(' ')}: ${coveredDays} of ${periodDays} days`;
}

/**
 * Days worked as typed ("5", "5.5", "5.25") → hundredths, or null. At most
 * the period's days: nobody works 40 days in a month.
 */
export function parsePayrollDays(raw: string, maxDays: number): number | null {
  const text = raw.trim();
  if (text === '') return 0;
  if (!/^\d{1,3}(\.\d{1,2})?$/u.test(text)) return null;
  const hundredths = Math.round(Number(text) * 100);
  return hundredths <= maxDays * 100 ? hundredths : null;
}

/** Hours as typed ("8", "8.5", "8:30") → minutes, or null. At most 24 a day of the period. */
export function parsePayrollHours(raw: string, maxDays: number): number | null {
  const text = raw.trim();
  if (text === '') return 0;
  const clock = /^(\d{1,4}):([0-5]\d)$/u.exec(text);
  const minutes = clock
    ? Number(clock[1]) * 60 + Number(clock[2])
    : /^\d{1,4}(\.\d{1,2})?$/u.test(text)
      ? Math.round(Number(text) * 60)
      : null;
  if (minutes === null) return null;
  return minutes <= maxDays * 24 * 60 ? minutes : null;
}

/** Hundredths of a day as the field shows them: 550 → "5.5", 500 → "5". */
export function payrollDaysText(hundredths: number): string {
  return (hundredths / 100).toFixed(2).replace(/\.?0+$/u, '');
}

/** Minutes as hours: 510 → "8.5", 485 → "8.08". */
export function payrollHoursText(minutes: number): string {
  return (minutes / 60).toFixed(2).replace(/\.?0+$/u, '');
}

/** A quantity a service accepts: whole, not negative, within the period. */
export function checkPayrollQuantities(
  quantities: { dayHundredths: number; hourMinutes: number; overtimeMinutes: number },
  periodDays: number,
): PayrollRefusal | null {
  const { dayHundredths, hourMinutes, overtimeMinutes } = quantities;
  const whole = [dayHundredths, hourMinutes, overtimeMinutes].every((n) => Number.isSafeInteger(n) && n >= 0);
  if (!whole) return 'invalid_quantity';
  if (dayHundredths > periodDays * 100) return 'invalid_quantity';
  if (hourMinutes + overtimeMinutes > periodDays * 24 * 60) return 'invalid_quantity';
  return null;
}
