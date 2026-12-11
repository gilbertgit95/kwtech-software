import { defineManualChapter } from '@kwtech/module-kit';
import { FILE_FILES_SECTION } from './01-files.js';

/**
 * The files sub-app's chapter of the user manual (#302, #311):
 * `@kwtech/module-file-manager/manual`.
 *
 * ⚠ May import only `@kwtech/module-kit` and this module's pure files
 * (`../feature-keys.js`): the prose reaches the manual's pages and nothing
 * else, never the server bundle or a page that is not the manual.
 *
 * One section: Files is one screen. Every key in `FILE_FEATURE_REGISTRY` is
 * named by a tutorial, so nothing is `undocumented`.
 */
export const FILE_MANUAL = defineManualChapter({
  id: 'files',
  title: 'Files',
  part: 'sub-apps',
  summary:
    'Passing files around the workspace: upload one, share it with everyone or chosen people, download it. Deleted every night.',
  sections: [FILE_FILES_SECTION],
});
