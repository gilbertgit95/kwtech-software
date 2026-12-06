import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import {
  isPayrollDay,
  payrollDayFromDate,
  payrollDaysInclusive,
  payrollDayText,
  payrollDayToDate,
  shiftPayrollDay,
} from '../domain/days.js';
import { pesoText } from '../domain/money.js';
import {
  checkPayrollAmount,
  checkPayrollQuantities,
  isPayrollLineKind,
  PAYROLL_AMOUNT_MAX,
  PAYROLL_OVERTIME_MAX_BP,
  PAYROLL_OVERTIME_MIN_BP,
  payrollCoverage,
  payrollDaysText,
  payrollHoursText,
  preparePayrollLabel,
} from '../domain/pay.js';
import { payrollPayslipFigures } from '../domain/payslips.js';
import {
  daysOverlap,
  isPayrollFrequency,
  isPayrollPeriod,
  isWeekday,
  PAYROLL_FREQUENCY_LABELS,
  payrollPeriodContaining,
  payrollPeriodText,
} from '../domain/periods.js';
import {
  checkRunEditable,
  checkRunFinalize,
  checkRunPay,
  checkRunPost,
  checkRunReopen,
  checkRunVoid,
  PAYROLL_PLACE_LABELS,
  preparePayrollReason,
} from '../domain/runs.js';
import type { PayrollLineKind, PayrollPlace, PayrollSettingsView } from '../types.js';
import { payrollError, unwrap } from './payroll.errors.js';
import { PayrollEventPublisher } from './payroll.events.js';
import { countedPayslips } from './payroll.queries.js';
import type {
  InScope,
  PayrollEmployeeRow,
  PayrollLineRow,
  PayrollPayslipFiguresRow,
  PayrollPayslipRow,
  PayrollRecurringLineRow,
  PayrollRunRow,
  PayrollRunVersionedData,
  PayrollTransaction,
  PayrollWriteClient,
} from './payroll.repository.js';
import { PAYROLL_BOOKS_LEDGER, PAYROLL_NOTIFIER, PAYROLL_PEOPLE, PAYROLL_PRISMA_WRITE } from './payroll.tokens.js';
import { renderPayrollSettings } from './payroll.views.js';
import { PayrollContactService } from './payroll-contact.service.js';
import { PayrollTimeZoneService } from './payroll-time-zone.service.js';
import type { PayrollBooksLedger, PayrollBooksOutcome, PayrollNotifier, PayrollPeople } from './ports.js';

/** The most lines one payslip may carry: it is read by a person. */
export const PAYROLL_LINES_MAX = 40;
/** The most people one run may carry. */
export const PAYROLL_RUN_PEOPLE_MAX = 500;

/** What a screen changes on one payslip. Omitted: unchanged. `baseOverride: null` clears a hand-set amount. */
export interface PayrollPayslipChange {
  dayHundredths?: number | undefined;
  hourMinutes?: number | undefined;
  overtimeMinutes?: number | undefined;
  baseOverride?: number | null | undefined;
}

/**
 * Runs, from the first draft to frozen (#286): who is on one, days, hours,
 * additions and deductions, then finalize, reopen, void and correct.
 *
 * ## ⚠ ONE VERSION FOR THE WHOLE RUN
 *
 * Every change — a payslip, a line, the pay day, a status — first moves the
 * run's `version` from the one the screen read (compare-and-set). Two
 * preparers on one run never overwrite each other: the second is told to
 * look again. Moving the version FIRST also holds the run's row for the rest
 * of the transaction, so a finalize cannot slip in between.
 *
 * ## ⚠ NOBODY IS PAID TWICE FOR A DAY
 *
 * Adding somebody to a run, and finalizing it, both check every other payslip
 * of theirs on a run that is not voided for a day in common. A run covers
 * exactly one period of one frequency, and a change of frequency starts at the
 * next boundary (`planFrequencySince`), so this is the backstop, not the rule.
 */
@Injectable()
export class PayrollRunService {
  private readonly logger = new Logger('PayrollRuns');

  constructor(
    @Inject(PAYROLL_PRISMA_WRITE) private readonly prisma: PayrollWriteClient,
    private readonly contacts: PayrollContactService,
    private readonly events: PayrollEventPublisher,
    private readonly zones: PayrollTimeZoneService,
    /** ⚠ Unbound: no run can be finalized — see `PAYROLL_PEOPLE`. */
    @Optional() @Inject(PAYROLL_PEOPLE) private readonly people?: PayrollPeople,
    /** Unbound: runs are paid with "Books not connected" — see `PAYROLL_BOOKS_LEDGER`. */
    @Optional() @Inject(PAYROLL_BOOKS_LEDGER) private readonly books?: PayrollBooksLedger,
    /** Unbound: nobody is told their payslip is ready — see `PAYROLL_NOTIFIER`. */
    @Optional() @Inject(PAYROLL_NOTIFIER) private readonly notifier?: PayrollNotifier,
  ) {}

  // ── starting a run ────────────────────────────────────────────────────────

