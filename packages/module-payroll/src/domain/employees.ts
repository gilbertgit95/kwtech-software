import type { PayrollBasis, PayrollDay, PayrollFrequency, PayrollRefusal } from '../types.js';
import { isPayrollDay, laterDay, shiftPayrollDay } from './days.js';
import { checkPayrollAmount, isPayrollBasis, PAYROLL_NAME_MAX } from './pay.js';
import { isPayrollFrequency, payrollPeriodContaining } from './periods.js';

/**
 * AN EMPLOYEE (#286): a CRM contact this workspace pays, and how.
 *
 * ⚠ PEOPLE ARE THE CRM'S. The employee row holds the contact's id and the
 * name AT THE TIME it was saved; the screens show today's name from the CRM
 * beside it. There is no account id here: who a person IS, for "My payslips"
 * (#289), is the CRM contact's link (#284), read when a run is finalized.
 */

/** What the form sends, before it is checked. Money in centavos, days as `YYYY-MM-DD`. */
export interface PayrollEmployeeDraft {
  position: string;
  basis: string;
  frequency: string;
  rate: number;
  startDay: string;
  endDay: string | null;
}

/** A checked draft. */
export interface PayrollEmployeeFields {
  position: string;
  basis: PayrollBasis;
  frequency: PayrollFrequency;
  rate: number;
  startDay: PayrollDay;
  endDay: PayrollDay | null;
}

/** Every field, or the first refusal. Position may be blank ("Staff" is shown). */
export function preparePayrollEmployee(
  draft: PayrollEmployeeDraft,
): { fields: PayrollEmployeeFields } | { refused: PayrollRefusal } {
  const position = draft.position.replace(/\s+/gu, ' ').trim();
  if (position.length > PAYROLL_NAME_MAX) return { refused: 'invalid_position' };
  if (!isPayrollBasis(draft.basis)) return { refused: 'invalid_basis' };
  if (!isPayrollFrequency(draft.frequency)) return { refused: 'invalid_frequency' };
  if (checkPayrollAmount(draft.rate)) return { refused: 'invalid_rate' };
  if (!isPayrollDay(draft.startDay)) return { refused: 'invalid_day' };
  const endDay = draft.endDay?.trim() ? draft.endDay.trim() : null;
  if (endDay !== null && !isPayrollDay(endDay)) return { refused: 'invalid_day' };
  if (endDay !== null && endDay < draft.startDay) return { refused: 'invalid_dates' };
  return {
    fields: {
      position,
      basis: draft.basis,
      frequency: draft.frequency,
      rate: draft.rate,
      startDay: draft.startDay,
      endDay,
    },
  };
}

/**
 * WHEN A NEW PAY FREQUENCY STARTS (#283, loophole 3): at the next boundary,
 * never inside a period already being paid — so the same days are never on a
 * weekly run and a monthly run both.
 *
 * - Nobody has paid them yet: the change is immediate (`null`, no lower bound).
 * - Otherwise: the day after the OLD frequency's period that holds today, and
 *   never before the day after the last day they were paid for.
 *
 * The first period of the new frequency may then be partial, and a salary is
 * prorated by calendar days for it, like a mid-period start.
 */
export function planFrequencySince(input: {
  from: PayrollFrequency;
  to: PayrollFrequency;
  today: PayrollDay;
  weekStartsOn: number;
  /** The last day covered by any of their payslips on a run that is not voided; null: never paid. */
  lastPaidDay: PayrollDay | null;
  /** The bound already in force, kept when the frequency does not change. */
  current: PayrollDay | null;
}): PayrollDay | null {
  if (input.from === input.to) return input.current;
  if (input.lastPaidDay === null) return null;
  const oldPeriod = payrollPeriodContaining(input.from, input.today, input.weekStartsOn);
  return laterDay(shiftPayrollDay(oldPeriod.to, 1), shiftPayrollDay(input.lastPaidDay, 1));
}

/**
 * Ending somebody (`endDay`) never cuts a day they were already paid for: an
 * end before the last paid day would leave a payslip for days after they
 * left. Void that run first, or end them later.
 */
export function checkPayrollEnd(endDay: PayrollDay | null, lastPaidDay: PayrollDay | null): PayrollRefusal | null {
  if (endDay === null || lastPaidDay === null) return null;
  return endDay < lastPaidDay ? 'end_before_paid' : null;
}

/** Whether somebody is still employed on `day`: started, and not ended before it. */
export function isEmployedOn(employee: { startDay: PayrollDay; endDay: PayrollDay | null }, day: PayrollDay): boolean {
  return employee.startDay <= day && (employee.endDay === null || employee.endDay >= day);
}
