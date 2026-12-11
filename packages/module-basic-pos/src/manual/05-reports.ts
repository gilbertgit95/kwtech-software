import { type ManualSection, md } from '@kwtech/module-kit';
import { POS_FEATURE } from '../feature-keys.js';

/** Reports: the dashboard and the sales tables. Words quoted as `reports-section.tsx` and `view/reports.ts` print them. */
export const REPORTS_SECTION: ManualSection = {
  id: 'reports',
  title: 'Reports',
  summary: 'Sales, profit and what is still owed, by day, item, category, staff and hour.',
  tutorials: [
    {
      id: 'read-the-reports',
      title: 'Read the sales reports',
      features: [POS_FEATURE.reports],
      screenshots: [
        {
          id: 'dashboard',
          alt: 'The Reports tab, open on the dashboard.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'tab', name: 'Point of sale' } }, { click: { role: 'button', name: 'Reports' } }],
        },
      ],
      body: md`
        1. Open **Point of sale** and choose **Reports**.
        2. Choose the period: **Today**, **Yesterday**, **This week**, **Last week**, **Last 7 days**,
           **This month**, **Last month**, **Last 30 days**, **This year**, or **Custom**. The arrows step to the
           period before or after. Each figure is compared with the period before.
        3. Choose a report:
           - **Dashboard**: sales and orders over time, sales by hour, payment methods and the top 10 items.
             **Chart** or **Table** switches how it is drawn.
           - **Daily summary**: the day's takings, ready to **Print** at closing.
           - **By item**, **By category**: quantity, net sales, cost, profit and margin.
           - **By staff**: sales by who took payment.
           - **By hour**: the busy hours of the day.
           - **Outstanding**: unpaid orders (the customer owes the store) and change owed (the store owes the
             customer). Choose an order to open it.

        ![The Reports tab](shot:dashboard)

        **CSV** saves a table as a spreadsheet.

        **Which day a sale belongs to** follows the workspace's time zone, not your computer's: "today" starts at
        midnight where the store is. The time zone is shown under [Settings](/manual/pos/settings#store-settings).

        **Common questions**

        - *What are net sales?* What customers paid for the lines, after discounts and before refunds.
        - *Profit shows a dash.* An item sold has no cost entered. Add its **Cost (₱)** on Items.
      `,
    },
  ],
};