  /**
   * A new draft for one period, with everybody of that frequency employed in
   * it: their recurring lines on, days and hours at zero for the preparer to
   * fill in. Who is left off, and why, goes in the history.
   */
  async create(scope: InScope, actorId: string, input: { frequency: string; periodFrom: string }): Promise<string> {
    if (!isPayrollFrequency(input.frequency)) throw payrollError('invalid_frequency');
    if (!isPayrollDay(input.periodFrom)) throw payrollError('invalid_day');
    const frequency = input.frequency;
    const settings = renderPayrollSettings(
      await this.prisma.payrollSettings.findUnique({ where: { workspaceId: scope.workspaceId } }),
    );
    const period = payrollPeriodContaining(frequency, input.periodFrom, settings.weekStartsOn);
    if (period.from !== input.periodFrom || !isPayrollPeriod(period, settings.weekStartsOn)) {
      throw payrollError('invalid_period');
    }
    const candidates = await this.prisma.payrollEmployee.findMany({
      where: { ...scope, frequency },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      take: PAYROLL_RUN_PEOPLE_MAX,
    });
    // Today's CRM state, asked BEFORE the transaction. A CRM that cannot answer leaves nobody off.
    const lookup = await this.contacts.lookup(
      scope,
      candidates.map((row) => row.crmContactId),
    );

    const runId = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.payrollRun.findFirst({
        where: { ...scope, frequency, periodFrom: payrollDayToDate(period.from), status: { not: 'voided' } },
      });
      if (existing) throw payrollError('run_exists');
      const run = await tx.payrollRun.create({
        data: {
          ...scope,
          frequency,
          periodFrom: payrollDayToDate(period.from),
          periodTo: payrollDayToDate(period.to),
          payDay: payrollDayToDate(period.to),
          correctsRunId: null,
          createdById: actorId,
        },
      });
      const paid = await countedPayslips(
        tx,
        scope,
        candidates.map((row) => row.id),
        run.periodFrom,
      );
      const recurring = await this.recurringOf(
        tx,
        scope,
        candidates.map((row) => row.id),
      );
      const added: string[] = [];
      const skipped: string[] = [];
      for (const employee of candidates) {
        const archived = lookup.get({
          contactId: employee.crmContactId,
          companyId: null,
          detailId: null,
        })?.contactArchived;
        const covered = payrollCoverage(period, {
          startDay: payrollDayFromDate(employee.startDay),
          endDay: employee.endDay ? payrollDayFromDate(employee.endDay) : null,
          frequencySince: employee.frequencySince ? payrollDayFromDate(employee.frequencySince) : null,
        });
        if (!covered) continue;
        if (archived) {
          skipped.push(`${employee.name} (archived in the CRM)`);
          continue;
        }
        const clash = paid.some(
          ({ payslip }) =>
            payslip.employeeId === employee.id &&
            daysOverlap(covered, {
              from: payrollDayFromDate(payslip.coveredFrom),
              to: payrollDayFromDate(payslip.coveredTo),
            }),
        );
        if (clash) {
          skipped.push(`${employee.name} (already on another run for some of these days)`);
          continue;
        }
        await this.createPayslip(tx, scope, run, employee, settings, recurring.get(employee.id) ?? []);
        added.push(employee.name);
      }
      const text = [
        `Started the ${PAYROLL_FREQUENCY_LABELS[frequency].toLowerCase()} run for ${payrollPeriodText(period)} with ${counted(added.length, 'person', 'people')}.`,
        skipped.length > 0 ? `Left off: ${skipped.join(', ')}.` : '',
      ]
        .filter(Boolean)
        .join(' ');
      await this.log(tx, scope, run.id, actorId, text);
      return run.id;
    });
    await this.announce(scope, runId, actorId);
    return runId;
  }

  // ── changing a draft (payroll:prepare) ───────────────────────────────────

  async addEmployee(
    scope: InScope,
    actorId: string,
    runId: string,
    expectedVersion: number,
    employeeId: string,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const run = await this.openDraft(tx, scope, runId, expectedVersion);
      const employee = await tx.payrollEmployee.findFirst({ where: { ...scope, id: employeeId } });
      if (!employee) throw payrollError('not_found');
      if (employee.frequency !== run.frequency) {
        throw payrollError(
          'invalid_frequency',
          `${employee.name} is paid ${PAYROLL_FREQUENCY_LABELS[employee.frequency].toLowerCase()}, and this is a ${PAYROLL_FREQUENCY_LABELS[run.frequency].toLowerCase()} run. Start a run of their frequency, or change it in Employees.`,
        );
      }
      const covered = this.coverageOf(run, employee);
      if (!covered) throw payrollError('not_employed_in_period');
      const existing = await tx.payrollPayslip.findMany({
        where: { ...scope, runId: { in: [run.id] } },
        orderBy: [{ id: 'asc' }],
        take: PAYROLL_RUN_PEOPLE_MAX + 1,
      });
      if (existing.some((slip) => slip.employeeId === employee.id))
        throw payrollError('already_employee', `${employee.name} is already on this run.`);
      if (existing.length >= PAYROLL_RUN_PEOPLE_MAX) {
        throw payrollError('invalid_quantity', `One run has at most ${PAYROLL_RUN_PEOPLE_MAX} people.`);
      }
      await this.refuseOverlap(tx, scope, run.id, employee, covered);
      const settings = renderPayrollSettings(
        await tx.payrollSettings.findUnique({ where: { workspaceId: scope.workspaceId } }),
      );
      const recurring = await this.recurringOf(tx, scope, [employee.id]);
      await this.bump(tx, scope, run, expectedVersion);
      await this.createPayslip(tx, scope, run, employee, settings, recurring.get(employee.id) ?? []);
      await this.log(tx, scope, run.id, actorId, `Added ${employee.name}.`);
    });
    await this.announce(scope, runId, actorId);
  }

  async removePayslip(
    scope: InScope,
    actorId: string,
    runId: string,
    expectedVersion: number,
    payslipId: string,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const run = await this.openDraft(tx, scope, runId, expectedVersion);
      const slip = await tx.payrollPayslip.findFirst({ where: { ...scope, id: payslipId, runId: run.id } });
      if (!slip) throw payrollError('not_found');
      await this.bump(tx, scope, run, expectedVersion);
      await tx.payrollLine.deleteMany({ where: { ...scope, payslipId: slip.id } });
      await tx.payrollPayslip.deleteMany({ where: { ...scope, id: slip.id, runId: run.id } });
      await this.log(tx, scope, run.id, actorId, `Took ${slip.name} off this run.`);
    });
    await this.announce(scope, runId, actorId);
  }

  /** Days, hours, overtime, or a hand-set base pay for a prorated salary. */
  async updatePayslip(
    scope: InScope,
    actorId: string,
    runId: string,
    expectedVersion: number,
    payslipId: string,
    change: PayrollPayslipChange,
  ): Promise<void> {
    const mine = await this.actorContact(scope, actorId);
    await this.prisma.$transaction(async (tx) => {
      const run = await this.openDraft(tx, scope, runId, expectedVersion);
      const slip = await tx.payrollPayslip.findFirst({ where: { ...scope, id: payslipId, runId: run.id } });
      if (!slip) throw payrollError('not_found');
      const next = {
        dayHundredths: change.dayHundredths ?? slip.dayHundredths,
        hourMinutes: change.hourMinutes ?? slip.hourMinutes,
        overtimeMinutes: change.overtimeMinutes ?? slip.overtimeMinutes,
        baseOverride: change.baseOverride === undefined ? slip.baseOverride : change.baseOverride,
      };
      const quantity = checkPayrollQuantities(next, slip.periodDays);
      if (quantity) throw payrollError(quantity);
      if (next.baseOverride !== null) {
        if (slip.basis !== 'salary') {
          throw payrollError(
            'invalid_amount',
            'Only a salary’s base pay is set by hand. Change days or hours instead.',
          );
        }
        // Zero is allowed here: somebody away the whole period, kept on the run for their deductions.
        if (
          !Number.isSafeInteger(next.baseOverride) ||
          next.baseOverride < 0 ||
          next.baseOverride > PAYROLL_AMOUNT_MAX
        ) {
          throw payrollError('invalid_amount');
        }
      }
      const said = describeChange(slip, next);
      if (said.length === 0) return;
      await this.bump(tx, scope, run, expectedVersion);
      const lines = await tx.payrollLine.findMany({
        where: { ...scope, payslipId: slip.id },
        orderBy: [{ createdAt: 'asc' }],
        take: PAYROLL_LINES_MAX,
      });
      const self = mine !== null && mine === slip.crmContactId;
      await tx.payrollPayslip.updateMany({
        where: { ...scope, id: slip.id },
        data: { ...next, ...figuresOf({ ...slip, ...next }, lines), ...(self ? { selfEdited: true } : {}) },
      });
      await this.log(
        tx,
        scope,
        run.id,
        actorId,
        `${slip.name}: ${said.join('; ')}.${self ? ' (their own payslip)' : ''}`,
      );
    });
    await this.announce(scope, runId, actorId);
  }

  async addLine(
    scope: InScope,
    actorId: string,
    runId: string,
    expectedVersion: number,
    payslipId: string,
    line: { kind: string; label: string; amount: number },
  ): Promise<void> {
    if (!isPayrollLineKind(line.kind)) throw payrollError('invalid_line_kind');
    const kind: PayrollLineKind = line.kind;
    const { label } = unwrap(preparePayrollLabel(line.label));
    const amount = checkPayrollAmount(line.amount);
    if (amount) throw payrollError(amount);
    const mine = await this.actorContact(scope, actorId);
    await this.prisma.$transaction(async (tx) => {
      const run = await this.openDraft(tx, scope, runId, expectedVersion);
      const slip = await tx.payrollPayslip.findFirst({ where: { ...scope, id: payslipId, runId: run.id } });
      if (!slip) throw payrollError('not_found');
      const lines = await tx.payrollLine.findMany({
        where: { ...scope, payslipId: slip.id },
        orderBy: [{ createdAt: 'asc' }],
        take: PAYROLL_LINES_MAX + 1,
      });
      if (lines.length >= PAYROLL_LINES_MAX) {
        throw payrollError('invalid_label', `One payslip has at most ${PAYROLL_LINES_MAX} lines.`);
      }
      await this.bump(tx, scope, run, expectedVersion);
      const created = await tx.payrollLine.create({
        data: { ...scope, runId: run.id, payslipId: slip.id, kind, label, amount: line.amount, recurring: false },
      });
      const self = mine !== null && mine === slip.crmContactId;
      await tx.payrollPayslip.updateMany({
        where: { ...scope, id: slip.id },
        data: { ...figuresOf(slip, [...lines, created]), ...(self ? { selfEdited: true } : {}) },
      });
      const verb = kind === 'addition' ? 'Added' : 'Deducted';
      await this.log(
        tx,
        scope,
        run.id,
        actorId,
        `${slip.name}: ${verb} ${pesoText(line.amount)} “${label}”.${self ? ' (their own payslip)' : ''}`,
      );
    });
    await this.announce(scope, runId, actorId);
  }

  async removeLine(
    scope: InScope,
    actorId: string,
    runId: string,
    expectedVersion: number,
    lineId: string,
  ): Promise<void> {
    const mine = await this.actorContact(scope, actorId);
    await this.prisma.$transaction(async (tx) => {
      const run = await this.openDraft(tx, scope, runId, expectedVersion);
      const line = await tx.payrollLine.findFirst({ where: { ...scope, id: lineId, runId: run.id } });
      if (!line) throw payrollError('not_found');
      const slip = await tx.payrollPayslip.findFirst({ where: { ...scope, id: line.payslipId, runId: run.id } });
      if (!slip) throw payrollError('not_found');
      await this.bump(tx, scope, run, expectedVersion);
      await tx.payrollLine.deleteMany({ where: { ...scope, id: line.id, runId: run.id } });
      const lines = await tx.payrollLine.findMany({
        where: { ...scope, payslipId: slip.id },
        orderBy: [{ createdAt: 'asc' }],
        take: PAYROLL_LINES_MAX,
      });
      const self = mine !== null && mine === slip.crmContactId;
      await tx.payrollPayslip.updateMany({
        where: { ...scope, id: slip.id },
        data: { ...figuresOf(slip, lines), ...(self ? { selfEdited: true } : {}) },
      });
      await this.log(
        tx,
        scope,
        run.id,
        actorId,
        `${slip.name}: removed ${pesoText(line.amount)} “${line.label}”.${self ? ' (their own payslip)' : ''}`,
      );
    });
    await this.announce(scope, runId, actorId);
  }

  /**
   * "Refresh rates": every payslip takes the employee's name, position,
   * basis, rate and dates as they are now, and the workspace's overtime rate.
   * Days, hours and lines stay. A hand-set base pay stays unless the basis
   * changed, when it no longer means anything.
   */
  async refreshRates(scope: InScope, actorId: string, runId: string, expectedVersion: number): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const run = await this.openDraft(tx, scope, runId, expectedVersion);
      const slips = await tx.payrollPayslip.findMany({
        where: { ...scope, runId: { in: [run.id] } },
        orderBy: [{ id: 'asc' }],
        take: PAYROLL_RUN_PEOPLE_MAX,
      });
      if (slips.length === 0) return;
      const [employees, settingsRow, allLines] = await Promise.all([
        tx.payrollEmployee.findMany({
          where: { ...scope, id: { in: slips.map((slip) => slip.employeeId) } },
          orderBy: [{ id: 'asc' }],
          take: slips.length,
        }),
        tx.payrollSettings.findUnique({ where: { workspaceId: scope.workspaceId } }),
        tx.payrollLine.findMany({
          where: { ...scope, runId: { in: [run.id] } },
          orderBy: [{ createdAt: 'asc' }],
          take: PAYROLL_RUN_PEOPLE_MAX * PAYROLL_LINES_MAX,
        }),
      ]);
      const settings = renderPayrollSettings(settingsRow);
      const byId = new Map(employees.map((row) => [row.id, row]));
      await this.bump(tx, scope, run, expectedVersion);
      const changed: string[] = [];
      for (const slip of slips) {
        const employee = byId.get(slip.employeeId);
        if (!employee) continue;
        const covered = this.coverageOf(run, employee) ?? {
          from: payrollDayFromDate(slip.coveredFrom),
          to: payrollDayFromDate(slip.coveredTo),
        };
        const next = {
          name: employee.name,
          position: employee.position,
          basis: employee.basis,
          rate: employee.rate,
          overtimeBp: settings.overtimeBp,
          coveredFrom: payrollDayToDate(covered.from),
          coveredTo: payrollDayToDate(covered.to),
          coveredDays: payrollDaysInclusive(covered.from, covered.to),
          baseOverride: employee.basis === slip.basis ? slip.baseOverride : null,
        };
        const figures = figuresOf(
          { ...slip, ...next },
          allLines.filter((line) => line.payslipId === slip.id),
        );
        if (
          figures.net === slip.net &&
          next.rate === slip.rate &&
          next.name === slip.name &&
          next.basis === slip.basis
        ) {
          continue;
        }
        await tx.payrollPayslip.updateMany({ where: { ...scope, id: slip.id }, data: { ...next, ...figures } });
        changed.push(slip.name);
      }
      await this.log(
        tx,
        scope,
        run.id,
        actorId,
        changed.length > 0 ? `Refreshed rates for ${changed.join(', ')}.` : 'Refreshed rates: nothing had changed.',
      );
    });
    await this.announce(scope, runId, actorId);
  }

  /** The day it is (to be) paid: on or after the first day of the period. */
  async setPayDay(
    scope: InScope,
    actorId: string,
    runId: string,
    expectedVersion: number,
    payDay: string,
  ): Promise<void> {
    if (!isPayrollDay(payDay)) throw payrollError('invalid_day');
    await this.prisma.$transaction(async (tx) => {
      const run = await this.openDraft(tx, scope, runId, expectedVersion);
      if (payDay < payrollDayFromDate(run.periodFrom)) {
        throw payrollError('invalid_dates', 'The pay day cannot be before the period starts.');
      }
      await this.bump(tx, scope, run, expectedVersion, { payDay: payrollDayToDate(payDay) });
      await this.log(tx, scope, run.id, actorId, `Set the pay day to ${payDay}.`);
    });
    await this.announce(scope, runId, actorId);
  }

  // ── freezing, reopening, voiding (payroll:finalize) ──────────────────────

  /**
   * Freezes the run. Each payslip records the member its CRM contact is
   * linked to NOW (#283, loophole 2): that person, and only that person,
   * will see it under "My payslips" (#289).
   *
   * ⚠ REFUSED WHEN THE CRM CANNOT SAY: recording "nobody" for want of an
   * answer would hide the payslip from its owner for good.
   */
  async finalize(scope: InScope, actorId: string, runId: string, expectedVersion: number, now: Date): Promise<void> {
    const before = await this.prisma.payrollRun.findFirst({ where: { ...scope, id: runId } });
    if (!before) throw payrollError('not_found');
    const contactIds = (
      await this.prisma.payrollPayslip.findMany({
        where: { ...scope, runId: { in: [before.id] } },
        orderBy: [{ id: 'asc' }],
        take: PAYROLL_RUN_PEOPLE_MAX,
      })
    ).map((slip) => slip.crmContactId);
    const members = await this.linkedMembers(scope, contactIds);

    await this.prisma.$transaction(async (tx) => {
      const run = await this.openRun(tx, scope, runId, expectedVersion);
      const slips = await tx.payrollPayslip.findMany({
        where: { ...scope, runId: { in: [run.id] } },
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        take: PAYROLL_RUN_PEOPLE_MAX,
      });
      const refused = checkRunFinalize(run.status, slips);
      if (refused === 'negative_net') {
        const below = slips.filter((slip) => slip.net < 0).map((slip) => `${slip.name} (${pesoText(slip.net)})`);
        throw payrollError(
          'negative_net',
          `Net pay would be below zero for ${below.join(', ')}. Lower a deduction — the rest can go on the next run.`,
        );
      }
      if (refused) throw payrollError(refused);
      // The backstop: nobody on two runs for one day, checked again now that it counts.
      const employees = await tx.payrollEmployee.findMany({
        where: { ...scope, id: { in: slips.map((slip) => slip.employeeId) } },
        orderBy: [{ id: 'asc' }],
        take: slips.length,
      });
      for (const slip of slips) {
        const employee = employees.find((row) => row.id === slip.employeeId);
        if (!employee) continue;
        await this.refuseOverlap(tx, scope, run.id, employee, {
          from: payrollDayFromDate(slip.coveredFrom),
          to: payrollDayFromDate(slip.coveredTo),
        });
      }
      await this.bump(tx, scope, run, expectedVersion, {
        status: 'finalized',
        finalizedAt: now,
        finalizedById: actorId,
      });
      for (const slip of slips) {
        await tx.payrollPayslip.updateMany({
          where: { ...scope, id: slip.id },
          data: { memberUserId: members.get(slip.crmContactId) ?? null },
        });
      }
      const total = slips.reduce((sum, slip) => sum + slip.net, 0);
      await this.log(
        tx,
        scope,
        run.id,
        actorId,
        `Finalized: ${counted(slips.length, 'payslip', 'payslips')}, ${pesoText(total)} net.`,
      );
    });
    await this.announce(scope, runId, actorId);
  }

  /** Back to a draft — finalized and NOT paid only. Marked, and logged. */
  async reopen(scope: InScope, actorId: string, runId: string, expectedVersion: number): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const run = await this.openRun(tx, scope, runId, expectedVersion);
      const refused = checkRunReopen(run.status);
      if (refused) throw payrollError(refused);
      await this.bump(tx, scope, run, expectedVersion, {
        status: 'draft',
        reopened: { increment: 1 },
        finalizedAt: null,
        finalizedById: null,
      });
      // Recorded again at the next finalize, from the links as they are then.
      await tx.payrollPayslip.updateMany({ where: { ...scope, runId: run.id }, data: { memberUserId: null } });
      await this.log(
        tx,
        scope,
        run.id,
        actorId,
        'Reopened for changes. Payslips printed before this may differ from the final ones.',
      );
    });
    await this.announce(scope, runId, actorId);
  }

  /** Voids the run: kept, with who, when and why, and left out of every total. */
  async void(
    scope: InScope,
    actorId: string,
    runId: string,
    expectedVersion: number,
    reasonText: string,
    now: Date,
  ): Promise<void> {
    const { reason } = unwrap(preparePayrollReason(reasonText));
    await this.undoBooks(scope, actorId, runId, expectedVersion, reason);
    await this.prisma.$transaction(async (tx) => {
      await this.voidInside(tx, scope, actorId, runId, expectedVersion, reason, now);
    });
    await this.announce(scope, runId, actorId);
  }

  /**
   * CORRECT: void the run and copy it — every payslip, figure and line — into
   * a new draft that says which run it corrects. The preparer fixes the one
   * wrong number and finalizes again. One transaction: never a voided run
   * with no copy, nor a copy beside a live original.
   */
  async correct(
    scope: InScope,
    actorId: string,
    runId: string,
    expectedVersion: number,
    reasonText: string,
    now: Date,
  ): Promise<string> {
    const { reason } = unwrap(preparePayrollReason(reasonText));
    await this.undoBooks(scope, actorId, runId, expectedVersion, reason);
    const copyId = await this.prisma.$transaction(async (tx) => {
      const run = await this.voidInside(tx, scope, actorId, runId, expectedVersion, reason, now);
      const copy = await tx.payrollRun.create({
        data: {
          ...scope,
          frequency: run.frequency,
          periodFrom: run.periodFrom,
          periodTo: run.periodTo,
          payDay: run.payDay,
          correctsRunId: run.id,
          createdById: actorId,
        },
      });
      const [slips, lines] = await Promise.all([
        tx.payrollPayslip.findMany({
          where: { ...scope, runId: { in: [run.id] } },
          orderBy: [{ name: 'asc' }, { id: 'asc' }],
          take: PAYROLL_RUN_PEOPLE_MAX,
        }),
        tx.payrollLine.findMany({
          where: { ...scope, runId: { in: [run.id] } },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          take: PAYROLL_RUN_PEOPLE_MAX * PAYROLL_LINES_MAX,
        }),
      ]);
      for (const slip of slips) {
        const created = await tx.payrollPayslip.create({
          data: {
            ...scope,
            runId: copy.id,
            employeeId: slip.employeeId,
            crmContactId: slip.crmContactId,
            ...figuresRow(slip),
          },
        });
        for (const line of lines.filter((one) => one.payslipId === slip.id)) {
          await tx.payrollLine.create({
            data: {
              ...scope,
              runId: copy.id,
              payslipId: created.id,
              kind: line.kind,
              label: line.label,
              amount: line.amount,
              recurring: line.recurring,
            },
          });
        }
      }
      await this.log(tx, scope, copy.id, actorId, `Copied from the voided run to correct it: ${reason}`);
      return copy.id;
    });
    await this.announce(scope, runId, actorId);
    await this.announce(scope, copyId, actorId);
    return copyId;
  }

  // ── paying (payroll:pay, #288) ──────────────────────────────────────────────

  /**
   * Marks a finalized run paid — from a place, on a day from the period's
   * start to today — and records its net total in the books as ONE `payroll`
   * entry keyed by the run's id.
   *
   * ⚠ PAYING NEVER WAITS ON THE BOOKS. The run is paid first; the books are
   * written after the commit, and what they said is kept on the run
   * (`booksState`). Refused there, or unreachable, the run reads "Not in the
   * books" with why, and "Post to books" tries again — the run's id makes a
   * retry record nothing twice.
   *
   * ⚠ A PAY DAY THE BOOKS ARE CLOSED ON IS REFUSED BEFORE ANYTHING IS
   * WRITTEN, naming the first open day: paid there, it could never reach them.
   */
  async pay(
    scope: InScope,
    actorId: string,
    runId: string,
    expectedVersion: number,
    input: { place: string; payDay: string },
    now: Date,
  ): Promise<void> {
    const { today } = await this.zones.today(scope, now);
    const firstOpen = await this.booksFirstOpenDay(scope);
    if (firstOpen !== null && input.payDay < firstOpen) {
      throw payrollError(
        'books_closed',
        `The books are closed through ${payrollDayText(shiftPayrollDay(firstOpen, -1), true)}, because profit was shared through then. Pay on ${payrollDayText(firstOpen, true)} or later.`,
        { firstOpenDay: firstOpen },
      );
    }
    await this.prisma.$transaction(async (tx) => {
      const run = await this.openRun(tx, scope, runId, expectedVersion);
      const slips = await tx.payrollPayslip.findMany({
        where: { ...scope, runId: { in: [run.id] } },
        orderBy: [{ id: 'asc' }],
        take: PAYROLL_RUN_PEOPLE_MAX,
      });
      const net = slips.reduce((sum, slip) => sum + slip.net, 0);
      const refused = checkRunPay(
        { status: run.status, periodFrom: payrollDayFromDate(run.periodFrom), net },
        input,
        today,
      );
      if (refused) throw payrollError(refused);
      await this.bump(tx, scope, run, expectedVersion, {
        status: 'paid',
        payDay: payrollDayToDate(input.payDay),
        paidAt: now,
        paidById: actorId,
        paidPlace: input.place,
        booksState: this.books ? 'not_posted' : 'not_connected',
        booksNote: this.books ? 'Being recorded…' : null,
      });
      await this.log(
        tx,
        scope,
        run.id,
        actorId,
        `Marked paid from ${PAYROLL_PLACE_LABELS[input.place as PayrollPlace].toLowerCase()} on ${payrollDayText(input.payDay, true)}: ${pesoText(net)} net.`,
      );
    });
    if (this.books) await this.post(scope, actorId, runId, now);
    await this.announce(scope, runId, actorId);
    await this.tellPaid(scope, runId);
  }

  /**
   * Tells each member recorded on a just-paid run that their payslip is
   * ready (#289). AFTER the commit and the books, and ⚠ never failing the
   * payment: the money moved whatever the inbox does.
   */
  private async tellPaid(scope: InScope, runId: string): Promise<void> {
    if (!this.notifier) return;
    try {
      const run = await this.prisma.payrollRun.findFirst({ where: { ...scope, id: runId } });
      if (run?.status !== 'paid') return;
      const slips = await this.prisma.payrollPayslip.findMany({
        where: { ...scope, runId: { in: [run.id] } },
        orderBy: [{ id: 'asc' }],
        take: PAYROLL_RUN_PEOPLE_MAX,
      });
      const recipientIds = [
        ...new Set(slips.map((slip) => slip.memberUserId).filter((id): id is string => id !== null)),
      ];
      if (recipientIds.length === 0) return;
      await this.notifier.payslipsPaid({
        ...scope,
        runId: run.id,
        recipientIds,
        periodFrom: payrollDayFromDate(run.periodFrom),
        periodTo: payrollDayFromDate(run.periodTo),
      });
    } catch (error) {
      this.logger.warn(`Could not tell people their payslips are ready (run ${runId}): ${String(error)}`);
    }
  }

  /** Records a paid run the books did not get — refused then, unreachable, or connected since. */
  async postToBooks(scope: InScope, actorId: string, runId: string, now: Date): Promise<void> {
    const run = await this.prisma.payrollRun.findFirst({ where: { ...scope, id: runId } });
    if (!run) throw payrollError('not_found');
    const refused = checkRunPost(run);
    if (refused) throw payrollError(refused);
    if (!this.books) throw payrollError('not_postable', 'There are no books here to post it to.');
    const outcome = await this.post(scope, actorId, runId, now);
    await this.announce(scope, runId, actorId);
    if (!outcome.ok) throw payrollError(outcome.closed ? 'books_closed' : 'books_refused', outcome.message);
  }

  /** The week-start day and the overtime rate. Draft payslips take a new overtime rate on "Refresh rates". */
  async saveSettings(
    scope: InScope,
    actorId: string,
    input: { weekStartsOn: number; overtimeBp: number; expectedVersion: number },
  ): Promise<PayrollSettingsView> {
    if (!isWeekday(input.weekStartsOn)) throw payrollError('invalid_settings');
    if (
      !Number.isSafeInteger(input.overtimeBp) ||
      input.overtimeBp < PAYROLL_OVERTIME_MIN_BP ||
      input.overtimeBp > PAYROLL_OVERTIME_MAX_BP
    ) {
      throw payrollError('invalid_settings');
    }
    const saved = await this.prisma.$transaction(async (tx) => {
      const current = renderPayrollSettings(
        await tx.payrollSettings.findUnique({ where: { workspaceId: scope.workspaceId } }),
      );
      if (current.version !== input.expectedVersion) {
        throw payrollError(
          'conflict',
          'Somebody else changed the payroll settings at the same moment. Look again, then save once more.',
        );
      }
      return tx.payrollSettings.upsert({
        where: { workspaceId: scope.workspaceId },
        create: { ...scope, weekStartsOn: input.weekStartsOn, overtimeBp: input.overtimeBp },
        update: { weekStartsOn: input.weekStartsOn, overtimeBp: input.overtimeBp, version: { increment: 1 } },
      });
    });
    await this.events.changed({ ...scope, runId: null, actorId });
    return renderPayrollSettings(saved);
  }

  // ── internals ─────────────────────────────────────────────────────────────

  /**
   * One attempt to put a paid run in the books, and what came of it kept on
   * the run. Never throws: the pay already happened.
   */
  private async post(scope: InScope, actorId: string, runId: string, now: Date): Promise<PayrollBooksOutcome> {
    const run = await this.prisma.payrollRun.findFirst({ where: { ...scope, id: runId } });
    if (!this.books || !run || run.status !== 'paid' || run.paidPlace === null) {
      return { ok: false, closed: false, message: 'This run is not paid.' };
    }
    const slips = await this.prisma.payrollPayslip.findMany({
      where: { ...scope, runId: { in: [run.id] } },
      orderBy: [{ id: 'asc' }],
      take: PAYROLL_RUN_PEOPLE_MAX,
    });
    const period = payrollPeriodText({
      from: payrollDayFromDate(run.periodFrom),
      to: payrollDayFromDate(run.periodTo),
    });
    let outcome: PayrollBooksOutcome;
    try {
      outcome = await this.books.record(
        scope,
        actorId,
        {
          // ⚠ The run's id: a retry, or two presses, record one entry.
          clientId: run.id,
          amount: slips.reduce((sum, slip) => sum + slip.net, 0),
          place: run.paidPlace,
          day: payrollDayFromDate(run.payDay),
          description: `Payroll ${period} · ${counted(slips.length, 'person', 'people')}`,
        },
        now,
      );
    } catch (error) {
      this.logger.warn(`A paid run could not reach the books: ${(error as Error).message}`);
      outcome = { ok: false, closed: false, message: 'The books could not be reached. Try “Post to books” again.' };
    }
    await this.prisma.payrollRun.updateMany({
      where: { ...scope, id: run.id, status: 'paid' },
      data: outcome.ok
        ? { booksState: 'posted', booksNote: null }
        : { booksState: 'not_posted', booksNote: outcome.message },
    });
    await this.prisma.payrollChange.create({
      data: {
        ...scope,
        runId: run.id,
        actorId,
        text: outcome.ok ? 'Recorded in the books.' : `Not recorded in the books: ${outcome.message}`,
      },
    });
    return outcome;
  }

  /**
   * Before a PAID run is voided or corrected, its books entry is voided —
   * first, so a refusal (the day is closed) leaves the run paid and in the
   * books, never voided here and still counted there.
   */
  private async undoBooks(
    scope: InScope,
    actorId: string,
    runId: string,
    expectedVersion: number,
    reason: string,
  ): Promise<void> {
    const run = await this.prisma.payrollRun.findFirst({ where: { ...scope, id: runId } });
    if (!run) throw payrollError('not_found');
    // A stale screen must not undo the books for a run it is not looking at.
    if (run.version !== expectedVersion) throw payrollError('conflict');
    if (run.status !== 'paid' || run.booksState === 'not_connected') return;
    if (!this.books) {
      throw payrollError('books_refused', 'The books cannot be reached to undo this run’s entry. Try again later.');
    }
    const outcome = await this.books.void(scope, actorId, run.id, `Pay run voided in Payroll: ${reason}`);
    if (outcome.ok) return;
    if (outcome.closed) {
      throw payrollError(
        'books_closed',
        'Profit was already shared through this run’s pay day, so its books entry cannot be undone. Put the fix on the next run as a line instead.',
      );
    }
    throw payrollError('books_refused', outcome.message);
  }

  /** The books' first open day, or null when there are none or they cannot say (the record refuses then). */
  private async booksFirstOpenDay(scope: InScope): Promise<string | null> {
    if (!this.books) return null;
    try {
      return await this.books.firstOpenDay(scope);
    } catch (error) {
      this.logger.warn(`The books' first open day could not be read: ${(error as Error).message}`);
      return null;
    }
  }

  private async voidInside(
    tx: PayrollTransaction,
    scope: InScope,
    actorId: string,
    runId: string,
    expectedVersion: number,
    reason: string,
    now: Date,
  ): Promise<PayrollRunRow> {
    const run = await this.openRun(tx, scope, runId, expectedVersion);
    const refused = checkRunVoid(run.status);
    if (refused) throw payrollError(refused);
    await this.bump(tx, scope, run, expectedVersion, {
      status: 'voided',
      voidedAt: now,
      voidedById: actorId,
      voidReason: reason,
    });
    await this.log(tx, scope, run.id, actorId, `Voided: ${reason}`);
    return run;
  }

  /** The run, at the version the screen read. */
  private async openRun(
    tx: PayrollTransaction,
    scope: InScope,
    runId: string,
    expectedVersion: number,
  ): Promise<PayrollRunRow> {
    const run = await tx.payrollRun.findFirst({ where: { ...scope, id: runId } });
    if (!run) throw payrollError('not_found');
    if (run.version !== expectedVersion) throw payrollError('conflict');
    return run;
  }

  /** The run, at the version the screen read, and still a draft. */
  private async openDraft(
    tx: PayrollTransaction,
    scope: InScope,
    runId: string,
    expectedVersion: number,
  ): Promise<PayrollRunRow> {
    const run = await this.openRun(tx, scope, runId, expectedVersion);
    const refused = checkRunEditable(run.status);
    if (refused) throw payrollError(refused);
    return run;
  }

  /** Moves the run's version (compare-and-set), with whatever else changes on the run itself. */
  private async bump(
    tx: PayrollTransaction,
    scope: InScope,
    run: PayrollRunRow,
    expectedVersion: number,
    data: PayrollRunVersionedData = {},
  ): Promise<void> {
    const moved = await tx.payrollRun.updateMany({
      where: { ...scope, id: run.id, version: expectedVersion },
      data: { ...data, version: { increment: 1 } },
    });
    if (moved.count === 0) throw payrollError('conflict');
  }

  private coverageOf(run: PayrollRunRow, employee: PayrollEmployeeRow): { from: string; to: string } | null {
    return payrollCoverage(
      { from: payrollDayFromDate(run.periodFrom), to: payrollDayFromDate(run.periodTo) },
      {
        startDay: payrollDayFromDate(employee.startDay),
        endDay: employee.endDay ? payrollDayFromDate(employee.endDay) : null,
        frequencySince: employee.frequencySince ? payrollDayFromDate(employee.frequencySince) : null,
      },
    );
  }

  /** Refuses when the employee is on another counted run for a day of `covered`, naming it. */
  private async refuseOverlap(
    tx: PayrollTransaction,
    scope: InScope,
    runId: string,
    employee: PayrollEmployeeRow,
    covered: { from: string; to: string },
  ): Promise<void> {
    const others = await countedPayslips(tx, scope, [employee.id], payrollDayToDate(covered.from));
    const clash = others.find(
      ({ payslip, run }) =>
        run.id !== runId &&
        daysOverlap(covered, {
          from: payrollDayFromDate(payslip.coveredFrom),
          to: payrollDayFromDate(payslip.coveredTo),
        }),
    );
    if (!clash) return;
    throw payrollError(
      'overlapping_run',
      `${employee.name} is already on the run for ${payrollPeriodText({
        from: payrollDayFromDate(clash.run.periodFrom),
        to: payrollDayFromDate(clash.run.periodTo),
      })} for some of these days. Void that run first, or leave them off this one.`,
    );
  }

  private async createPayslip(
    tx: PayrollTransaction,
    scope: InScope,
    run: PayrollRunRow,
    employee: PayrollEmployeeRow,
    settings: PayrollSettingsView,
    recurring: readonly PayrollRecurringLineRow[],
  ): Promise<PayrollPayslipRow> {
    const covered = this.coverageOf(run, employee);
    if (!covered) throw payrollError('not_employed_in_period');
    const base = {
      name: employee.name,
      position: employee.position,
      basis: employee.basis,
      rate: employee.rate,
      coveredFrom: payrollDayToDate(covered.from),
      coveredTo: payrollDayToDate(covered.to),
      periodDays: payrollDaysInclusive(payrollDayFromDate(run.periodFrom), payrollDayFromDate(run.periodTo)),
      coveredDays: payrollDaysInclusive(covered.from, covered.to),
      dayHundredths: 0,
      hourMinutes: 0,
      overtimeMinutes: 0,
      overtimeBp: settings.overtimeBp,
      baseOverride: null,
    };
    const lines = recurring.map((line) => ({ kind: line.kind, amount: line.amount }));
    const slip = await tx.payrollPayslip.create({
      data: {
        ...scope,
        runId: run.id,
        employeeId: employee.id,
        crmContactId: employee.crmContactId,
        ...base,
        ...figuresOf(base, lines),
      },
    });
    for (const line of recurring) {
      await tx.payrollLine.create({
        data: {
          ...scope,
          runId: run.id,
          payslipId: slip.id,
          kind: line.kind,
          label: line.label,
          amount: line.amount,
          recurring: true,
        },
      });
    }
    return slip;
  }

  private async recurringOf(
    tx: PayrollTransaction,
    scope: InScope,
    employeeIds: readonly string[],
  ): Promise<Map<string, PayrollRecurringLineRow[]>> {
    const answer = new Map<string, PayrollRecurringLineRow[]>();
    if (employeeIds.length === 0) return answer;
    const rows = await tx.payrollRecurringLine.findMany({
      where: { ...scope, employeeId: { in: [...employeeIds] } },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: 5000,
    });
    for (const row of rows) answer.set(row.employeeId, [...(answer.get(row.employeeId) ?? []), row]);
    return answer;
  }

  private async log(
    tx: PayrollTransaction,
    scope: InScope,
    runId: string,
    actorId: string,
    text: string,
  ): Promise<void> {
    await tx.payrollChange.create({ data: { ...scope, runId, actorId, text } });
  }

  /** The CRM contact the person acting IS, for the self-edit flag. Null: no link, or it cannot be told. */
  private async actorContact(scope: InScope, actorId: string): Promise<string | null> {
    if (!this.people) return null;
    try {
      return (await this.people.contactForMember(scope.organizationId, actorId))?.contactId ?? null;
    } catch (error) {
      this.logger.warn(`Who is changing a payslip could not be told: ${(error as Error).message}`);
      return null;
    }
  }

  /** The member linked to each contact NOW. ⚠ Refuses when that cannot be asked — see `finalize`. */
  private async linkedMembers(scope: InScope, contactIds: readonly string[]): Promise<ReadonlyMap<string, string>> {
    if (!this.people) throw payrollError('crm_unavailable');
    if (contactIds.length === 0) return new Map();
    try {
      return await this.people.linkedMembers(scope.organizationId, contactIds);
    } catch (error) {
      this.logger.warn(`Linked members could not be read to finalize a run: ${(error as Error).message}`);
      throw payrollError('crm_unavailable');
    }
  }

  private async announce(scope: InScope, runId: string, actorId: string): Promise<void> {
    await this.events.changed({ ...scope, runId, actorId });
  }
}

