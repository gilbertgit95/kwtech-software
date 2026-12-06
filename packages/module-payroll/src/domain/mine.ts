import type { PayrollRunStatus } from '../types.js';
import { payrollPeriodText } from './periods.js';

/**
 * "My payslips" (#289): what a member is shown of their own pay.
 *
 * ⚠ WHOSE is decided by the member RECORDED on the payslip when its run was
 * finalized (#283), never by today's CRM link: a contact re-linked to another
 * account shows that account nothing from before.
 */

/**
 * How many of a person's payslips one read returns, newest first. Weekly pay
 * for four years is 208; past this the oldest are left off and the page says so.
 */
export const PAYROLL_MY_PAYSLIPS_MAX = 250;

/** A payslip is shown to its member once its run is finalized, and while it is not voided. */
export function isShownToMember(status: PayrollRunStatus): status is 'finalized' | 'paid' {
  return status === 'finalized' || status === 'paid';
}

/**
 * The notification's title when a run is paid: the period, ⚠ NEVER THE
 * AMOUNT — a notification shows on a lock screen and in a shared inbox
 * preview, and pay is nobody else's business.
 */
export function payrollPayslipReadyTitle(period: { from: string; to: string }): string {
  return `Your payslip for ${payrollPeriodText(period)} is ready`;
}
