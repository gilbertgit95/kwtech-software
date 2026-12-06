import type { LimitChecker } from '@kwtech/module-kit';
import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { payrollDayFromDate, payrollDayToDate } from '../domain/days.js';
import { checkSummaryRange, PAYROLL_SUMMARY_RUNS_MAX, payrollSummaryOf } from '../domain/summary.js';
import { PAYROLL_LIMIT, PAYROLL_LIMIT_REGISTRY } from '../feature-keys.js';
import type { PayrollOverviewView, PayrollRunView, PayrollSummaryView } from '../types.js';
import { payrollError } from './payroll.errors.js';
import { lastPaidDays } from './payroll.queries.js';
import type { InScope, PayrollWriteClient } from './payroll.repository.js';
import {
  PAYROLL_BOOKS_LEDGER,
  PAYROLL_LIMIT_CHECKER,
  PAYROLL_MEMBER_DIRECTORY,
  PAYROLL_PRISMA_WRITE,
} from './payroll.tokens.js';
import {
  payslipRateChanged,
  renderPayrollChange,
  renderPayrollEmployee,
  renderPayrollPayslip,
  renderPayrollRunSummary,
  renderPayrollSettings,
} from './payroll.views.js';
import { PayrollContactService } from './payroll-contact.service.js';
import { PayrollTimeZoneService } from './payroll-time-zone.service.js';
import type { PayrollBooksLedger, PayrollMemberDirectory } from './ports.js';

/** How many employees and runs the overview reads. A small business's payroll fits many times over. */
const EMPLOYEES_MAX = 500;
const RUNS_MAX = 60;
const CHANGES_MAX = 200;
/** The most payslips one summary reads (400 runs of 50 people). Past it: `truncated`. */
const SUMMARY_PAYSLIPS_MAX = 20_000;

/**
 * Reading payroll: the app's one overview, and one run whole.
 *
 * ⚠ GUARDED BY `payroll:view`, and every row is found BY ID AND SCOPE.
 */
@Injectable()
export class PayrollService {
  private readonly logger = new Logger('Payroll');

  constructor(
    @Inject(PAYROLL_PRISMA_WRITE) private readonly prisma: PayrollWriteClient,
    private readonly contacts: PayrollContactService,
    private readonly zones: PayrollTimeZoneService,
    @Optional() @Inject(PAYROLL_MEMBER_DIRECTORY) private readonly members?: PayrollMemberDirectory,
    @Optional() @Inject(PAYROLL_LIMIT_CHECKER) private readonly limits?: LimitChecker,
    @Optional() @Inject(PAYROLL_BOOKS_LEDGER) private readonly books?: PayrollBooksLedger,
  ) {}

