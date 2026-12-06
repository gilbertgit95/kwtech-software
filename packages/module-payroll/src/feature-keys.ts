import type { FeatureContribution, LimitContribution } from '@kwtech/module-kit';

/**
 * What payroll lets somebody do (#283, #286).
 *
 * ⚠ WORKSPACE LEVEL, like every sub-app's, and FILTERED BY THE PLAN: payroll
 * is in Pro and Custom only (#283).
 *
 * ⚠ SPLIT BY RISK, so preparing, finalizing and (#288) paying can be three
 * people's jobs: the person who types the hours is not, by that alone, the
 * person who freezes them, and neither moves money.
 *
 * ⚠ EVEN SEEING IS A KEY ORDINARY MEMBERS DO NOT HOLD: everybody's pay is in
 * here. A person seeing THEIR OWN payslips is `payroll:view_own` (#289), an
 * organization key of its own.
 */
export const PAYROLL_FEATURE = {
  /** Open the app: every employee, run and payslip of the workspace. */
  view: 'payroll:view',
  /** Add and change employees, and draft runs: who is on them, days, hours, additions and deductions. */
  prepare: 'payroll:prepare',
  /** Freeze a run (finalize), reopen it before it is paid, void it or correct it, and the payroll settings. */
  finalize: 'payroll:finalize',
  /** Mark a finalized run paid, which records it in the books, and post a paid run the books missed (#288). */
  pay: 'payroll:pay',
  /**
   * See YOUR OWN payslips, from every workspace of the organization (#289).
   * ⚠ ORGANIZATION level and in every plan: a person's payslips are theirs.
   */
  viewOwn: 'payroll:view_own',
} as const;

export type PayrollFeatureKey = (typeof PAYROLL_FEATURE)[keyof typeof PAYROLL_FEATURE];

const op = (identifier: string) => ({ surface: 'graphql_operation', identifier });

/**
 * Contributed to the app's composed registry (`seed/registry.ts`).
 *
 * ⚠ THE BINDINGS ARE THE GUARD (this module cannot use `@RequireFeature`):
 * an operation missing here is unguarded, and `surface-coverage.test.ts`
 * fails on it.
 */
