import type { PayrollBooksState, PayrollPlace, PayrollRefusal, PayrollRunStatus } from '../types.js';
import { isPayrollDay } from './days.js';

/**
 * WHAT A RUN MAY DO NEXT (#286). A run moves
 *
 *     draft ──finalize──▶ finalized ──pay (#288)──▶ paid
 *       ▲                    │
 *       └──────reopen────────┘          any but voided ──void──▶ voided
 *
 * ⚠ A FINALIZED RUN IS FROZEN. Its payslips may already be printed and
 * handed out, so its numbers never change in place: REOPEN (finalized and not
 * paid — no money has moved) sends it back to a draft, marked; CORRECT voids
 * it and copies it into a new draft; a small mistake in a paid run is a line
 * on the next run. Nothing is deleted.
 */

export const PAYROLL_RUN_STATUS_LABELS: Readonly<Record<PayrollRunStatus, string>> = {
  draft: 'Draft',
  finalized: 'Finalized',
  paid: 'Paid',
  voided: 'Voided',
};

/** The reason a void needs: 3 … 200 characters, so the history says why. */
export const PAYROLL_REASON_MIN = 3;
export const PAYROLL_REASON_MAX = 200;

/** Changing what is on a run — people, days, hours, lines, the pay date. */
export function checkRunEditable(status: PayrollRunStatus): PayrollRefusal | null {
  switch (status) {
    case 'draft':
      return null;
    case 'voided':
      return 'already_voided';
    case 'finalized':
    case 'paid':
      return 'not_draft';
  }
}

/** Finalizing: a draft with somebody on it, and nobody's net pay below zero. */
export function checkRunFinalize(
  status: PayrollRunStatus,
  payslips: ReadonlyArray<{ net: number }>,
): PayrollRefusal | null {
  const editable = checkRunEditable(status);
  if (editable) return editable;
  if (payslips.length === 0) return 'empty_run';
  if (payslips.some((payslip) => payslip.net < 0)) return 'negative_net';
  return null;
}

/** Reopening: finalized and NOT paid. Once money moved, only Correct or a line on the next run. */
export function checkRunReopen(status: PayrollRunStatus): PayrollRefusal | null {
  if (status === 'voided') return 'already_voided';
  return status === 'finalized' ? null : 'not_reopenable';
}

/** Voiding (and Correct, which voids first): anything not voided already. */
export function checkRunVoid(status: PayrollRunStatus): PayrollRefusal | null {
  return status === 'voided' ? 'already_voided' : null;
}

/** A void's reason, trimmed, or why it is refused. */
export function preparePayrollReason(raw: string): { reason: string } | { refused: PayrollRefusal } {
  const reason = raw.replace(/\s+/gu, ' ').trim();
  if (reason.length < PAYROLL_REASON_MIN || reason.length > PAYROLL_REASON_MAX) return { refused: 'invalid_reason' };
  return { reason };
}

/** Whether a run still counts for "is this person already paid for these days": every run but a voided one. */
export function isRunCounted(status: PayrollRunStatus): boolean {
  return status !== 'voided';
}

/** Where pay may come from: the books' places (#288). */
export const PAYROLL_PLACES: readonly PayrollPlace[] = ['cash', 'ewallet', 'bank'];

export const PAYROLL_PLACE_LABELS: Readonly<Record<PayrollPlace, string>> = {
  cash: 'Cash',
  ewallet: 'E-wallet',
  bank: 'Bank',
};

export function isPayrollPlace(value: string): value is PayrollPlace {
  return (PAYROLL_PLACES as readonly string[]).includes(value);
}

/**
 * Whether a run may be marked paid (#288): finalized, from a place, on a day
 * from the period's first day to today (pay may come before the period ends),
 * and for more than nothing.
 */
export function checkRunPay(
  run: { status: PayrollRunStatus; periodFrom: string; net: number },
  input: { place: string; payDay: string },
  today: string,
): PayrollRefusal | null {
  if (run.status === 'voided') return 'already_voided';
  if (run.status !== 'finalized') return 'not_finalized';
  if (!isPayrollPlace(input.place)) return 'invalid_place';
  if (!isPayrollDay(input.payDay) || input.payDay < run.periodFrom) return 'invalid_day';
  if (input.payDay > today) return 'future_day';
  if (run.net <= 0) return 'nothing_to_pay';
  return null;
}

/** Whether "Post to books" applies: paid, and not in the books yet. */
export function checkRunPost(run: { status: PayrollRunStatus; booksState: PayrollBooksState }): PayrollRefusal | null {
  if (run.status !== 'paid') return 'not_postable';
  return run.booksState === 'posted' ? 'not_postable' : null;
}
