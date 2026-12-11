import { type ManualSection, md } from '@kwtech/module-kit';
import { PAYROLL_FEATURE } from '../feature-keys.js';

/**
 * My payslips (#289, #311): a person's own pay from every workspace of the
 * organization. The one payroll page that is not on the Apps page, so its
 * picture opens the route directly. Words as `my-payslips-page.tsx` prints them.
 */
export const PAYROLL_MY_PAYSLIPS_SECTION: ManualSection = {
  id: 'my-payslips',
  title: 'My payslips',
  summary: 'Your own payslips, from every branch you were paid in, to read and print.',
  tutorials: [
    {
      id: 'see-your-payslips',
      title: 'See and print your payslips',
      features: [PAYROLL_FEATURE.viewOwn],
      screenshots: [
        {
          id: 'page',
          alt: 'The My payslips page, before any payslip.',
          path: '/organizations/:organizationId/my-payslips',
        },
      ],
      body: md`
        1. Open **My payslips** in the side bar, under the organization.
        2. Your payslips are listed by year, newest first, with what you were paid that year.
        3. Choose one to see it exactly as it prints, then **Print** for a paper copy. **All payslips** goes
           back to the list.

        Only you see your payslips here, never anybody else's, and you need no role in the workspace that
        paid you. When a run you are on is paid, a notification tells you your payslip is ready.

        **Common questions**

        - *A payslip is missing.* A payslip appears once a run you are on is finalized; drafts never show.
          If one is still missing, ask whoever runs payroll to check that your CRM contact is linked to your
          account.
        - *Only recent ones are listed.* Older payslips are kept: ask whoever runs payroll for them.
      `,
    },
  ],
};
