/**
 * `@kwtech/module-print-studio/manual`: the Print Studio's chapter of the user
 * manual (#302, #311).
 *
 * Pure data, like the root entry point: it may import only `@kwtech/module-kit`
 * and this module's own pure files (`../feature-keys.js`), never `/react` or
 * `/server`, so the prose reaches the manual's pages and nothing else.
 *
 * ⚠ NO PRINTERS SECTION HERE. The Printers app and its keys are
 * `module-print`'s, which this module may not import (PLAN §9): it exports its
 * own sections (`PRINT_MANUAL_SECTIONS`), and the app appends them to this
 * chapter, where a reader looking for printing finds them.
 *
 * Every key in `STUDIO_FEATURE_REGISTRY` is named by a tutorial, so nothing is
 * listed as undocumented.
 */

import { defineManualChapter } from '@kwtech/module-kit';
import { STUDIO_PRINT_SECTION } from './01-print.js';
import { STUDIO_LAYOUTS_SECTION } from './02-layouts.js';
import { STUDIO_HISTORY_SECTION } from './03-history.js';
import { STUDIO_CALIBRATION_SECTION } from './04-calibration.js';
import { STUDIO_SHORTCUTS_SECTION } from './05-shortcuts.js';

export { STUDIO_PRINT_SECTION } from './01-print.js';
export { STUDIO_LAYOUTS_SECTION } from './02-layouts.js';
export { STUDIO_HISTORY_SECTION } from './03-history.js';
export { STUDIO_CALIBRATION_SECTION } from './04-calibration.js';
export { STUDIO_SHORTCUTS_SECTION } from './05-shortcuts.js';

/** The tabs in the order the studio shows them: Print, Layouts, History, Calibration, Shortcuts. */
export const STUDIO_MANUAL = defineManualChapter({
  id: 'print-studio',
  title: 'Print Studio',
  part: 'sub-apps',
  summary:
    'Photos laid out on paper at exact sizes, PDFs printed as whole pages, and documents written here; your files stay on your computer.',
  sections: [
    STUDIO_PRINT_SECTION,
    STUDIO_LAYOUTS_SECTION,
    STUDIO_HISTORY_SECTION,
    STUDIO_CALIBRATION_SECTION,
    STUDIO_SHORTCUTS_SECTION,
  ],
});
