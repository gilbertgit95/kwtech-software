import type { LimitChecker, LimitDecision } from '@kwtech/module-kit';
import { limitReachedText } from '@kwtech/module-kit';
import { Inject, Injectable, Optional } from '@nestjs/common';
import { payrollDayToDate } from '../domain/days.js';
import {
  checkPayrollEnd,
  type PayrollEmployeeDraft,
  planFrequencySince,
  preparePayrollEmployee,
} from '../domain/employees.js';
import { checkPayrollAmount, isPayrollLineKind, preparePayrollLabel } from '../domain/pay.js';
import { PAYROLL_LIMIT, PAYROLL_LIMIT_REGISTRY } from '../feature-keys.js';
import type { PayrollLineKind } from '../types.js';
import { isUniqueViolation, payrollError, unwrap } from './payroll.errors.js';
import { PayrollEventPublisher } from './payroll.events.js';
import { lastPaidDays } from './payroll.queries.js';
import type { InScope, PayrollTransaction, PayrollWriteClient } from './payroll.repository.js';
import { PAYROLL_LIMIT_CHECKER, PAYROLL_PRISMA_WRITE } from './payroll.tokens.js';
import { renderPayrollSettings } from './payroll.views.js';
import { PayrollContactService } from './payroll-contact.service.js';
import { PayrollTimeZoneService } from './payroll-time-zone.service.js';

/** A new employee: the CRM contact, and how they are paid. */
export interface PayrollNewEmployeeInput extends PayrollEmployeeDraft {
  crmContactId: string;
}

/** How many recurring lines one employee may have: a payslip is read by a person. */
export const PAYROLL_RECURRING_LINES_MAX = 20;

/**
 * Adding and changing employees, and their recurring lines (`payroll:prepare`).
 *
 * ⚠ THE CRM IS ASKED BEFORE THE TRANSACTION, never inside it: a slow CRM never
 * holds payroll's rows.
 */
@Injectable()
export class PayrollEmployeeService {
  constructor(
    @Inject(PAYROLL_PRISMA_WRITE) private readonly prisma: PayrollWriteClient,
    private readonly contacts: PayrollContactService,
    private readonly zones: PayrollTimeZoneService,
    private readonly events: PayrollEventPublisher,
    /** Unbound: the declared default cap — see `PAYROLL_LIMIT_CHECKER`. */
    @Optional() @Inject(PAYROLL_LIMIT_CHECKER) private readonly limits?: LimitChecker,
  ) {}

  async add(scope: InScope, actorId: string, input: PayrollNewEmployeeInput, now: Date): Promise<string> {
    const { fields } = unwrap(preparePayrollEmployee(input));
    if (!input.crmContactId) throw payrollError('contact_archived');
    // ⚠ An archived or merged-away contact cannot become a new employee (#286, decided): pick the live one.
    const link = await this.contacts.link(scope, input.crmContactId);
    const { today } = await this.zones.today(scope, now);
    let id: string;
    try {
      id = await this.prisma.$transaction(async (tx) => {
        const existing = await tx.payrollEmployee.findFirst({
          where: { workspaceId: scope.workspaceId, crmContactId: link.contactId },
        });
        if (existing) throw payrollError('already_employee');
        await this.checkCap(tx, scope, actorId, today);
        const row = await tx.payrollEmployee.create({
          data: {
            ...scope,
            crmContactId: link.contactId,
            name: link.name,
            position: fields.position,
            basis: fields.basis,
            frequency: fields.frequency,
            rate: fields.rate,
            startDay: payrollDayToDate(fields.startDay),
            endDay: fields.endDay ? payrollDayToDate(fields.endDay) : null,
            frequencySince: null,
            createdById: actorId,
          },
        });
        return row.id;
      });
    } catch (error) {
      // Two people adding the same person at once: the `@@unique` decides, and the second hears why.
      if (isUniqueViolation(error)) throw payrollError('already_employee');
      throw error;
    }
    await this.events.changed({ ...scope, runId: null, actorId });
    return id;
  }

