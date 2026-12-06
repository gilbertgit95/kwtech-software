import { type ContactEntry, declareScope, REQUIRED_SCOPE_METADATA, withCatchUp } from '@kwtech/module-kit';
import { Inject, Optional, SetMetadata } from '@nestjs/common';
import { Args, Context, Int, Mutation, Query, Resolver, Subscription } from '@nestjs/graphql';
import { payrollError } from '../payroll.errors.js';
import type { PayrollModuleOptions } from '../payroll.options.js';
import {
  isPayrollEventFor,
  NULL_PAYROLL_PUBSUB,
  PAYROLL_EVENT,
  type PayrollEvent,
  type PayrollPubSub,
} from '../payroll.pubsub.js';
import { PayrollService } from '../payroll.service.js';
import { PAYROLL_OPTIONS, PAYROLL_PUBSUB } from '../payroll.tokens.js';
import { PayrollContactService } from '../payroll-contact.service.js';
import { PayrollEmployeeService } from '../payroll-employee.service.js';
import { PayrollRunService } from '../payroll-run.service.js';
import {
  AddPayrollContactInputType,
  PayrollContactDuplicateType,
  PayrollContactEntryType,
  PayrollContactGroupType,
  PayrollEmployeeInputType,
  PayrollEventType,
  PayrollLineInputType,
  PayrollOverviewType,
  PayrollRunType,
  PayrollSettingsType,
  PayrollSummaryType,
  UpdatePayrollPayslipArgs,
} from './payroll.types.js';

/**
 * Payroll's whole API.
 *
 * ## ⚠ THE SCOPE IS DECLARED ON THE CLASS, and nothing here works without it
 *
 * Every `payroll:*` key but `payroll:view_own` is WORKSPACE level (that one is
 * `PayrollMineResolver`'s, at organization level). Without the declaration the guard
 * resolves app level, where no workspace key participates, and every key
 * grants nothing — silently (§12.13). Every operation takes `organizationId`
 * and `workspaceId`.
 *
 * ## Where the guard is
 *
 * Each operation's BINDING in `PAYROLL_FEATURE_REGISTRY`. The services then
 * find every row by id AND scope.
 */
@SetMetadata(REQUIRED_SCOPE_METADATA, declareScope('workspace'))
@Resolver()
export class PayrollResolver {
  constructor(
    private readonly payroll: PayrollService,
    private readonly employees: PayrollEmployeeService,
    private readonly runs: PayrollRunService,
    private readonly contacts: PayrollContactService,
    @Inject(PAYROLL_OPTIONS) private readonly options: PayrollModuleOptions,
    /** Absent means not live: `payrollEvents` sends `sync` and ends. */
    @Optional() @Inject(PAYROLL_PUBSUB) private readonly pubsub?: PayrollPubSub,
  ) {}

  // ── reading (payroll:view) ────────────────────────────────────────────────

  @Query(() => PayrollOverviewType, { name: 'payrollOverview' })
  async payrollOverview(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
  ): Promise<PayrollOverviewType> {
    return this.payroll.overview({ organizationId, workspaceId }, this.actor(gql.req), new Date());
  }

  @Query(() => PayrollRunType, { name: 'payrollRun' })
  async payrollRun(
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('runId') runId: string,
  ): Promise<PayrollRunType> {
    return this.payroll.run({ organizationId, workspaceId }, runId);
  }

  /** What payroll came to over a range, counted by pay day (#287). */
  @Query(() => PayrollSummaryType, { name: 'payrollSummary' })
  async payrollSummary(
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('from') from: string,
    @Args('to') to: string,
  ): Promise<PayrollSummaryType> {
    return this.payroll.summary({ organizationId, workspaceId }, from, to);
  }

  /** Ids only, never pay: the screen reads again through the guarded queries. */
  @Subscription(() => PayrollEventType, {
    name: 'payrollEvents',
    // ⚠ REQUIRED, or clients get `data: null` forever.
    resolve: (payload: PayrollEventType) => payload,
  })
  events(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
  ): AsyncIterableIterator<PayrollEventType> {
    this.actor(gql.req);
    return withCatchUp<PayrollEvent, PayrollEventType>({
      live: (this.pubsub ?? NULL_PAYROLL_PUBSUB).asyncIterableIterator<PayrollEvent>(PAYROLL_EVENT.changed),
      catchUp: async () => [{ kind: 'sync', runId: null, actorId: null }],
      transform: (event) =>
        isPayrollEventFor(event, { organizationId, workspaceId })
          ? { kind: 'changed', runId: event.runId, actorId: event.actorId }
          : null,
      keyOf: () => null,
    });
  }

  // ── the CRM picker (payroll:prepare) ─────────────────────────────────────

  @Query(() => [PayrollContactGroupType], { name: 'payrollContacts' })
  async payrollContacts(
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('search', { type: () => String, nullable: true }) search?: string | null,
  ): Promise<PayrollContactGroupType[]> {
    const groups = await this.contacts.search({ organizationId, workspaceId }, search ?? '');
    return groups.map((group) => ({ ...group, entries: group.entries.map(entry) }));
  }

