import { type ManualSection, md } from '@kwtech/module-kit';
import { TASK_FEATURE } from '../feature-keys.js';

/**
 * Board settings: the owner's dialog for a board's name, who can open it, its
 * columns, and archiving or deleting it (`components/board-settings.tsx`).
 *
 * Words people see are quoted exactly as the screens print them; change both
 * together.
 */
export const TASK_BOARD_SETTINGS_SECTION: ManualSection = {
  id: 'board-settings',
  title: 'Board settings',
  summary: 'For a board you own: rename it, share it or make it private, change its columns, archive or delete it.',
  tutorials: [
    {
      id: 'change-a-board',
      title: 'Change a board',
      features: [TASK_FEATURE.createBoards],
      screenshots: [
        {
          id: 'dialog',
          alt: 'The Board settings dialog: Name, Who can open it, Columns, and Archive board.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'tab', name: 'Tasks' } }, { click: { role: 'button', name: 'Board settings' } }],
          clip: { role: 'dialog', name: 'Board settings' },
        },
      ],
      body: md`
        Only a board's owner sees the gear button, **Board settings**, beside the board's name.

        - **Name**: type a new one and choose **Rename**.
        - **Who can open it**: **Everyone in this workspace** or **Only me**. Making a shared board
          private removes the other people assigned on it (the app asks first, with
          **Make private**); their comments stay.
        - **Columns**: rename a column in place, tick **Done** where finished work goes, move it with the
          arrows, add one with **Add**. Removing a column that holds tasks asks where to move them.

        Every change saves as you make it, except a new name, which saves when you choose **Rename**.

        ![Board settings](shot:dialog)
      `,
    },
    {
      id: 'archive-a-board',
      title: 'Archive or delete a board',
      features: [TASK_FEATURE.createBoards],
      body: md`
        - **Archive board** hides the board and keeps everything on it, read-only. Find it under
          **Archived boards**.
        - On an archived board, **Board settings** has **Restore board** and **Delete forever**, which
          deletes the board, its columns, and every task, checklist and comment on it. It cannot be
          undone.

        **Common questions**

        - *What happens to a board when its owner leaves?* It stays, and its owner's private boards stay
          private. Nobody else can open a private board, whatever their role.
      `,
    },
  ],
};
