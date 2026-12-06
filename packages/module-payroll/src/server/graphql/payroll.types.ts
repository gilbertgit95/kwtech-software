import { ArgsType, Field, InputType, Int, ObjectType } from '@nestjs/graphql';

/**
 * Payroll's GraphQL shapes. Enums cross as documented `String` fields and
 * days as `YYYY-MM-DD` strings (no custom scalars). Money is `Int` centavos.
 */

@ObjectType('PayrollRecurringLine')
export class PayrollRecurringLineType {
  @Field() id!: string;
  /** `addition` or `deduction`. */
  @Field() kind!: string;
  @Field() label!: string;
  @Field(() => Int) amount!: number;
}

@ObjectType('PayrollEmployee')
export class PayrollEmployeeType {
  @Field() id!: string;
  @Field() crmContactId!: string;
  @Field() name!: string;
  @Field(() => String, { nullable: true }) savedName!: string | null;
  @Field(() => String, { nullable: true }) crmNote!: string | null;
  @Field() position!: string;
  /** `salary`, `daily` or `hourly`. */
  @Field() basis!: string;
  /** `weekly`, `semi_monthly` or `monthly`. */
  @Field() frequency!: string;
  @Field(() => Int) rate!: number;
  @Field() startDay!: string;
  @Field(() => String, { nullable: true }) endDay!: string | null;
  @Field(() => String, { nullable: true }) frequencySince!: string | null;
  @Field(() => String, { nullable: true }) lastPaidDay!: string | null;
  @Field(() => [PayrollRecurringLineType]) recurringLines!: PayrollRecurringLineType[];
  @Field(() => Int) version!: number;
}

@ObjectType('PayrollLine')
export class PayrollLineType {
  @Field() id!: string;
  @Field() kind!: string;
  @Field() label!: string;
  @Field(() => Int) amount!: number;
  @Field() recurring!: boolean;
}

@ObjectType('PayrollPayslip')
export class PayrollPayslipType {
  @Field() id!: string;
  @Field() employeeId!: string;
  @Field() crmContactId!: string;
  @Field() name!: string;
  @Field() position!: string;
  @Field() basis!: string;
  @Field(() => Int) rate!: number;
  @Field() coveredFrom!: string;
  @Field() coveredTo!: string;
  @Field(() => Int) periodDays!: number;
  @Field(() => Int) coveredDays!: number;
  /** Days worked in hundredths: 550 is 5.5 days. */
  @Field(() => Int) dayHundredths!: number;
  /** Hours worked in minutes. */
  @Field(() => Int) hourMinutes!: number;
  @Field(() => Int) overtimeMinutes!: number;
  /** Basis points: 12,500 is ×1.25. */
  @Field(() => Int) overtimeBp!: number;
  @Field(() => Int, { nullable: true }) baseOverride!: number | null;
  @Field(() => Int) computedBase!: number;
  @Field(() => Int) base!: number;
  @Field(() => Int) overtime!: number;
  @Field(() => Int) gross!: number;
  @Field(() => Int) additions!: number;
  @Field(() => Int) deductions!: number;
  @Field(() => Int) net!: number;
  @Field(() => String, { nullable: true }) prorationNote!: string | null;
  @Field() rateChanged!: boolean;
  @Field() selfEdited!: boolean;
  @Field(() => [PayrollLineType]) lines!: PayrollLineType[];
}

@ObjectType('PayrollChange')
export class PayrollChangeType {
  @Field() id!: string;
  @Field() at!: string;
  @Field() actorName!: string;
  @Field() text!: string;
}