  @Query(() => [PayrollContactDuplicateType], { name: 'payrollContactDuplicates' })
  async payrollContactDuplicates(
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('input') input: AddPayrollContactInputType,
  ): Promise<PayrollContactDuplicateType[]> {
    const found = await this.contacts.duplicates({ organizationId, workspaceId }, input);
    return found.map((group) => ({ ...group, reasons: [...group.reasons], entries: group.entries.map(entry) }));
  }

  @Mutation(() => PayrollContactEntryType, { name: 'addPayrollContact' })
  async addPayrollContact(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('input') input: AddPayrollContactInputType,
  ): Promise<PayrollContactEntryType> {
    return entry(await this.contacts.add({ organizationId, workspaceId }, this.actor(gql.req), input));
  }

  // ── employees (payroll:prepare) ──────────────────────────────────────────

  /** Answers the new employee's id. */
  @Mutation(() => String, { name: 'addPayrollEmployee' })
  async addPayrollEmployee(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('crmContactId') crmContactId: string,
    @Args('input') input: PayrollEmployeeInputType,
  ): Promise<string> {
    return this.employees.add(
      { organizationId, workspaceId },
      this.actor(gql.req),
      { ...input, endDay: input.endDay ?? null, crmContactId },
      new Date(),
    );
  }

  @Mutation(() => Boolean, { name: 'savePayrollEmployee' })
  async savePayrollEmployee(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('employeeId') employeeId: string,
    @Args('expectedVersion', { type: () => Int }) expectedVersion: number,
    @Args('input') input: PayrollEmployeeInputType,
  ): Promise<boolean> {
    await this.employees.save(
      { organizationId, workspaceId },
      this.actor(gql.req),
      employeeId,
      expectedVersion,
      { ...input, endDay: input.endDay ?? null },
      new Date(),
    );
    return true;
  }

  @Mutation(() => Boolean, { name: 'addPayrollRecurringLine' })
  async addPayrollRecurringLine(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('employeeId') employeeId: string,
    @Args('line') line: PayrollLineInputType,
  ): Promise<boolean> {
    await this.employees.addRecurringLine({ organizationId, workspaceId }, this.actor(gql.req), employeeId, line);
    return true;
  }

  @Mutation(() => Boolean, { name: 'removePayrollRecurringLine' })
  async removePayrollRecurringLine(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('lineId') lineId: string,
  ): Promise<boolean> {
    await this.employees.removeRecurringLine({ organizationId, workspaceId }, this.actor(gql.req), lineId);
    return true;
  }

  // ── drafting runs (payroll:prepare) ──────────────────────────────────────

  /** Answers the new run's id. */
  @Mutation(() => String, { name: 'createPayrollRun' })
  async createPayrollRun(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('frequency') frequency: string,
    @Args('periodFrom') periodFrom: string,
  ): Promise<string> {
    return this.runs.create({ organizationId, workspaceId }, this.actor(gql.req), { frequency, periodFrom });
  }

  @Mutation(() => Boolean, { name: 'addPayrollRunEmployee' })
  async addPayrollRunEmployee(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('runId') runId: string,
    @Args('expectedVersion', { type: () => Int }) expectedVersion: number,
    @Args('employeeId') employeeId: string,
  ): Promise<boolean> {
    await this.runs.addEmployee(
      { organizationId, workspaceId },
      this.actor(gql.req),
      runId,
      expectedVersion,
      employeeId,
    );
    return true;
  }

  @Mutation(() => Boolean, { name: 'removePayrollPayslip' })
  async removePayrollPayslip(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('runId') runId: string,
    @Args('expectedVersion', { type: () => Int }) expectedVersion: number,
    @Args('payslipId') payslipId: string,
  ): Promise<boolean> {
    await this.runs.removePayslip(
      { organizationId, workspaceId },
      this.actor(gql.req),
      runId,
      expectedVersion,
      payslipId,
    );
    return true;
  }

  @Mutation(() => Boolean, { name: 'updatePayrollPayslip' })
  async updatePayrollPayslip(
    @Context() gql: { req?: unknown },
    @Args() args: UpdatePayrollPayslipArgs,
  ): Promise<boolean> {
    await this.runs.updatePayslip(
      { organizationId: args.organizationId, workspaceId: args.workspaceId },
      this.actor(gql.req),
      args.runId,
      args.expectedVersion,
      args.payslipId,
      {
        dayHundredths: args.dayHundredths ?? undefined,
        hourMinutes: args.hourMinutes ?? undefined,
        overtimeMinutes: args.overtimeMinutes ?? undefined,
        baseOverride: args.clearBaseOverride ? null : (args.baseOverride ?? undefined),
      },
    );
    return true;
  }

  @Mutation(() => Boolean, { name: 'addPayrollLine' })
  async addPayrollLine(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('runId') runId: string,
    @Args('expectedVersion', { type: () => Int }) expectedVersion: number,
    @Args('payslipId') payslipId: string,
    @Args('line') line: PayrollLineInputType,
  ): Promise<boolean> {
    await this.runs.addLine(
      { organizationId, workspaceId },
      this.actor(gql.req),
      runId,
      expectedVersion,
      payslipId,
      line,
    );
    return true;
  }

