import { payrollDayText } from '../../domain/days.js';
import { pesoText } from '../../domain/money.js';
import { PAYROLL_BASIS_LABELS, payrollDaysText, payrollHoursText } from '../../domain/pay.js';
import {
  nextPayrollPeriod,
  PAYROLL_FREQUENCY_LABELS,
  payrollPeriodContaining,
  payrollPeriodText,
} from '../../domain/periods.js';
import { PAYROLL_RUN_STATUS_LABELS } from '../../domain/runs.js';
import type {
  PayrollEmployeeView,
  PayrollFrequency,
  PayrollPayslipView,
  PayrollPeriod,
  PayrollRunStatus,
  PayrollRunSummaryView,
} from '../../types.js';

/**
 * The screens' pure rules — what a chip says, which period a new run
 * suggests, what needs attention before finalizing — unit-tested, so the
 * components stay thin.
 */

export type StatusTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

export const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

/** A run's chip: what it is and its colour. A reopened draft says so. */
export function runChip(run: Pick<PayrollRunSummaryView, 'status' | 'reopened'>): { label: string; tone: StatusTone } {
  const label = PAYROLL_RUN_STATUS_LABELS[run.status];
  return { label: run.status === 'draft' && run.reopened > 0 ? 'Reopened' : label, tone: RUN_TONES[run.status] };
}

const RUN_TONES: Readonly<Record<PayrollRunStatus, StatusTone>> = {
  draft: 'warning',
  finalized: 'info',
  paid: 'success',
  voided: 'neutral',
};

/**
 * Whether a PAID run is in the books (#288), as a chip; null for a run that
 * is not paid (or voided), where the question does not arise.
 */
export function booksChip(
  run: Pick<PayrollRunSummaryView, 'status' | 'booksState'>,
): { label: string; tone: StatusTone } | null {
  if (run.status !== 'paid') return null;
  switch (run.booksState) {
    case 'posted':
      return { label: 'In the books', tone: 'success' };
    case 'not_posted':
      return { label: 'Not in the books', tone: 'danger' };
    case 'not_connected':
      return { label: 'Books not connected', tone: 'neutral' };
    case 'none':
      return null;
  }
}

/** "Twice a month · 1–15 Dec 2026". */
export function runTitle(run: Pick<PayrollRunSummaryView, 'frequency' | 'periodFrom' | 'periodTo'>): string {
  return `${PAYROLL_FREQUENCY_LABELS[run.frequency]} · ${payrollPeriodText({ from: run.periodFrom, to: run.periodTo })}`;
}

/**
 * The period a new run of `frequency` should cover: the one after the latest
 * run of that frequency that is not voided, or — the first time — the period
 * holding today. Never a period that already has a live run.
 */
export function suggestedPeriod(
  frequency: PayrollFrequency,
  runs: readonly Pick<PayrollRunSummaryView, 'frequency' | 'periodFrom' | 'periodTo' | 'status'>[],
  today: string,
  weekStartsOn: number,
): PayrollPeriod {
  const live = runs
    .filter((run) => run.frequency === frequency && run.status !== 'voided')
    .sort((a, b) => (a.periodFrom < b.periodFrom ? 1 : -1));
  const latest = live[0];
  if (!latest) return payrollPeriodContaining(frequency, today, weekStartsOn);
  return nextPayrollPeriod({ frequency, from: latest.periodFrom, to: latest.periodTo }, weekStartsOn);
}

/** The frequencies somebody is actually paid at, in the usual order — what "New run" offers first. */
export function frequenciesInUse(
  employees: readonly Pick<PayrollEmployeeView, 'frequency' | 'endDay'>[],
): PayrollFrequency[] {
  const used = new Set(employees.map((employee) => employee.frequency));
  return (['weekly', 'semi_monthly', 'monthly'] as const).filter((frequency) => used.has(frequency));
}

