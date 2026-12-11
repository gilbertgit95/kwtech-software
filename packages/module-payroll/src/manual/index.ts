/**
 * `@kwtech/module-payroll/manual`: Payroll's chapter of the user manual (#302, #311).
 *
 * Pure data, like the root entry point: it may import only `@kwtech/module-kit`
 * and this module's own pure files (`../feature-keys.js`), never `/react` or
 * `/server`, so the prose reaches the manual's pages and nothing else.
 *
 * Each tutorial names the keys it explains as `PAYROLL_FEATURE` constants;
 * every key in `PAYROLL_FEATURE_REGISTRY` is named, so nothing is listed as
 * undocumented.
 */

import { defineManualChapter } from '@kwtech/module-kit';
import { PAYROLL_EMPLOYEES_SECTION } from './01-employees.js';
import { PAYROLL_PAY_RUNS_SECTION } from './02-pay-runs.js';
import { PAYROLL_SUMMARY_SECTION } from './03-summary.js';
import { PAYROLL_SETTINGS_SECTION } from './04-settings.js';
import { PAYROLL_MY_PAYSLIPS_SECTION } from './05-my-payslips.js';

export { PAYROLL_EMPLOYEES_SECTION } from './01-employees.js';
export { PAYROLL_PAY_RUNS_SECTION } from './02-pay-runs.js';
export { PAYROLL_SUMMARY_SECTION } from './03-summary.js';
export { PAYROLL_SETTINGS_SECTION } from './04-settings.js';
export { PAYROLL_MY_PAYSLIPS_SECTION } from './05-my-payslips.js';

/**
 * Payroll, in the order a shop meets it: the people first (a run cannot start
 * without them), then the runs, the totals, the settings, and last the page
 * every employee has of their own.
 */
export const PAYROLL_MANUAL = defineManualChapter({
  id: 'payroll',
  title: 'Payroll',
  part: 'sub-apps',
  summary: 'Paying your staff from the CRM by salary, day or hour: pay runs, payslips, and each person’s own payslips.',
  sections: [
    PAYROLL_EMPLOYEES_SECTION,
    PAYROLL_PAY_RUNS_SECTION,
    PAYROLL_SUMMARY_SECTION,
    PAYROLL_SETTINGS_SECTION,
    PAYROLL_MY_PAYSLIPS_SECTION,
  ],
});
