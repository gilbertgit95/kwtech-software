import { type ManualSection, md } from '@kwtech/module-kit';
import { STOCK_FEATURE } from '../feature-keys.js';

/** Stock takes: counting the shelf to correct the records. Words quoted as `takes-section.tsx` prints them. */
export const STOCK_TAKES_SECTION: ManualSection = {
  id: 'stock-takes',
  title: 'Stock takes',
  summary: 'Counting the shelf, and correcting what the records say to what you counted.',
  tutorials: [
    {
      id: 'count-the-shelf',
      title: 'Count the shelf',
      features: [STOCK_FEATURE.manage],
      screenshots: [
        {
          id: 'page',
          alt: 'The Stock takes tab, with Start a stock take and the past counts.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'tab', name: 'Stock' } }, { click: { role: 'button', name: 'Stock takes' } }],
        },
      ],
      body: md`
        Sales can go on while you count.

        1. Open **Stock** and choose **Stock takes**, then **Start a stock take**.
        2. Tick the categories to count, or none for everything. Add a **Note** ("month end") if you like, and
           choose **Start counting**.
        3. Type what you count beside each item. You can stop and come back: **Continue counting** opens the
           sheet again.
        4. Choose **Confirm** when done, then **Confirm counts**.

        ![The Stock takes tab](shot:page)

        Every counted line that differs from what is on hand is corrected to what you counted. It cannot be undone:
        a wrong count is fixed with another stock take or an adjustment. Lines left blank are not changed.

        **Abandon** drops the sheet without changing any stock. It is kept under **Past counts**, marked
        **Abandoned**.
      `,
    },
  ],
};