  /**
   * Changing how somebody is paid. Draft runs keep their figures until
   * "Refresh rates" (so a change never moves a number a preparer already
   * checked without them seeing it); finalized runs never change.
   */
  async save(
    scope: InScope,
    actorId: string,
    employeeId: string,
    expectedVersion: number,
    draft: PayrollEmployeeDraft,
    now: Date,
  ): Promise<void> {
    const { fields } = unwrap(preparePayrollEmployee(draft));
    const [{ today }, current] = await Promise.all([
      this.zones.today(scope, now),
      this.prisma.payrollEmployee.findFirst({ where: { ...scope, id: employeeId } }),
    ]);
    if (!current) throw payrollError('not_found');
    // Today's name, when the CRM can say; the saved one otherwise.
    const lookup = await this.contacts.lookup(scope, [current.crmContactId]);
    const name =
      lookup.get({ contactId: current.crmContactId, companyId: null, detailId: null })?.contactName ?? current.name;

    await this.prisma.$transaction(async (tx) => {
      const [settings, paid] = await Promise.all([
        tx.payrollSettings.findUnique({ where: { workspaceId: scope.workspaceId } }),
        lastPaidDays(tx, scope, [employeeId]),
      ]);
      const lastPaidDay = paid.get(employeeId) ?? null;
      const ended = checkPayrollEnd(fields.endDay, lastPaidDay);
      if (ended) throw payrollError(ended);
      const since = planFrequencySince({
        from: current.frequency,
        to: fields.frequency,
        today,
        weekStartsOn: renderPayrollSettings(settings).weekStartsOn,
        lastPaidDay,
        current: current.frequencySince ? current.frequencySince.toISOString().slice(0, 10) : null,
      });
      const saved = await tx.payrollEmployee.updateMany({
        where: { ...scope, id: employeeId, version: expectedVersion },
        data: {
          name,
          position: fields.position,
          basis: fields.basis,
          frequency: fields.frequency,
          rate: fields.rate,
          startDay: payrollDayToDate(fields.startDay),
          endDay: fields.endDay ? payrollDayToDate(fields.endDay) : null,
          frequencySince: since ? payrollDayToDate(since) : null,
          version: { increment: 1 },
        },
      });
      if (saved.count === 0) {
        throw payrollError(
          'conflict',
          'Somebody else changed this employee at the same moment. Look again, then save once more.',
        );
      }
    });
    await this.events.changed({ ...scope, runId: null, actorId });
  }

  async addRecurringLine(
    scope: InScope,
    actorId: string,
    employeeId: string,
    line: { kind: string; label: string; amount: number },
  ): Promise<void> {
    if (!isPayrollLineKind(line.kind)) throw payrollError('invalid_line_kind');
    const { label } = unwrap(preparePayrollLabel(line.label));
    const amount = checkPayrollAmount(line.amount);
    if (amount) throw payrollError(amount);
    const kind: PayrollLineKind = line.kind;
    await this.prisma.$transaction(async (tx) => {
      const employee = await tx.payrollEmployee.findFirst({ where: { ...scope, id: employeeId } });
      if (!employee) throw payrollError('not_found');
      const existing = await tx.payrollRecurringLine.findMany({
        where: { ...scope, employeeId: { in: [employeeId] } },
        orderBy: [{ id: 'asc' }],
        take: PAYROLL_RECURRING_LINES_MAX + 1,
      });
      if (existing.length >= PAYROLL_RECURRING_LINES_MAX) {
        throw payrollError('invalid_label', `One person has at most ${PAYROLL_RECURRING_LINES_MAX} lines that repeat.`);
      }
      await tx.payrollRecurringLine.create({ data: { ...scope, employeeId, kind, label, amount: line.amount } });
    });
    await this.events.changed({ ...scope, runId: null, actorId });
  }

  /** Stops a line repeating. Payslips that already carry it keep it. */
  async removeRecurringLine(scope: InScope, actorId: string, lineId: string): Promise<void> {
    const removed = await this.prisma.payrollRecurringLine.deleteMany({ where: { ...scope, id: lineId } });
    if (removed.count === 0) throw payrollError('not_found');
    await this.events.changed({ ...scope, runId: null, actorId });
  }

  /** The plan's cap, counted over people still employed today. */
  private async checkCap(tx: PayrollTransaction, scope: InScope, actorId: string, today: string): Promise<void> {
    const current = await tx.payrollEmployee.count({
      where: { ...scope, OR: [{ endDay: null }, { endDay: { gte: payrollDayToDate(today) } }] },
    });
    let decision: LimitDecision;
    if (this.limits) {
      decision = await this.limits.check({ actorId, key: PAYROLL_LIMIT.employees, current, ...scope });
    } else {
      const cap = PAYROLL_LIMIT_REGISTRY.find((spec) => spec.key === PAYROLL_LIMIT.employees)?.defaultValue ?? 0;
      decision = { allowed: current < cap, limit: cap, current, remaining: Math.max(cap - current, 0) };
    }
    if (decision.allowed) return;
    throw payrollError(
      'limit_reached',
      `${limitReachedText(decision, { one: 'employee', many: 'employees' })} People who were ended do not count.`,
      { limit: decision.limit },
    );
  }
}
