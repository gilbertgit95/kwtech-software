import { type ManualSection, md } from '@kwtech/module-kit';
import { PAYROLL_FEATURE } from '../feature-keys.js';

/** Payroll's Summary tab (#311): the pay over a range, added up. Words as `summary-section.tsx` prints them. */
export const PAYROLL_SUMMARY_SECTION: ManualSection = {
  id: 'summary',
  title: 'Summary',
  summary: 'What payroll came to over a month or a year, by employee or by run, and as a spreadsheet.',
  tutorials: [
    {
      id: 'see-the-totals',
      title: 'See the totals for a month or a year',
      features: [PAYROLL_FEATURE.view],
      screenshots: [
        {
          id: 'tab',
          alt: 'The Summary tab, with the range choices and the totals.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'tab', name: 'Payroll' } }, { click: { role: 'button', name: 'Summary' } }],
        },
      ],
      body: md`
        1. In Payroll, open **Summary**.
        2. Choose a range: **This month**, **Last month**, **This year**, **Last year**, or **Custom** for
           your own dates.
        3. Read **Gross**, **Additions**, **Deductions** and **Net pay** for the range.
        4. Under **Show**, choose **By employee** or **By run**.
        5. **Export CSV** saves the summary as a file a spreadsheet opens.

        Runs are counted by their pay day, in the **workspace's time zone**. Only finalized and paid runs
        count: drafts and voided runs never do. A finalized run not paid yet is marked **Not paid yet**.
      `,
    },
  ],
};
