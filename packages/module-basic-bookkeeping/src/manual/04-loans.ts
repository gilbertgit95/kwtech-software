import { type ManualSection, md } from '@kwtech/module-kit';
import { BOOKS_FEATURE } from '../feature-keys.js';

/** Loans: money the business lent, and its repayments. Words quoted as `loans-section.tsx` prints them. */
export const LOANS_SECTION: ManualSection = {
  id: 'loans',
  title: 'Loans',
  summary: 'Money the business lent, who owes what, and recording repayments.',
  tutorials: [
    {
      id: 'lend-money',
      title: 'Lend money and record repayments',
      features: [BOOKS_FEATURE.record],
      screenshots: [
        {
          id: 'list',
          alt: 'The Loans tab, with Lend money and the Loans and By borrower views.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'tab', name: 'Books' } }, { click: { role: 'button', name: 'Loans' } }],
        },
      ],
      body: md`
        **Lend money:**

        1. Open **Books** and choose **Loans**, then **Lend money**.
        2. Pick the **Borrower** from the CRM, as themselves or at their company, or add them.
        3. Type the **Amount (₱)**, choose where it was **Paid from**, and add a note if you like: what it is for,
           or when they will pay it back.
        4. Choose **Lend**.

        ![The Loans tab](shot:list)

        **They pay some back:** open the loan and choose **Record repayment**. **Lend more** adds to the same loan.

        **Loans** lists each loan, and **By borrower** adds up each person's loans: **Total lent**, **Repaid** and
        **Still owing**. A loan paid in full shows **Paid**.
      `,
    },
  ],
};