@ObjectType('PayrollRunSummary')
export class PayrollRunSummaryType {
  @Field() id!: string;
  @Field() frequency!: string;
  @Field() periodFrom!: string;
  @Field() periodTo!: string;
  @Field() payDay!: string;
  /** `draft`, `finalized`, `paid` or `voided`. */
  @Field() status!: string;
  @Field(() => Int) people!: number;
  @Field(() => Int) gross!: number;
  @Field(() => Int) additions!: number;
  @Field(() => Int) deductions!: number;
  @Field(() => Int) net!: number;
  @Field(() => Int) reopened!: number;
  @Field(() => String, { nullable: true }) correctsRunId!: string | null;
  @Field() createdAt!: string;
  @Field(() => String, { nullable: true }) finalizedAt!: string | null;
  @Field(() => String, { nullable: true }) voidedAt!: string | null;
  @Field(() => String, { nullable: true }) paidAt!: string | null;
  /** `cash`, `ewallet` or `bank`; null until paid. */
  @Field(() => String, { nullable: true }) paidPlace!: string | null;
  /** `none`, `posted`, `not_posted` or `not_connected`. */
  @Field() booksState!: string;
  @Field(() => String, { nullable: true }) booksNote!: string | null;
}

@ObjectType('PayrollRun')
export class PayrollRunType extends PayrollRunSummaryType {
  @Field(() => Int) version!: number;
  @Field(() => String, { nullable: true }) voidReason!: string | null;
  @Field(() => String, { nullable: true }) correctedByRunId!: string | null;
  @Field(() => [PayrollPayslipType]) payslips!: PayrollPayslipType[];
  @Field(() => [PayrollChangeType]) changes!: PayrollChangeType[];
  @Field() booksConnected!: boolean;
  @Field(() => String, { nullable: true }) booksFirstOpenDay!: string | null;
}

@ObjectType('PayrollSettings')
export class PayrollSettingsType {
  @Field(() => Int) weekStartsOn!: number;
  @Field(() => Int) overtimeBp!: number;
  @Field(() => Int) version!: number;
}

@ObjectType('PayrollOverview')
export class PayrollOverviewType {
  @Field() today!: string;
  @Field() timeZone!: string;
  @Field(() => PayrollSettingsType) settings!: PayrollSettingsType;
  @Field(() => [PayrollEmployeeType]) employees!: PayrollEmployeeType[];
  @Field(() => [PayrollRunSummaryType]) runs!: PayrollRunSummaryType[];
  @Field() crmUnavailable!: boolean;
  @Field(() => Int, { nullable: true }) employeeLimit!: number | null;
}

@ObjectType('PayrollSummaryEmployee')
export class PayrollSummaryEmployeeType {
  @Field() employeeId!: string;
  @Field() name!: string;
  @Field(() => Int) runs!: number;
  @Field(() => Int) gross!: number;
  @Field(() => Int) additions!: number;
  @Field(() => Int) deductions!: number;
  @Field(() => Int) net!: number;
}

@ObjectType('PayrollSummaryRun')
export class PayrollSummaryRunType {
  @Field() runId!: string;
  @Field() frequency!: string;
  @Field() periodFrom!: string;
  @Field() periodTo!: string;
  /** The pay day when paid, else the period's last day. */
  @Field() countedDay!: string;
  @Field() paid!: boolean;
  @Field(() => Int) people!: number;
  @Field(() => Int) gross!: number;
  @Field(() => Int) additions!: number;
  @Field(() => Int) deductions!: number;
  @Field(() => Int) net!: number;
}

@ObjectType('PayrollSummary')
export class PayrollSummaryType {
  @Field() from!: string;
  @Field() to!: string;
  /** More runs than one summary reads: the totals are incomplete. */
  @Field() truncated!: boolean;
  @Field(() => Int) runs!: number;
  @Field(() => Int) people!: number;
  @Field(() => Int) gross!: number;
  @Field(() => Int) additions!: number;
  @Field(() => Int) deductions!: number;
  @Field(() => Int) net!: number;
  @Field(() => Int) unpaidNet!: number;
  @Field(() => [PayrollSummaryEmployeeType]) byEmployee!: PayrollSummaryEmployeeType[];
  @Field(() => [PayrollSummaryRunType]) byRun!: PayrollSummaryRunType[];
}

@ObjectType('PayrollEvent')
export class PayrollEventType {
  /** `sync` on every (re)subscribe, then `changed`. */
  @Field() kind!: string;
  @Field(() => String, { nullable: true }) runId!: string | null;
  @Field(() => String, { nullable: true }) actorId!: string | null;
}

