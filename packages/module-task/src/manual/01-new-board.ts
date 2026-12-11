import { type ManualSection, md } from '@kwtech/module-kit';
import { TASK_FEATURE } from '../feature-keys.js';

/**
 * New board: making a board, private or shared, with its own columns
 * (`components/board-form.tsx`, and the empty state in `task-app.tsx`).
 *
 * FIRST, because the pictures run in book order in one session: the board made
 * here ("Shop opening") is the one every later picture in the chapter shows.
 *
 * Words people see are quoted exactly as the screens print them; change both
 * together.
 */
export const TASK_NEW_BOARD_SECTION: ManualSection = {
  id: 'new-board',
  title: 'New board',
  summary: 'Making a board for your tasks: its name, who can open it, and its columns.',
  tutorials: [
    {
      id: 'open-tasks',
      title: 'Open Tasks',
      features: [TASK_FEATURE.read],
      body: md`
        Open **Tasks** on the Apps page. At the top, **Choose a board…** lists **My tasks**, then
        **My boards**, then the boards **Shared with me**. A lock marks a private board.

        Tasks opens on the board you had last. With no boards yet it says **No boards yet**, and why.

        **Common questions**

        - *It says I can see tasks but not work on them.* Your role, or your organization's plan, lets
          you read tasks only. Ask the workspace's admin.
        - *It says "Not live".* Other people's changes show when you reload.
      `,
    },
    {
      id: 'create-a-board',
      title: 'Create a board',
      features: [TASK_FEATURE.createBoards],
      screenshots: [
        {
          id: 'form',
          alt: 'The New board form: Name, Who can open it, and the columns To do, Doing and Done.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [
            { click: { role: 'tab', name: 'Tasks' } },
            { click: { role: 'button', name: 'New board' } },
            { fill: { role: 'textbox', name: 'Name' }, value: 'Shop opening' },
          ],
          clip: { role: 'dialog', name: 'New board' },
        },
        {
          // Saves the board, so the Board and Board settings pictures after it have one to show.
          id: 'created',
          alt: 'The new board, Shop opening, with its To do, Doing and Done columns.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [
            { click: { role: 'tab', name: 'Tasks' } },
            { click: { role: 'button', name: 'New board' } },
            { fill: { role: 'textbox', name: 'Name' }, value: 'Shop opening' },
            { click: { role: 'button', name: 'Create board' } },
            { waitFor: { role: 'button', name: 'Board settings' } },
          ],
        },
      ],
      body: md`
        1. In **Tasks**, choose **New board** (or **Create a board** when there are none yet).
        2. Type a **Name**.
        3. Under **Who can open it**, choose:
           - **Everyone in this workspace**: anyone who uses tasks here can see and work on it.
           - **Only me**: a private board. Nobody else can see it, admins included.
        4. Check the **Columns**. A board starts with To do, Doing and Done. Rename them, move them with
           the arrows, remove them with ×, or choose **Add column**. **Start blank** leaves one column.
        5. Tick **Done** on the column, or columns, where finished work goes.
        6. Choose **Create board**.

        ![The New board form](shot:form)

        ![The new board](shot:created)

        A task in a **Done** column counts as finished. You can change all of this later in
        [Board settings](/manual/tasks/board-settings).

        **Common questions**

        - *Can an admin open my private board?* No. Nobody but you can, whatever their role.
        - *I do not see New board.* Your role, or your organization's plan, does not include creating
          boards. You can still work on boards shared with you.
      `,
    },
  ],
};
