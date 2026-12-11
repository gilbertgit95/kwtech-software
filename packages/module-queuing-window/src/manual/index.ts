import { defineManualChapter } from '@kwtech/module-kit';
import { QUEUE_SETTINGS_SECTION } from './01-queue-settings.js';
import { QUEUE_CONSOLE_SECTION } from './02-queue-console.js';
import { QUEUE_DISPLAY_SECTION } from './03-queue-display.js';

/**
 * `@kwtech/module-queuing-window/manual`: the queue's chapter of the user manual
 * (#302, #311).
 *
 * Pure data. It may import only `@kwtech/module-kit` and this module's pure
 * files (`../feature-keys.js`), so the prose reaches the manual's pages and
 * nothing else: never the server bundle, never the queue's own pages.
 *
 * One file per section, in book order. Every `queue:*` key is named by a
 * tutorial, so there is no `undocumented` list; a new key fails the web app's
 * `next build` until one explains it.
 */
export const QUEUE_MANUAL = defineManualChapter({
  id: 'queue',
  title: 'Queue',
  part: 'sub-apps',
  summary: 'A walk-in queue: windows that call numbers, and a TV in the waiting room that shows and reads them.',
  sections: [QUEUE_SETTINGS_SECTION, QUEUE_CONSOLE_SECTION, QUEUE_DISPLAY_SECTION],
});
