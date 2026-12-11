import type { ManualSection, ManualUndocumented } from '@kwtech/module-kit';
import { PLATFORM_BILLING_BILLING_SECTION } from './01-billing.js';
import { PLATFORM_BILLING_CHANGING_PLAN_SECTION } from './02-changing-plan.js';
import { PLATFORM_BILLING_APPROVALS_SECTION } from './03-billing-approvals.js';

/**
 * `@kwtech/module-platform-billing/manual` — billing's sections of the user
 * manual's Administration chapter (#302, #311).
 *
 * ⚠ MAY IMPORT ONLY `@kwtech/module-kit` and this module's own pure files
 * (the feature keys). Never `/react` or `/server`: the manual is read by the
 * web app's server pages, and prose has no business pulling a framework in.
 *
 * Sections, not a chapter: billing is core, and the APP composes the
 * Administration chapter from several core modules' sections, in its order.
 */
export * from './01-billing.js';
export * from './02-changing-plan.js';
export * from './03-billing-approvals.js';

/** In book order: the organization's side first, then the platform staff's. */
export const PLATFORM_BILLING_MANUAL_SECTIONS: readonly ManualSection[] = [
  PLATFORM_BILLING_BILLING_SECTION,
  PLATFORM_BILLING_CHANGING_PLAN_SECTION,
  PLATFORM_BILLING_APPROVALS_SECTION,
];

/** Empty: every billing key has a screen, and a tutorial that explains it. */
export const PLATFORM_BILLING_MANUAL_UNDOCUMENTED: readonly ManualUndocumented[] = [];