  async overview(scope: InScope, actorId: string, now: Date): Promise<PayrollOverviewView> {
    const [{ today, timeZone }, settingsRow, employees, runs] = await Promise.all([
      this.zones.today(scope, now),
      this.prisma.payrollSettings.findUnique({ where: { workspaceId: scope.workspaceId } }),
      this.prisma.payrollEmployee.findMany({
        where: scope,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        take: EMPLOYEES_MAX,
      }),
      this.prisma.payrollRun.findMany({
        where: scope,
        orderBy: [{ periodFrom: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
        take: RUNS_MAX,
      }),
    ]);
    const employeeIds = employees.map((row) => row.id);
    const runIds = runs.map((run) => run.id);
    const [recurring, paid, payslips, lookup] = await Promise.all([
      employeeIds.length === 0
        ? []
        : this.prisma.payrollRecurringLine.findMany({
            where: { ...scope, employeeId: { in: employeeIds } },
            orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
            take: 5000,
          }),
      lastPaidDays(this.prisma, scope, employeeIds),
      runIds.length === 0
        ? []
        : this.prisma.payrollPayslip.findMany({
            where: { ...scope, runId: { in: runIds } },
            orderBy: [{ id: 'asc' }],
            take: 20_000,
          }),
      this.contacts.lookup(
        scope,
        employees.map((row) => row.crmContactId),
      ),
    ]);
    const active = employees.filter((row) => row.endDay === null || row.endDay >= payrollDayToDate(today)).length;
    return {
      today,
      timeZone,
      settings: renderPayrollSettings(settingsRow),
      employees: employees.map((row) =>
        renderPayrollEmployee(row, {
          lookup,
          recurring: recurring.filter((line) => line.employeeId === row.id),
          lastPaidDay: paid.get(row.id) ?? null,
        }),
      ),
      runs: runs.map((run) =>
        renderPayrollRunSummary(
          run,
          payslips.filter((slip) => slip.runId === run.id),
        ),
      ),
      crmUnavailable: employees.length > 0 && !lookup.available,
      employeeLimit: await this.employeeLimit(scope, actorId, active),
    };
  }

  async run(scope: InScope, runId: string): Promise<PayrollRunView> {
    const run = await this.prisma.payrollRun.findFirst({ where: { ...scope, id: runId } });
    if (!run) throw payrollError('not_found');
    const [payslips, lines, changes, settings, correctedBy] = await Promise.all([
      this.prisma.payrollPayslip.findMany({
        where: { ...scope, runId: { in: [run.id] } },
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        take: 2000,
      }),
      this.prisma.payrollLine.findMany({
        where: { ...scope, runId: { in: [run.id] } },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        take: 20_000,
      }),
      this.prisma.payrollChange.findMany({
        where: { ...scope, runId: run.id },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: CHANGES_MAX,
      }),
      this.prisma.payrollSettings.findUnique({ where: { workspaceId: scope.workspaceId } }),
      run.status === 'voided' ? this.prisma.payrollRun.findFirst({ where: { ...scope, correctsRunId: run.id } }) : null,
    ]);
    // Only a draft can be refreshed, so only a draft is compared with today's pay settings.
    const employees =
      run.status === 'draft' && payslips.length > 0
        ? await this.prisma.payrollEmployee.findMany({
            where: { ...scope, id: { in: payslips.map((slip) => slip.employeeId) } },
            orderBy: [{ id: 'asc' }],
            take: payslips.length,
          })
        : [];
    const employeeById = new Map(employees.map((row) => [row.id, row]));
    const overtimeBp = renderPayrollSettings(settings).overtimeBp;
    const [names, booksFirstOpenDay] = await Promise.all([
      this.names(changes.map((change) => change.actorId)),
      // Asked only where a pay day is still to be chosen or posted: finalized, or paid and not in the books.
      run.status === 'finalized' || (run.status === 'paid' && run.booksState !== 'posted')
        ? this.firstOpenDay(scope)
        : null,
    ]);
    return {
      ...renderPayrollRunSummary(run, payslips),
      version: run.version,
      voidReason: run.voidReason,
      correctedByRunId: correctedBy?.id ?? null,
      payslips: payslips.map((slip) =>
        renderPayrollPayslip(slip, {
          lines: lines.filter((line) => line.payslipId === slip.id),
          periodFrom: run.periodFrom,
          periodTo: run.periodTo,
          rateChanged:
            run.status === 'draft' && payslipRateChanged(slip, employeeById.get(slip.employeeId), overtimeBp),
        }),
      ),
      changes: changes.map((change) => renderPayrollChange(change, names)),
      booksConnected: this.books !== undefined,
      booksFirstOpenDay,
    };
  }

  /**
   * What payroll came to over [from, to], counted by pay day (#287). Reads one
   * run more than it keeps, so it KNOWS when there were more, and says so
   * (`truncated`) rather than showing short totals as whole ones.
   */
  async summary(scope: InScope, from: string, to: string): Promise<PayrollSummaryView> {
    const refusal = checkSummaryRange(from, to);
    if (refusal) throw payrollError(refusal, 'Choose a range of up to two years, with the end on or after the start.');
    const range = { gte: payrollDayToDate(from), lte: payrollDayToDate(to) };
    const runs = await this.prisma.payrollRun.findMany({
      where: {
        ...scope,
        OR: [
          { status: 'paid', payDay: range },
          { status: 'finalized', periodTo: range },
        ],
      },
      orderBy: [{ periodFrom: 'asc' }, { id: 'asc' }],
      take: PAYROLL_SUMMARY_RUNS_MAX + 1,
    });
    const kept = runs.slice(0, PAYROLL_SUMMARY_RUNS_MAX);
    const payslips =
      kept.length === 0
        ? []
        : await this.prisma.payrollPayslip.findMany({
            where: { ...scope, runId: { in: kept.map((run) => run.id) } },
            orderBy: [{ id: 'asc' }],
            take: SUMMARY_PAYSLIPS_MAX + 1,
          });
    return payrollSummaryOf(
      kept.map((run) => ({
        id: run.id,
        frequency: run.frequency,
        periodFrom: payrollDayFromDate(run.periodFrom),
        periodTo: payrollDayFromDate(run.periodTo),
        payDay: payrollDayFromDate(run.payDay),
        status: run.status,
        payslips: payslips.filter((slip) => slip.runId === run.id),
      })),
      { from, to, truncated: runs.length > PAYROLL_SUMMARY_RUNS_MAX || payslips.length > SUMMARY_PAYSLIPS_MAX },
    );
  }

  /** The books' first open day, as a hint. Never throws: the pay itself asks again and refuses there. */
  private async firstOpenDay(scope: InScope): Promise<string | null> {
    if (!this.books) return null;
    try {
      return await this.books.firstOpenDay(scope);
    } catch (error) {
      this.logger.warn(`The books' first open day could not be read: ${(error as Error).message}`);
      return null;
    }
  }

  /** Names for the history. Never throws: a directory that fails names nobody. */
  private async names(userIds: readonly string[]): Promise<ReadonlyMap<string, string>> {
    const unique = [...new Set(userIds)];
    if (!this.members || unique.length === 0) return new Map();
    try {
      return new Map((await this.members.describe(unique)).map((member) => [member.userId, member.displayName]));
    } catch (error) {
      this.logger.warn(`Names for a run's history could not be read: ${(error as Error).message}`);
      return new Map();
    }
  }

  /** The plan's cap, for the screen to say "8 of 10". Null: no cap. */
  private async employeeLimit(scope: InScope, actorId: string, current: number): Promise<number | null> {
    if (!this.limits)
      return PAYROLL_LIMIT_REGISTRY.find((spec) => spec.key === PAYROLL_LIMIT.employees)?.defaultValue ?? null;
    try {
      const decision = await this.limits.check({ actorId, key: PAYROLL_LIMIT.employees, current, ...scope });
      return decision.limit;
    } catch {
      // Only a hint on the screen: the write checks again, and refuses there if it must.
      return null;
    }
  }
}
