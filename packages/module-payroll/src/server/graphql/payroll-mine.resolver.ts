import { declareScope, REQUIRED_SCOPE_METADATA } from '@kwtech/module-kit';
import { Inject, SetMetadata } from '@nestjs/common';
import { Args, Context, Query, Resolver } from '@nestjs/graphql';
import { payrollError } from '../payroll.errors.js';
import type { PayrollModuleOptions } from '../payroll.options.js';
import { PAYROLL_OPTIONS } from '../payroll.tokens.js';
import { PayrollMineService } from '../payroll-mine.service.js';
import { PayrollMyPayslipsType } from './payroll.types.js';

/**
 * "My payslips" (#289) — payroll's one ORGANIZATION-level surface.
 *
 * ⚠ ITS OWN CLASS because the scope is declared per class: on
 * `PayrollResolver` (workspace) the guard would demand a workspace this
 * query does not have. Bound to `payroll:view_own` in the registry, which
 * the app gives to every organization role, in every plan.
 *
 * ⚠ No argument names a person: the payslips are the CALLER's, decided by
 * the service from the proven actor.
 */
@SetMetadata(REQUIRED_SCOPE_METADATA, declareScope('organization'))
@Resolver()
export class PayrollMineResolver {
  constructor(
    private readonly mine: PayrollMineService,
    @Inject(PAYROLL_OPTIONS) private readonly options: PayrollModuleOptions,
  ) {}

  @Query(() => PayrollMyPayslipsType, { name: 'myPayrollPayslips' })
  async myPayrollPayslips(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
  ): Promise<PayrollMyPayslipsType> {
    const actorId = this.options.resolveActorId?.(gql.req);
    if (!actorId) throw payrollError('not_signed_in');
    return this.mine.list(organizationId, actorId);
  }
}