  @Mutation(() => Boolean, { name: 'removePayrollLine' })
  async removePayrollLine(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('runId') runId: string,
    @Args('expectedVersion', { type: () => Int }) expectedVersion: number,
    @Args('lineId') lineId: string,
  ): Promise<boolean> {
    await this.runs.removeLine({ organizationId, workspaceId }, this.actor(gql.req), runId, expectedVersion, lineId);
    return true;
  }

  @Mutation(() => Boolean, { name: 'refreshPayrollRates' })
  async refreshPayrollRates(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('runId') runId: string,
    @Args('expectedVersion', { type: () => Int }) expectedVersion: number,
  ): Promise<boolean> {
    await this.runs.refreshRates({ organizationId, workspaceId }, this.actor(gql.req), runId, expectedVersion);
    return true;
  }

  @Mutation(() => Boolean, { name: 'setPayrollPayDay' })
  async setPayrollPayDay(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('runId') runId: string,
    @Args('expectedVersion', { type: () => Int }) expectedVersion: number,
    @Args('payDay') payDay: string,
  ): Promise<boolean> {
    await this.runs.setPayDay({ organizationId, workspaceId }, this.actor(gql.req), runId, expectedVersion, payDay);
    return true;
  }

  // ── paying (payroll:pay, #288) ─────────────────────────────────────────────

  @Mutation(() => Boolean, { name: 'payPayrollRun' })
  async payPayrollRun(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('runId') runId: string,
    @Args('expectedVersion', { type: () => Int }) expectedVersion: number,
    @Args('place') place: string,
    @Args('payDay') payDay: string,
  ): Promise<boolean> {
    await this.runs.pay(
      { organizationId, workspaceId },
      this.actor(gql.req),
      runId,
      expectedVersion,
      { place, payDay },
      new Date(),
    );
    return true;
  }

  @Mutation(() => Boolean, { name: 'postPayrollRunToBooks' })
  async postPayrollRunToBooks(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('runId') runId: string,
  ): Promise<boolean> {
    await this.runs.postToBooks({ organizationId, workspaceId }, this.actor(gql.req), runId, new Date());
    return true;
  }

  // ── freezing (payroll:finalize) ──────────────────────────────────────────

  @Mutation(() => Boolean, { name: 'finalizePayrollRun' })
  async finalizePayrollRun(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('runId') runId: string,
    @Args('expectedVersion', { type: () => Int }) expectedVersion: number,
  ): Promise<boolean> {
    await this.runs.finalize({ organizationId, workspaceId }, this.actor(gql.req), runId, expectedVersion, new Date());
    return true;
  }

  @Mutation(() => Boolean, { name: 'reopenPayrollRun' })
  async reopenPayrollRun(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('runId') runId: string,
    @Args('expectedVersion', { type: () => Int }) expectedVersion: number,
  ): Promise<boolean> {
    await this.runs.reopen({ organizationId, workspaceId }, this.actor(gql.req), runId, expectedVersion);
    return true;
  }

  @Mutation(() => Boolean, { name: 'voidPayrollRun' })
  async voidPayrollRun(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('runId') runId: string,
    @Args('expectedVersion', { type: () => Int }) expectedVersion: number,
    @Args('reason') reason: string,
  ): Promise<boolean> {
    await this.runs.void(
      { organizationId, workspaceId },
      this.actor(gql.req),
      runId,
      expectedVersion,
      reason,
      new Date(),
    );
    return true;
  }

  /** Voids the run and answers the id of the new draft copy. */
  @Mutation(() => String, { name: 'correctPayrollRun' })
  async correctPayrollRun(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('runId') runId: string,
    @Args('expectedVersion', { type: () => Int }) expectedVersion: number,
    @Args('reason') reason: string,
  ): Promise<string> {
    return this.runs.correct(
      { organizationId, workspaceId },
      this.actor(gql.req),
      runId,
      expectedVersion,
      reason,
      new Date(),
    );
  }

  @Mutation(() => PayrollSettingsType, { name: 'savePayrollSettings' })
  async savePayrollSettings(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('weekStartsOn', { type: () => Int }) weekStartsOn: number,
    @Args('overtimeBp', { type: () => Int }) overtimeBp: number,
    @Args('expectedVersion', { type: () => Int }) expectedVersion: number,
  ): Promise<PayrollSettingsType> {
    return this.runs.saveSettings({ organizationId, workspaceId }, this.actor(gql.req), {
      weekStartsOn,
      overtimeBp,
      expectedVersion,
    });
  }

  private actor(request: unknown): string {
    const actorId = this.options.resolveActorId?.(request);
    if (!actorId) throw payrollError('not_signed_in');
    return actorId;
  }
}

function entry(found: ContactEntry): PayrollContactEntryType {
  return { ...found, details: found.details.map((detail) => ({ ...detail })) };
}
