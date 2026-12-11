import { type ManualSection, md } from '@kwtech/module-kit';
import { TASK_FEATURE } from '../feature-keys.js';

/**
 * Board: a board's columns and cards, the List view, and the filters
 * (`components/board-view.tsx`, `components/list-view.tsx`, the header of
 * `task-app.tsx`). Named after the **Board** / **List** switch.
 *
 * The picture adds one task to the board made in "New board" and opens it, so
 * the Task section can describe the panel the reader has just seen.
 *
 * Words people see are quoted exactly as the screens print them; change both
 * together.
 */
export const TASK_BOARD_SECTION: ManualSection = {
  id: 'board',
  title: 'Board',
  summary: 'A board of tasks in columns: adding tasks, moving them along, and finding them again.',
  tutorials: [
    {
      id: 'add-a-task',
      title: 'Add a task',
      features: [TASK_FEATURE.write],
      screenshots: [
        {
          id: 'board',
          alt: 'The Shop opening board with a task in To do, open in the panel beside the board.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [
            { click: { role: 'tab', name: 'Tasks' } },
            { click: { role: 'button', name: 'Add a task' } },
            { fill: { role: 'textbox', name: 'New task in To do' }, value: 'Order receipt paper' },
            { press: 'Enter' },
            { click: { text: 'Order receipt paper' } },
            { waitFor: { role: 'button', name: 'Close task' } },
          ],
        },
      ],
      body: md`
        1. Choose the board at the top.
        2. Under a column, choose **Add a task**.
        3. Type the title and press **Enter**. The box stays open for the next one; press **Esc** when
           you are done.
        4. Choose a card to open the task beside the board, and fill in the rest (see
           [Task](/manual/tasks/task)).

        ![A board with a task open](shot:board)
      `,
    },
    {
      id: 'move-a-task',
      title: 'Move a task along',
      features: [TASK_FEATURE.write],
      body: md`
        Drag a card to another place in its column, or to another column. With the keyboard, select the
        card and press **Ctrl+Shift** and an arrow key.

        Everyone on the board sees the same order. A task moved into a **Done** column counts as finished
        and is crossed out.

        The board's owner can also change columns right on the board: the **…** on a column's heading
        has **Rename**, **Mark as done**, **Move left**, **Move right** and **Remove…**, and
        **Add column** sits after the last column.
      `,
    },
    {
      id: 'find-tasks',
      title: 'Find tasks: the List view and the filters',
      features: [TASK_FEATURE.read],
      body: md`
        Above the board:

        - **Board** and **List** switch between columns side by side and one list per column. In the
          list, **Sort by** **Board order**, **Due date**, **Scheduled date** or **Priority**.
        - **Search tasks** finds tasks by their words.
        - **Any label** and **Any priority** show only tasks with that label or priority.
        - **Assigned to me** shows only your tasks.
        - **Archived tasks** shows the tasks archived on this board, to restore them.

        The app remembers your last board and view.

        What a card shows: its labels, priority (unless Normal), the scheduled day, **Due** with the
        date (**Overdue** in red once it has passed), the checklist ticked so far, comments, and who is
        assigned. Due today or within a few days is marked before it is late. "Today" and "overdue"
        follow the workspace's time zone, so they are the same for everybody here.
      `,
    },
    {
      id: 'archived-boards',
      title: 'See archived boards',
      features: [TASK_FEATURE.read],
      body: md`
        Choose **Archived boards** at the top right. **Choose a board…** then lists the archived boards
        instead. An archived board is read-only until its owner restores it in
        [Board settings](/manual/tasks/board-settings).
      `,
    },
  ],
};
