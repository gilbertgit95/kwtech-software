import type { ManualSection, ManualUndocumented } from '@kwtech/module-kit';
import { JOBS_BACKGROUND_JOBS_SECTION } from './01-background-jobs.js';

/**
 * `@kwtech/module-jobs/manual` — the Background jobs section of the user
 * manual's Administration chapter (#302, #311).
 *
 * ⚠ MAY IMPORT ONLY `@kwtech/module-kit` and this module's own pure files
 * (the feature keys). Never `/react` or `/server`: the manual is read by the
 * web app's server pages, and prose has no business pulling a framework in.
 */
export * from './01-background-jobs.js';

/** The sections the app places in its Administration chapter. */
export const JOBS_MANUAL_SECTIONS: readonly ManualSection[] = [JOBS_BACKGROUND_JOBS_SECTION];

/** Empty: every runner key has a control on the Processes page, and a tutorial that explains it. */
export const JOBS_MANUAL_UNDOCUMENTED: readonly ManualUndocumented[] = [];
