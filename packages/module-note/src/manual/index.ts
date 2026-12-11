import { defineManualChapter } from '@kwtech/module-kit';
import { NOTE_NEW_NOTE_SECTION } from './01-new-note.js';
import { NOTE_SHARE_SECTION } from './02-share.js';
import { NOTE_TRASH_SECTION } from './03-trash.js';
import { NOTE_APPEARANCE_SECTION } from './04-appearance.js';

/**
 * `@kwtech/module-note/manual`: the notes app's chapter of the user manual
 * (#302, #311).
 *
 * Pure data. It may import only `@kwtech/module-kit` and this module's pure
 * files (`../feature-keys.js`), so the prose reaches the manual's pages and
 * nothing else: never the server bundle, never the app's own pages.
 *
 * One file per section, in book order. Every `note:*` key is named by a
 * tutorial, so there is no `undocumented` list; a new key fails the web app's
 * `next build` until one explains it.
 */
export const NOTE_MANUAL = defineManualChapter({
  id: 'notes',
  title: 'Notes',
  part: 'sub-apps',
  summary: 'Notes in Markdown, private or shared with the workspace, written together live.',
  sections: [NOTE_NEW_NOTE_SECTION, NOTE_SHARE_SECTION, NOTE_TRASH_SECTION, NOTE_APPEARANCE_SECTION],
});
