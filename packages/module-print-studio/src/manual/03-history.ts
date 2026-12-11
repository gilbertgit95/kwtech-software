import { type ManualSection, md } from '@kwtech/module-kit';
import { STUDIO_FEATURE } from '../feature-keys.js';

/** The Print studio's History tab (#311). Words as `history-section.tsx` prints them. */
export const STUDIO_HISTORY_SECTION: ManualSection = {
  id: 'history',
  title: 'History',
  summary: 'What was downloaded or printed, day by day.',
  tutorials: [
    {
      id: 'see-your-history',
      title: 'See what you printed',
      features: [STUDIO_FEATURE.read],
      screenshots: [
        {
          id: 'tab',
          alt: 'The History tab, before anything was printed.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'tab', name: 'Print Studio' } }, { click: { role: 'button', name: 'History' } }],
        },
      ],
      body: md`
        Open **History** in Print Studio. Each result you download or print is listed, grouped by day in the
        **workspace's time zone**, with its layout, its sheets, copies and paper, and the names of the files.
        **Show earlier** reads further back.

        Files are never kept, only their names. "Sent to print" means the print window was opened, not that
        paper came out.
      `,
    },
    {
      id: 'see-everyones-history',
      title: "See everyone's history",
      features: [STUDIO_FEATURE.manageAll],
      body: md`
        Whoever manages the studio for the workspace sees a choice at the top of **History**: **Mine** or
        **Everyone’s**. Choose **Everyone’s** to see who printed what.
      `,
    },
  ],
};
