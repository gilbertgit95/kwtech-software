import { type ManualSection, md } from '@kwtech/module-kit';
import { TASK_FEATURE } from '../feature-keys.js';

/**
 * My tasks: everything assigned to the viewer, on every board they can open,
 * grouped by day (`MyTasksView` in `components/list-view.tsx`), and the
 * "All my tasks" chip that opens it (`AttentionChip` in `task-app.tsx`).
 *
 * Words people see are quoted exactly as the screens print them; change both
 * together.
 */
export const TASK_MY_TASKS_SECTION: ManualSection = {
  id: 'my-tasks',
  title: 'My tasks',
  summary: 'Everything assigned to you, on every board, sorted by when it is due.',
  tutorials: [
    {
      id: 'see-your-tasks',
      title: 'See what is on your plate',
      features: [TASK_FEATURE.read],
      body: md`
        Choose **My tasks** in **Choose a board…**. It lists the tasks assigned to you on every board you
        can open, in **Overdue**, **Today**, **This week**, **Later** and **No date**. Each card shows
        which board it is on; choose one to open it.

        When something needs attention, **All my tasks** appears at the top right with how many are
        overdue, due today, and due soon (in the next 3 days). It counts every board in the workspace,
        not just the one on screen. Choose it to open My tasks.

        "Today" is the workspace's day, in its time zone, the same for everybody here.
      `,
    },
  ],
};