// ── the CRM picker (the module-kit shapes, as every app's picker sends them) ──

@ObjectType('PayrollContactDetail')
export class PayrollContactDetailType {
  @Field() id!: string;
  @Field() kind!: string;
  @Field() value!: string;
  @Field() label!: string;
  @Field() primary!: boolean;
}

@ObjectType('PayrollContactEntry')
export class PayrollContactEntryType {
  @Field() contactId!: string;
  @Field() contactName!: string;
  @Field(() => String, { nullable: true }) companyId!: string | null;
  @Field(() => String, { nullable: true }) companyName!: string | null;
  @Field() title!: string;
  @Field() label!: string;
  @Field(() => String, { nullable: true }) phone!: string | null;
  @Field(() => String, { nullable: true }) email!: string | null;
  @Field(() => [PayrollContactDetailType]) details!: PayrollContactDetailType[];
}

@ObjectType('PayrollContactGroup')
export class PayrollContactGroupType {
  @Field() contactId!: string;
  @Field() name!: string;
  @Field(() => [PayrollContactEntryType]) entries!: PayrollContactEntryType[];
}

@ObjectType('PayrollContactDuplicate')
export class PayrollContactDuplicateType extends PayrollContactGroupType {
  @Field(() => [String]) reasons!: string[];
}

@InputType('AddPayrollContactInput')
export class AddPayrollContactInputType {
  @Field() name!: string;
  @Field(() => String, { nullable: true }) phone?: string | null;
  @Field(() => String, { nullable: true }) email?: string | null;
  @Field(() => String, { nullable: true }) companyName?: string | null;
}

// ── inputs ──────────────────────────────────────────────────────────────────

@InputType('PayrollEmployeeInput')
export class PayrollEmployeeInputType {
  @Field() position!: string;
  @Field() basis!: string;
  @Field() frequency!: string;
  @Field(() => Int) rate!: number;
  @Field() startDay!: string;
  @Field(() => String, { nullable: true }) endDay?: string | null;
}

@InputType('PayrollLineInput')
export class PayrollLineInputType {
  @Field() kind!: string;
  @Field() label!: string;
  @Field(() => Int) amount!: number;
}

/** What one payslip change sends. Omitted: unchanged. `clearBaseOverride` works the base pay out again. */
@ArgsType()
export class UpdatePayrollPayslipArgs {
  @Field() organizationId!: string;
  @Field() workspaceId!: string;
  @Field() runId!: string;
  @Field(() => Int) expectedVersion!: number;
  @Field() payslipId!: string;
  @Field(() => Int, { nullable: true }) dayHundredths?: number | null;
  @Field(() => Int, { nullable: true }) hourMinutes?: number | null;
  @Field(() => Int, { nullable: true }) overtimeMinutes?: number | null;
  @Field(() => Int, { nullable: true }) baseOverride?: number | null;
  @Field(() => Boolean, { nullable: true }) clearBaseOverride?: boolean | null;
}

/** One of MY payslips (#289): the payslip, its run's dates and the workspace that paid it. */
@ObjectType('PayrollMyPayslip')
export class PayrollMyPayslipType {
  @Field(() => PayrollPayslipType) payslip!: PayrollPayslipType;
  @Field() runId!: string;
  @Field() workspaceId!: string;
  @Field(() => String, { nullable: true }) workspaceName!: string | null;
  /** `weekly`, `semi_monthly` or `monthly`. */
  @Field() frequency!: string;
  /** `finalized` (not paid yet) or `paid`. */
  @Field() status!: string;
  @Field() periodFrom!: string;
  @Field() periodTo!: string;
  @Field() payDay!: string;
  @Field(() => String, { nullable: true }) finalizedAt!: string | null;
  @Field(() => Int) reopened!: number;
  @Field(() => String, { nullable: true }) paidAt!: string | null;
}

@ObjectType('PayrollMyPayslips')
export class PayrollMyPayslipsType {
  @Field(() => [PayrollMyPayslipType]) items!: PayrollMyPayslipType[];
  @Field() truncated!: boolean;
}
