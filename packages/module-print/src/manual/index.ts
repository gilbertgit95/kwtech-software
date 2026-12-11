/**
 * `@kwtech/module-print/manual`: the Printers section of the user manual
 * (#302, #311).
 *
 * Pure data, like the root entry point: it may import only `@kwtech/module-kit`
 * and this module's own pure files (`../feature-keys.js`), never `/react`,
 * `/next` or `/server`.
 *
 * ⚠ NO CHAPTER OF ITS OWN. Printing is what the print studio does, and a
 * reader looks for printers there, so this module exports SECTIONS and the
 * app appends them to the Print Studio chapter (`STUDIO_MANUAL`). The modules
 * may not import each other (PLAN §9), so the joining is the app's.
 */

import type { ManualSection, ManualUndocumented } from '@kwtech/module-kit';
import { PRINT_PRINTERS_SECTION } from './01-printers.js';

export { PRINT_PRINTERS_SECTION } from './01-printers.js';

/** The sections to append to the Print Studio chapter, in order. */
export const PRINT_MANUAL_SECTIONS: readonly ManualSection[] = [PRINT_PRINTERS_SECTION];

/**
 * Keys of `PRINT_FEATURE_REGISTRY` no tutorial explains, and why. Empty: every
 * key is named. Exported all the same, so the app's joining never changes when
 * one is added.
 */
export const PRINT_MANUAL_UNDOCUMENTED: readonly ManualUndocumented[] = [];
