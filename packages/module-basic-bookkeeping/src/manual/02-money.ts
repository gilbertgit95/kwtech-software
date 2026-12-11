import { type ManualSection, md } from '@kwtech/module-kit';
import { BOOKS_FEATURE } from '../feature-keys.js';

/**
 * Money: every entry, and recording the day's money in and out. Words quoted
 * as `money-section.tsx`, `dialogs.tsx` and `view/labels.ts` print them.
 */
export const MONEY_SECTION: ManualSection = {
  id: 'money',
  title: 'Money',
  summary: 'Recording money in and out, bringing in the point of sale’s sales, and voiding a mistake.',
  tutorials: [
    {
      id: 'record-money',
      title: 'Record money in or out',
      features: [BOOKS_FEATURE.record],
      screenshots: [
        {
          id: 'form',
          alt: 'The Record money form.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [
            { click: { role: 'tab', name: 'Books' } },
            { click: { role: 'button', name: 'Money' } },
            { click: { role: 'button', name: 'Record money' } },
          ],
          clip: { role: 'dialog', name: 'Record money' },
        },
      ],
      body: md`
        1. Open **Books** and choose **Money**, then **Record money**.
        2. Under **What happened**, choose what it was:
           - Money in: **Sales** recorded by hand, **Loan repayment**, **Count adjustment (more)**.
           - Money out: **Expense** (rent, power, wages, supplies), **Purchase** (equipment and stock, which last
             and are not an expense), **Refund**, **Count adjustment (less)**.
           - **Transfer**: money moved between places, such as cash deposited at the bank.
        3. Type the **Amount (₱)** and choose where the money was: **Cash**, **E-wallet** or **Bank**. A transfer
           also asks where it went (**To**).
        4. Say what it was **For**, if asked, check the **Date**, and add a note or a receipt number if you like.
        5. Choose **Record**.

        ![The Record money form](shot:form)

        **Starting the books?** Record what the business has now as a **Count adjustment (more)**, with the reason
        "Opening balance", once for each place.

        **Common questions**

        - *Where are capital and payouts?* They are the investors' money, recorded on
          [Investors](/manual/books/investors), and offered here only to whoever manages investors.
        - *Where are loans?* Lending is on [Loans](/manual/books/loans). A repayment can be recorded here or there.
      `,
    },
    {
      id: 'find-an-entry',
      title: 'Find an entry',
      features: [BOOKS_FEATURE.read],
      body: md`
        1. On **Money**, choose the period: **This month**, **Last month**, **Last 7 days**, **Last 30 days**,
           **This year**, or your own first and last day. The days are the workspace's, in its time zone.
        2. Search, or filter by **Kind**, **Place** and **Direction**.

        The figures above the list say what was **Brought forward**, the **Money in**, the **Money out**, and the
        **Cash on hand** after the period. **Clear filters** shows everything again.
      `,
    },
    {
      id: 'bring-in-pos-sales',
      title: 'Bring in the point of sale’s sales',
      features: [BOOKS_FEATURE.record],
      body: md`
        When the books read the point of sale (see [Settings](/manual/books/settings#pos-sales)), its takings are
        brought in a few days at a time rather than typed.

        1. Choose **Bring in sales**, on **Overview** or **Money**.
        2. Choose the last day to bring in under **Through**.
        3. Check the **Cash**, **E-wallet**, **Bank (cards)**, **Orders** and **Cost of goods**, and choose
           **Bring them in**.

        Profit waits until each day's sales are in, so bring them in before sharing profit. A day is the
        workspace's day, in its time zone, as in the point of sale's reports.
      `,
    },
    {
      id: 'void-an-entry',
      title: 'Void a mistake',
      features: [BOOKS_FEATURE.record],
      body: md`
        Nothing in the books is deleted. A wrong entry is voided:

        1. On **Money**, choose **Void** on the entry's row.
        2. Say **Why**, in one line, and choose **Void**.

        It stays in the books, struck through, with your reason, and counts for nothing. Record it again if it
        was wrong. Voiding brought-in point-of-sale sales voids the whole batch, so those days can be brought in
        again. Voiding an investor's entry also takes the right to manage investors.
      `,
    },
  ],
};
