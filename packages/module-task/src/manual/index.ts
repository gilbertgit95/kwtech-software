import { defineManualChapter } from '@kwtech/module-kit';
import { TASK_NEW_BOARD_SECTION } from './01-new-board.js';
import { TASK_BOARD_SECTION } from './02-board.js';
import { TASK_TASK_SECTION } from './03-task.js';
import { TASK_MY_TASKS_SECTION } from './04-my-tasks.js';
import { TASK_BOARD_SETTINGS_SECTION } from './05-board-settings.js';

/**
 * `@kwtech/module-task/manual`: the tasks app's chapter of the user manual
 * (#302, #311).
 *
 * Pure data. It may import only `@kwtech/module-kit` and this module's pure
 * files (`../feature-keys.js`), so the prose reaches the manual's pages and
 * nothing else: never the server bundle, never the app's own pages.
 *
 * One file per section, in book order. Every `task:*` key is named by a
 * tutorial, so there is no `undocumented` list. `task:manage_all` is explained
 * by what it does on screen (deleting other people's tasks and comments);
 * taking over an orphaned board, its other half, has no screen yet and is not
 * described.
 */
export const TASK_MANUAL = defineManualChapter({
  id: 'tasks',
  title: 'Tasks',
  part: 'sub-apps',
  summary: 'Boards of tasks in columns you choose: who is on what, and when it is due.',
  sections: [
    TASK_NEW_BOARD_SECTION,
    TASK_BOARD_SECTION,
    TASK_TASK_SECTION,
    TASK_MY_TASKS_SECTION,
    TASK_BOARD_SETTINGS_SECTION,
  ],
});
