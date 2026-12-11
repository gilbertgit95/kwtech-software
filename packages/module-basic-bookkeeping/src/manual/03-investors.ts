import { type ManualSection, md } from '@kwtech/module-kit';
import { BOOKS_FEATURE } from '../feature-keys.js';

/**
 * Investors: the owners' money, and sharing profit. Words quoted as
 * `investors-section.tsx` and `dialogs.tsx` print them.
 */
export const INVESTORS_SECTION: ManualSection = {
  id: 'investors',
  title: 'Investors',
  summary: 'Who put money in, sharing the profit, paying it out, and giving capital back.',
  tutorials: [
    {
      id: 'add-an-investor',
      title: 'Add an investor',
      features: [BOOKS_FEATURE.manageInvestors],
      screenshots: [
        {
          id: 'list',
          alt: 'The Investors tab, with Share profit and Add investor.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'tab', name: 'Books' } }, { click: { role: 'button', name: 'Investors' } }],
        },
      ],
      body: md`
        1. Open **Books** and choose **Investors**, then **Add investor**.
        2. Under **Who**, pick the person from the CRM, as themselves or at their company, or add them.
        3. If profit is shared by an agreed percentage, type their **Agreed share (%)**.
        4. Choose **Add investor**.

        ![The Investors tab](shot:list)

        Then record the money they put in: open the investor and choose **Capital in**.

        Choose an investor to see their **Capital in the business**, **Share of profit** and what is
        **Still owed**, and their **Statement**: every amount put in, shared and paid back.
      `,
    },
    {
      id: 'share-profit',
      title: 'Share the profit',
      features: [BOOKS_FEATURE.manageInvestors],
      body: md`
        Sharing works out each investor's part of the profit made since the last share, and records what they
        are owed. No money moves yet.

        1. Bring in the point of sale's sales first, if the books read them.
        2. On **Investors**, choose **Share profit**.
        3. Choose the last day to share under **Share profit through**.
        4. To keep some profit in the business, type it under **Keep in the business (₱)**. Otherwise type 0.
        5. Check the **Sales**, **Cost of goods**, **Expenses**, what is **Kept** and what is **To share**, and
           what each investor **Gets**. Choose **Share profit**.

        Only the latest share can be voided: **Void** on it, under **Profit shared**.
      `,
    },
    {
      id: 'pay-out-and-capital',
      title: 'Pay out, give capital back, reinvest',
      features: [BOOKS_FEATURE.manageInvestors],
      body: md`
        Open the investor, then:

        - **Pay out**: pay them from the profit they are owed. Tick the advance box to pay ahead of profit: it
          leaves them owing, and comes off their next share.
        - **Capital in**: more money they put into the business. It raises their capital and, when profit is
          shared by capital, their share.
        - **Return capital**: part of what they put in, given back. It lowers their capital.
        - **Reinvest**: profit they are owed, left in the business as capital. No money moves.

        Each asks the amount and where the money came from or went: **Cash**, **E-wallet** or **Bank**.

        **Mark as former** when somebody stops being an investor. They keep their history, and a former investor
        can still be paid what they are owed. **Restore as investor** brings them back.
      `,
    },
  ],
};
