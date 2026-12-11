import type { ManualSection, ManualUndocumented } from '@kwtech/module-kit';
import { BACKUP_BACKUPS_SECTION } from './01-backups.js';

/**
 * `@kwtech/module-backup/manual` — the Backups section of the user manual's
 * Administration chapter (#302, #311).
 *
 * ⚠ MAY IMPORT ONLY `@kwtech/module-kit` and this module's own pure files
 * (the feature keys). Never `/react`, `/server` or `/next`: the manual is read
 * by the web app's server pages, and prose has no business pulling a
 * framework in.
 */
export * from './01-backups.js';

/** The sections the app places in its Administration chapter. */
export const BACKUP_MANUAL_SECTIONS: readonly ManualSection[] = [BACKUP_BACKUPS_SECTION];

/** Empty: every backup key has a control on the Backups page, and a tutorial that explains it. */
export const BACKUP_MANUAL_UNDOCUMENTED: readonly ManualUndocumented[] = [];