/** The stored figures of a payslip with these lines. */
function figuresOf(
  slip: Parameters<typeof payrollPayslipFigures>[0],
  lines: ReadonlyArray<Pick<PayrollLineRow, 'kind' | 'amount'>>,
): Pick<PayrollPayslipFiguresRow, 'base' | 'overtime' | 'gross' | 'additions' | 'deductions' | 'net'> {
  const figures = payrollPayslipFigures(slip, lines);
  return {
    base: figures.base,
    overtime: figures.overtime,
    gross: figures.gross,
    additions: figures.additions,
    deductions: figures.deductions,
    net: figures.net,
  };
}

/** A payslip's own figures, to copy it as it is. */
function figuresRow(slip: PayrollPayslipRow): PayrollPayslipFiguresRow {
  return {
    name: slip.name,
    position: slip.position,
    basis: slip.basis,
    rate: slip.rate,
    coveredFrom: slip.coveredFrom,
    coveredTo: slip.coveredTo,
    periodDays: slip.periodDays,
    coveredDays: slip.coveredDays,
    dayHundredths: slip.dayHundredths,
    hourMinutes: slip.hourMinutes,
    overtimeMinutes: slip.overtimeMinutes,
    overtimeBp: slip.overtimeBp,
    baseOverride: slip.baseOverride,
    base: slip.base,
    overtime: slip.overtime,
    gross: slip.gross,
    additions: slip.additions,
    deductions: slip.deductions,
    net: slip.net,
  };
}

/** "days 5 → 5.5", "base pay set to ₱6,000.00" — what changed, for the history. */
function describeChange(
  slip: PayrollPayslipRow,
  next: { dayHundredths: number; hourMinutes: number; overtimeMinutes: number; baseOverride: number | null },
): string[] {
  const said: string[] = [];
  if (next.dayHundredths !== slip.dayHundredths) {
    said.push(`days ${payrollDaysText(slip.dayHundredths)} → ${payrollDaysText(next.dayHundredths)}`);
  }
  if (next.hourMinutes !== slip.hourMinutes) {
    said.push(`hours ${payrollHoursText(slip.hourMinutes)} → ${payrollHoursText(next.hourMinutes)}`);
  }
  if (next.overtimeMinutes !== slip.overtimeMinutes) {
    said.push(`overtime ${payrollHoursText(slip.overtimeMinutes)} → ${payrollHoursText(next.overtimeMinutes)} h`);
  }
  if (next.baseOverride !== slip.baseOverride) {
    said.push(
      next.baseOverride === null ? 'base pay worked out again' : `base pay set to ${pesoText(next.baseOverride)}`,
    );
  }
  return said;
}

function counted(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}
