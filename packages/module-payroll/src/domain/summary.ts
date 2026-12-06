import type {
  PayrollRunStatus,
  PayrollSummaryEmployeeView,
  PayrollSummaryRunView,
  PayrollSummaryView,
} from '../types.js';
import { isPayrollDay, payrollDaysInclusive } from './days.js';

/**
 * THE SUMMARY (#287): what payroll cost over a date range, by person and by
 * run. Pure, so the screen, the CSV and the tests count the same way.
 *
 * ⚠ COUNTED BY PAY DAY. A paid run belongs to the day it was paid; a
 * finalized run not paid yet belongs to its period's last day and is marked
 * "not paid yet". Drafts and voided runs count nowhere — the same rule as
 * the books, so the two reports agree on a month.
 */

/** The longest range one summary reads: two years, enough for a year against the last. */
export const PAYROLL_SUMMARY_DAYS_MAX = 731;
/** The most runs one summary reads. Past it the summary says it is incomplete (`truncated`). */
export const PAYROLL_SUMMARY_RUNS_MAX = 400;

/** Which day a run counts on, and whether it was paid; null: it counts nowhere. */
export function payrollCountedDay(run: {
  status: PayrollRunStatus;
  payDay: string;
  periodTo: string;
}): { day: string; paid: boolean } | null {
  switch (run.status) {
    case 'paid':
      return { day: run.payDay, paid: true };
    case 'finalized':
      return { day: run.periodTo, paid: false };
    case 'draft':
    case 'voided':
      return null;
  }
}

export function checkSummaryRange(from: string, to: string): 'invalid_dates' | null {
  if (!isPayrollDay(from) || !isPayrollDay(to)) return 'invalid_dates';
  if (to < from) return 'invalid_dates';
  if (payrollDaysInclusive(from, to) > PAYROLL_SUMMARY_DAYS_MAX) return 'invalid_dates';
  return null;
}

export interface PayrollSummaryRunInput {
  id: string;
  frequency: PayrollSummaryRunView['frequency'];
  periodFrom: string;
  periodTo: string;
  payDay: string;
  status: PayrollRunStatus;
  payslips: ReadonlyArray<{
    employeeId: string;
    name: string;
    gross: number;
    additions: number;
    deductions: number;
    net: number;
  }>;
}

/**
 * Adds up the runs that count inside [from, to]. Runs outside the range, or
 * that count nowhere, are ignored here too, so a caller that read a little
 * more than it needed still gets the right totals.
 */
export function payrollSummaryOf(
  runs: readonly PayrollSummaryRunInput[],
  range: { from: string; to: string; truncated: boolean },
): PayrollSummaryView {
  const byRun: PayrollSummaryRunView[] = [];
  const people = new Map<string, PayrollSummaryEmployeeView & { lastDay: string }>();
  const totals = { gross: 0, additions: 0, deductions: 0, net: 0, unpaidNet: 0 };

  for (const run of runs) {
    const counted = payrollCountedDay(run);
    if (!counted || counted.day < range.from || counted.day > range.to) continue;
    const sums = { gross: 0, additions: 0, deductions: 0, net: 0 };
    for (const slip of run.payslips) {
      sums.gross += slip.gross;
      sums.additions += slip.additions;
      sums.deductions += slip.deductions;
      sums.net += slip.net;
      const person = people.get(slip.employeeId) ?? {
        employeeId: slip.employeeId,
        name: slip.name,
        runs: 0,
        gross: 0,
        additions: 0,
        deductions: 0,
        net: 0,
        lastDay: counted.day,
      };
      person.runs += 1;
      person.gross += slip.gross;
      person.additions += slip.additions;
      person.deductions += slip.deductions;
      person.net += slip.net;
      // The newest name a payslip saved: what the person is called now, or close to it.
      if (counted.day >= person.lastDay) {
        person.name = slip.name;
        person.lastDay = counted.day;
      }
      people.set(slip.employeeId, person);
    }
    totals.gross += sums.gross;
    totals.additions += sums.additions;
    totals.deductions += sums.deductions;
    totals.net += sums.net;
    if (!counted.paid) totals.unpaidNet += sums.net;
    byRun.push({
      runId: run.id,
      frequency: run.frequency,
      periodFrom: run.periodFrom,
      periodTo: run.periodTo,
      countedDay: counted.day,
      paid: counted.paid,
      people: run.payslips.length,
      ...sums,
    });
  }

  byRun.sort((a, b) =>
    a.countedDay === b.countedDay ? a.runId.localeCompare(b.runId) : a.countedDay < b.countedDay ? -1 : 1,
  );
  const byEmployee = [...people.values()]
    .map(({ lastDay: _lastDay, ...person }) => person)
    .sort((a, b) => a.name.localeCompare(b.name) || a.employeeId.localeCompare(b.employeeId));
  return {
    from: range.from,
    to: range.to,
    truncated: range.truncated,
    runs: byRun.length,
    people: byEmployee.length,
    ...totals,
    byEmployee,
    byRun,
  };
}
