import type { PayrollRefusal } from '../types.js';
import { pesoText } from './money.js';
import { PAYROLL_AMOUNT_MAX, PAYROLL_LABEL_MAX, PAYROLL_NAME_MAX } from './pay.js';
import { PAYROLL_REASON_MAX, PAYROLL_REASON_MIN } from './runs.js';

/**
 * THE ONE SENTENCE for each refusal (`ui-explains-reasons`): what is wrong
 * and, where there is one, the next step. A screen shows it as it is.
 */
export function payrollRefusalMessage(reason: PayrollRefusal): string {
  switch (reason) {
    case 'not_signed_in':
      return 'Your session has ended. Sign in again.';
    case 'not_found':
      return 'That is not in this workspace’s payroll. It may have been changed — reload and look again.';
    case 'conflict':
      return 'Somebody else changed this run at the same moment. It has been reloaded — check it, then try once more.';
    case 'invalid_name':
      return `A name is 1 to ${PAYROLL_NAME_MAX} characters.`;
    case 'invalid_position':
      return `A position is at most ${PAYROLL_NAME_MAX} characters.`;
    case 'invalid_basis':
      return 'Choose how they are paid: salary, daily rate or hourly rate.';
    case 'invalid_frequency':
      return 'Choose how often they are paid: weekly, twice a month or monthly.';
    case 'invalid_rate':
      return `A rate is above ₱0, in whole centavos, and at most ${pesoText(PAYROLL_AMOUNT_MAX)}.`;
    case 'invalid_day':
      return 'That is not a date.';
    case 'invalid_dates':
      return 'The last day cannot be before the first day.';
    case 'invalid_amount':
      return `An amount is above ₱0, in whole centavos, and at most ${pesoText(PAYROLL_AMOUNT_MAX)}.`;
    case 'invalid_label':
      return `Give the line a name of 1 to ${PAYROLL_LABEL_MAX} characters, such as “SSS” or “Cash advance”.`;
    case 'invalid_line_kind':
      return 'A line either adds to the pay or takes from it.';
    case 'invalid_quantity':
      return 'Days and hours cannot be negative or more than the period has. Use at most two decimals.';
    case 'invalid_period':
      return 'A run covers exactly one pay period: a week from the week-start day, the 1st–15th, the 16th to the end of the month, or a whole month.';
    case 'invalid_settings':
      return 'Choose a week-start day, and an overtime rate between ×1 and ×3.';
    case 'crm_unavailable':
      return 'The CRM cannot be reached, so people cannot be picked or checked right now. Try again in a moment.';
    case 'contact_archived':
      return 'That contact was archived or merged in the CRM. Pick them again, or restore them in the CRM first.';
    case 'already_employee':
      return 'That person is already an employee here. Open them in Employees to change their pay.';
    case 'limit_reached':
      return 'Your plan’s number of employees is reached. End somebody who left, or upgrade the plan.';
    case 'not_draft':
      return 'This run is finalized, so its numbers no longer change. Reopen it if it is not paid yet, or use Correct.';
    case 'not_reopenable':
      return 'Only a finalized run that is not paid yet can be reopened. Use Correct to void it and make a fixed copy.';
    case 'already_voided':
      return 'This run is voided. It stays for the record and cannot be changed.';
    case 'empty_run':
      return 'There is nobody on this run. Add employees first.';
    case 'negative_net':
      return 'Somebody’s net pay is below zero. Lower a deduction — the rest can go on the next run.';
    case 'overlapping_run':
      return 'They are already on another run for some of these days. Void that run first, or leave them off this one.';
    case 'not_employed_in_period':
      return 'They are not employed for any day of this period. Check their first and last day in Employees.';
    case 'run_exists':
      return 'There is already a run for this period. Open it, or void it first to start again.';
    case 'invalid_reason':
      return `Say why, in ${PAYROLL_REASON_MIN} to ${PAYROLL_REASON_MAX} characters. It stays with the run.`;
    case 'end_before_paid':
      return 'They were already paid for days after that. Void that run first, or choose a later last day.';
    case 'not_finalized':
      return 'Only a finalized run can be marked paid. Finalize it first.';
    case 'invalid_place':
      return 'Choose where the pay came from: cash, an e-wallet or the bank.';
    case 'future_day':
      return 'That day has not come yet. Mark it paid once the money has moved.';
    case 'nothing_to_pay':
      return 'This run adds up to ₱0.00 net, so there is nothing to pay.';
    case 'books_closed':
      return 'The books are closed on that day because profit was already shared through it. Choose a later pay day.';
    case 'books_refused':
      return 'The books refused to undo this run’s entry. Put the fix on the next run as a line instead.';
    case 'not_postable':
      return 'Only a paid run that is not in the books yet can be posted to them.';
  }
}
