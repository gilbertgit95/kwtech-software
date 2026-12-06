import { type ContactLookup, contactNowOf, contactShown } from '@kwtech/module-kit';
import { payrollDayFromDate } from '../domain/days.js';
import { PAYROLL_OVERTIME_DEFAULT_BP, payrollProrationNote } from '../domain/pay.js';
import { payrollPayslipFigures } from '../domain/payslips.js';
import type {
  PayrollChangeView,
  PayrollEmployeeView,
  PayrollLineView,
  PayrollPayslipView,
  PayrollRunSummaryView,
  PayrollSettingsView,
} from '../types.js';
import type {
  PayrollEmployeeRow,
  PayrollLineRow,
  PayrollPayslipRow,
  PayrollRecurringLineRow,
  PayrollRunRow,
  PayrollSettingsRow,
} from './payroll.repository.js';

/** Rows to what the screens receive. Module-local, as every module's `render*`. */

const day = (date: Date) => payrollDayFromDate(date);
const iso = (date: Date | null) => (date ? date.toISOString() : null);

/** The workspace's settings, or the defaults when nobody saved any yet. */
export function renderPayrollSettings(row: PayrollSettingsRow | null): PayrollSettingsView {
  if (!row) return { weekStartsOn: 1, overtimeBp: PAYROLL_OVERTIME_DEFAULT_BP, version: 0 };
  return { weekStartsOn: row.weekStartsOn, overtimeBp: row.overtimeBp, version: row.version };
}

export function renderPayrollEmployee(
  row: PayrollEmployeeRow,
  extras: {
    lookup: ContactLookup;
    recurring: readonly PayrollRecurringLineRow[];
    lastPaidDay: string | null;
  },
): PayrollEmployeeView {
  const { now } = contactNowOf({ contactId: row.crmContactId, companyId: null, detailId: null }, extras.lookup);
  const shown = contactShown({ linked: true, atTime: { name: row.name, company: null, contact: null }, now });
  return {
    id: row.id,
    crmContactId: row.crmContactId,
    name: shown.name ?? row.name,
    savedName: shown.atTheTime,
    crmNote: shown.note,
    position: row.position,
    basis: row.basis,
    frequency: row.frequency,
    rate: row.rate,
    startDay: day(row.startDay),
    endDay: row.endDay ? day(row.endDay) : null,
    frequencySince: row.frequencySince ? day(row.frequencySince) : null,
    lastPaidDay: extras.lastPaidDay,
    recurringLines: extras.recurring.map((line) => ({
      id: line.id,
      kind: line.kind,
      label: line.label,
      amount: line.amount,
    })),
    version: row.version,
  };
}

export function renderPayrollLine(row: PayrollLineRow): PayrollLineView {
  return { id: row.id, kind: row.kind, label: row.label, amount: row.amount, recurring: row.recurring };
}

/**
 * Whether "Refresh rates" would change this draft payslip: the employee's
 * name, position, basis or rate, or the workspace's overtime rate, moved
 * since it was made.
 */
export function payslipRateChanged(
  slip: PayrollPayslipRow,
  employee: PayrollEmployeeRow | undefined,
  overtimeBp: number,
): boolean {
  if (!employee) return false;
  return (
    slip.name !== employee.name ||
    slip.position !== employee.position ||
    slip.basis !== employee.basis ||
    slip.rate !== employee.rate ||
    (slip.basis === 'hourly' && slip.overtimeBp !== overtimeBp)
  );
}

export function renderPayrollPayslip(
  row: PayrollPayslipRow,
  extras: { lines: readonly PayrollLineRow[]; periodFrom: Date; periodTo: Date; rateChanged: boolean },
): PayrollPayslipView {
  const figures = payrollPayslipFigures(row, extras.lines);
  return {
    id: row.id,
    employeeId: row.employeeId,
    crmContactId: row.crmContactId,
    name: row.name,
    position: row.position,
    basis: row.basis,
    rate: row.rate,
    coveredFrom: day(row.coveredFrom),
    coveredTo: day(row.coveredTo),
    periodDays: row.periodDays,
    coveredDays: row.coveredDays,
    dayHundredths: row.dayHundredths,
    hourMinutes: row.hourMinutes,
    overtimeMinutes: row.overtimeMinutes,
    overtimeBp: row.overtimeBp,
    baseOverride: row.baseOverride,
    computedBase: figures.computedBase,
    // ⚠ The STORED figures, never recomputed: a finalized payslip is what it was.
    base: row.base,
    overtime: row.overtime,
    gross: row.gross,
    additions: row.additions,
    deductions: row.deductions,
    net: row.net,
    prorationNote: payrollProrationNote(
      row.basis,
      { from: day(extras.periodFrom), to: day(extras.periodTo) },
      { from: day(row.coveredFrom), to: day(row.coveredTo) },
    ),
    rateChanged: extras.rateChanged,
    selfEdited: row.selfEdited,
    lines: extras.lines.map(renderPayrollLine),
  };
}

export function renderPayrollRunSummary(
  row: PayrollRunRow,
  payslips: readonly Pick<PayrollPayslipRow, 'gross' | 'additions' | 'deductions' | 'net'>[],
): PayrollRunSummaryView {
  let gross = 0;
  let additions = 0;
  let deductions = 0;
  let net = 0;
  for (const slip of payslips) {
    gross += slip.gross;
    additions += slip.additions;
    deductions += slip.deductions;
    net += slip.net;
  }
  return {
    id: row.id,
    frequency: row.frequency,
    periodFrom: day(row.periodFrom),
    periodTo: day(row.periodTo),
    payDay: day(row.payDay),
    status: row.status,
    people: payslips.length,
    gross,
    additions,
    deductions,
    net,
    reopened: row.reopened,
    correctsRunId: row.correctsRunId,
    createdAt: row.createdAt.toISOString(),
    finalizedAt: iso(row.finalizedAt),
    voidedAt: iso(row.voidedAt),
    paidAt: iso(row.paidAt),
    // A wire string narrowed: only `pay` writes it, from `isPayrollPlace`.
    paidPlace: row.paidPlace as PayrollRunSummaryView['paidPlace'],
    booksState: row.booksState,
    booksNote: row.booksNote,
  };
}

export function renderPayrollChange(
  row: { id: string; createdAt: Date; actorId: string; text: string },
  names: ReadonlyMap<string, string>,
): PayrollChangeView {
  return {
    id: row.id,
    at: row.createdAt.toISOString(),
    actorName: names.get(row.actorId) ?? 'A former member',
    text: row.text,
  };
}
