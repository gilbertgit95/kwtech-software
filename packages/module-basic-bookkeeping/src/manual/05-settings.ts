import { type ManualSection, md } from '@kwtech/module-kit';
import { BOOKS_FEATURE } from '../feature-keys.js';

/** Settings: how profit is shared, and reading the point of sale. Words quoted as `settings-section.tsx` prints them. */
export const SETTINGS_SECTION: ManualSection = {
  id: 'settings',
  title: 'Settings',
  summary: 'How profit is shared, and whether sales come in from the point of sale.',
  tutorials: [
    {
      id: 'how-profit-is-shared',
      title: 'Choose how profit is shared',
      features: [BOOKS_FEATURE.manageInvestors],
      screenshots: [
        {
          id: 'page',
          alt: 'The Books settings: how profit is shared, and sales from the point of sale.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'tab', name: 'Books' } }, { click: { role: 'button', name: 'Settings' } }],
        },
      ],
      body: md`
        1. Open **Books** and choose **Settings**.
        2. Under **How profit is shared**, choose **By capital put in** or **By an agreed percentage**. By
           agreement, every current investor needs an agreed share, adding up to 100%.
        3. Choose **Save settings**.

        ![The Books settings](shot:page)

        A change applies to the next profit share, not to past ones.
      `,
    },
    {
      id: 'pos-sales',
      title: 'Read sales from the point of sale',
      features: [BOOKS_FEATURE.manageInvestors],
      body: md`
        With the point of sale in the same workspace, the books can bring its sales in rather than have them typed.

        1. On **Settings**, under **Sales from the point of sale**, tick
           **Bring sales in from the point of sale**.
        2. Choose the **First day to bring in**. Sales before it are not brought in: record what the business had
           then as an opening balance.
        3. Choose **Save settings**.

        Then bring the sales in from **Overview** or **Money**. See
        [Bring in the point of sale’s sales](/manual/books/money#bring-in-pos-sales).

        Without a point of sale in the workspace, sales are recorded by hand under **Money**.
      `,
    },
  ],
};
