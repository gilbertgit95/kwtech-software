import { type ManualSection, md } from '@kwtech/module-kit';
import { BOOKS_FEATURE } from '../feature-keys.js';

/** Overview: the books at a glance. Words quoted as `overview-section.tsx` and `view/overview.ts` print them. */
export const OVERVIEW_SECTION: ManualSection = {
  id: 'overview',
  title: 'Overview',
  summary: 'Cash on hand, profit not yet shared, what investors are owed, what is lent out, and profit by month.',
  tutorials: [
    {
      id: 'read-the-overview',
      title: 'Read the overview',
      features: [BOOKS_FEATURE.read],
      screenshots: [
        {
          id: 'page',
          alt: 'The Books overview: cash on hand, profit not yet shared, owed to investors and lent out.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'tab', name: 'Books' } }],
        },
      ],
      body: md`
        Open **Books** on the Apps page. It opens on **Overview**.

        ![The Books overview](shot:page)

        - **Cash on hand**: all the business's money, and how much is in **Cash**, **E-wallet** and **Bank**.
        - **Profit not yet shared**: profit made since the last time it was shared with the investors.
        - **Owed to investors**: profit shared with them and not yet paid out.
        - **Lent out**: money the business lent and has not had back.
        - **Investors**: each investor's capital, share, profit shared, paid out and still owed.
        - **Profit by month**: sales, cost of goods, expenses and profit for the last twelve months.
          **Bought to keep** (equipment and stock) is not an expense, so it is not in profit.

        A note at the top says when something needs doing: point-of-sale sales not brought in yet, or a place
        below zero. Its button takes you there.

        Months and days are the workspace's, in its time zone.

        **Common questions**

        - *Cash on hand is below zero.* More went out than the books say came in. Record the missing money in,
          or count it and record a count adjustment under [Money](/manual/books/money#record-money).
      `,
    },
  ],
};