export const PAYROLL_FEATURE_REGISTRY: readonly FeatureContribution[] = [
  {
    key: PAYROLL_FEATURE.view,
    module: 'payroll',
    level: 'workspace',
    label: 'See payroll',
    description: 'Open the payroll app: every employee’s pay, every run and every payslip of the workspace.',
    tags: ['payroll'],
    bindings: [
      op('Query.payrollOverview'),
      op('Query.payrollRun'),
      // The summary over a range (#287): the same pay, added up.
      op('Query.payrollSummary'),
      // ⚠ Authorised once, at subscribe, then streams ids only, filtered to the workspace.
      { surface: 'graphql_subscription', identifier: 'Subscription.payrollEvents' },
    ],
  },
  {
    key: PAYROLL_FEATURE.prepare,
    module: 'payroll',
    level: 'workspace',
    label: 'Prepare payroll',
    description:
      'Add employees from the CRM and set their pay, and draft runs: who is on them, days and hours worked, additions and deductions.',
    tags: ['payroll'],
    bindings: [
      // Employees are CRM contacts: picking and adding one is part of preparing — never a CRM key.
      op('Query.payrollContacts'),
      op('Query.payrollContactDuplicates'),
      op('Mutation.addPayrollContact'),
      op('Mutation.addPayrollEmployee'),
      op('Mutation.savePayrollEmployee'),
      op('Mutation.addPayrollRecurringLine'),
      op('Mutation.removePayrollRecurringLine'),
      op('Mutation.createPayrollRun'),
      op('Mutation.addPayrollRunEmployee'),
      op('Mutation.removePayrollPayslip'),
      op('Mutation.updatePayrollPayslip'),
      op('Mutation.addPayrollLine'),
      op('Mutation.removePayrollLine'),
      op('Mutation.refreshPayrollRates'),
      op('Mutation.setPayrollPayDay'),
    ],
  },
  {
    key: PAYROLL_FEATURE.finalize,
    module: 'payroll',
    /*
     * ⚠ PRIVILEGED: finalizing is what makes numbers official — they print,
     * and (#288) they are what gets paid. Voiding hides a run from every total.
     */
    isPrivileged: true,
    level: 'workspace',
    label: 'Finalize payroll',
    description:
      'Finalize a run so its payslips can be printed, reopen it before it is paid, void or correct it, and change the payroll settings.',
    tags: ['payroll'],
    bindings: [
      op('Mutation.finalizePayrollRun'),
      op('Mutation.reopenPayrollRun'),
      op('Mutation.voidPayrollRun'),
      op('Mutation.correctPayrollRun'),
      op('Mutation.savePayrollSettings'),
    ],
  },
  {
    key: PAYROLL_FEATURE.pay,
    module: 'payroll',
    /*
     * ⚠ PRIVILEGED: money moves. Marking a run paid writes it into the books
     * (#288), out of cash on hand and into the month's expenses.
     */
    isPrivileged: true,
    level: 'workspace',
    label: 'Pay payroll',
    description:
      'Mark a finalized run paid, which records its net pay in the books, and post a paid run the books missed.',
    tags: ['payroll'],
    bindings: [op('Mutation.payPayrollRun'), op('Mutation.postPayrollRunToBooks')],
  },
  {
    key: PAYROLL_FEATURE.viewOwn,
    module: 'payroll',
    /*
     * ⚠ ORGANIZATION LEVEL, unlike every other payroll key (#289, PLAN §13
     * 2026-12-06): somebody paid in two branches has one page, and a member
     * needs no workspace role to read what they were paid. WHOSE payslips is
     * not a key: the service returns only those recorded for the caller.
     */
    level: 'organization',
    label: 'See my payslips',
    description: 'See and print your own payslips, from every workspace of the organization. Never anybody else’s.',
    tags: ['payroll'],
    bindings: [op('Query.myPayrollPayslips')],
  },
];

export const PAYROLL_LIMIT = {
  /** How many people a workspace pays at once. Somebody ended no longer counts. */
  employees: 'payroll:employees',
} as const;

/**
 * PLAN-SOURCED and COUNTED PER WORKSPACE: a branch's payroll is its own.
 *
 * ⚠ ENDED EMPLOYEES DO NOT COUNT, and that cannot be gamed: an ended person
 * is on no run for any day after their last, so ending somebody to make room
 * stops paying them.
 */
export const PAYROLL_LIMIT_REGISTRY: readonly LimitContribution[] = [
  {
    key: PAYROLL_LIMIT.employees,
    module: 'payroll',
    label: 'Payroll employees',
    description: 'How many people a workspace pays at once. People who were ended do not count.',
    source: 'plan',
    countedOver: 'workspace',
    required: false,
    defaultValue: 10,
  },
];

/** A workspace role a host MAY create, exported as data and never seeded here. */
export interface PayrollRolePreset {
  key: string;
  label: string;
  icon: string;
  level: 'workspace';
  features: readonly PayrollFeatureKey[];
}

/**
 * ⚠ THE MANAGER HOLDS EVERY KEY: grants add up, so a business with nobody
 * else runs payroll with that role alone. A preparer drafts and can neither
 * freeze nor pay.
 */
export const PAYROLL_ROLE_PRESETS: readonly PayrollRolePreset[] = [
  {
    key: 'payroll-preparer',
    label: 'Payroll preparer',
    icon: 'banknote',
    level: 'workspace',
    features: [PAYROLL_FEATURE.view, PAYROLL_FEATURE.prepare],
  },
  {
    key: 'payroll-manager',
    label: 'Payroll manager',
    icon: 'banknote',
    level: 'workspace',
    features: [PAYROLL_FEATURE.view, PAYROLL_FEATURE.prepare, PAYROLL_FEATURE.finalize, PAYROLL_FEATURE.pay],
  },
];