/** "₱15,000.00 per period", "₱610.00 a day", "₱80.00 an hour". */
export function rateText(employee: Pick<PayrollEmployeeView, 'basis' | 'rate'>): string {
  switch (employee.basis) {
    case 'salary':
      return `${pesoText(employee.rate)} per period`;
    case 'daily':
      return `${pesoText(employee.rate)} a day`;
    case 'hourly':
      return `${pesoText(employee.rate)} an hour`;
  }
}

/** "Salary · twice a month". */
export function payText(employee: Pick<PayrollEmployeeView, 'basis' | 'frequency'>): string {
  return `${PAYROLL_BASIS_LABELS[employee.basis]} · ${PAYROLL_FREQUENCY_LABELS[employee.frequency].toLowerCase()}`;
}

/** Where an employee stands today: still employed, starting later, or ended. */
export function employmentText(
  employee: Pick<PayrollEmployeeView, 'startDay' | 'endDay'>,
  today: string,
): string | null {
  if (employee.startDay > today) return `Starts ${payrollDayText(employee.startDay, true)}`;
  if (employee.endDay && employee.endDay < today) return `Ended ${payrollDayText(employee.endDay, true)}`;
  if (employee.endDay) return `Last day ${payrollDayText(employee.endDay, true)}`;
  return null;
}

/** What a payslip's work column reads: "10 days", "40 h + 1.5 h OT", "Salary". */
export function workText(
  slip: Pick<PayrollPayslipView, 'basis' | 'dayHundredths' | 'hourMinutes' | 'overtimeMinutes'>,
): string {
  switch (slip.basis) {
    case 'salary':
      return 'Salary';
    case 'daily':
      return `${payrollDaysText(slip.dayHundredths)} ${slip.dayHundredths === 100 ? 'day' : 'days'}`;
    case 'hourly':
      return slip.overtimeMinutes > 0
        ? `${payrollHoursText(slip.hourMinutes)} h + ${payrollHoursText(slip.overtimeMinutes)} h OT`
        : `${payrollHoursText(slip.hourMinutes)} h`;
  }
}

/** One thing to look at before finalizing, and whether it blocks. */
export interface PayrollReviewNote {
  key: string;
  text: string;
  blocking: boolean;
}

/**
 * WHAT TO CHECK BEFORE FINALIZING, in plain words: who would be paid below
 * zero (blocks — the server refuses it too), who has no days or hours yet,
 * whose rates moved since, who changed their own payslip, and prorated or
 * hand-set salaries.
 */
export function reviewNotes(payslips: readonly PayrollPayslipView[]): PayrollReviewNote[] {
  const notes: PayrollReviewNote[] = [];
  if (payslips.length === 0) notes.push({ key: 'empty', text: 'Nobody is on this run yet.', blocking: true });
  for (const slip of payslips) {
    if (slip.net < 0) {
      notes.push({
        key: `net-${slip.id}`,
        text: `${slip.name}’s net pay is ${pesoText(slip.net)}. Lower a deduction — the rest can go on the next run.`,
        blocking: true,
      });
    }
    if (slip.basis !== 'salary' && slip.gross === 0) {
      notes.push({
        key: `zero-${slip.id}`,
        text: `${slip.name} has no ${slip.basis === 'daily' ? 'days' : 'hours'} entered.`,
        blocking: false,
      });
    }
    if (slip.rateChanged) {
      notes.push({
        key: `rate-${slip.id}`,
        text: `${slip.name}’s pay settings changed since this run started. Refresh rates to use them.`,
        blocking: false,
      });
    }
    if (slip.selfEdited) {
      notes.push({
        key: `self-${slip.id}`,
        text: `${slip.name} changed their own payslip on this run. Check the history.`,
        blocking: false,
      });
    }
    if (slip.baseOverride !== null) {
      notes.push({
        key: `base-${slip.id}`,
        text: `${slip.name}’s base pay was set by hand to ${pesoText(slip.baseOverride)} (the rules work out ${pesoText(slip.computedBase)}).`,
        blocking: false,
      });
    } else if (slip.prorationNote) {
      notes.push({
        key: `prorated-${slip.id}`,
        text: `${slip.name}: salary prorated — ${slip.prorationNote}.`,
        blocking: false,
      });
    }
  }
  return notes;
}
