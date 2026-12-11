import { type ManualSection, md } from '@kwtech/module-kit';
import { PAYROLL_FEATURE } from '../feature-keys.js';

/**
 * Payroll's Pay runs tab (#311): a run from draft to paid, and fixing one
 * afterwards.
 *
 * ⚠ Split as the keys are: preparing, finalizing and paying can be three
 * people's jobs, so each is a tutorial of its own and names its own key.
 * Words are quoted as `runs-section.tsx` and `run-view.tsx` print them.
 */
export const PAYROLL_PAY_RUNS_SECTION: ManualSection = {
  id: 'pay-runs',
  title: 'Pay runs',
  summary:
    'Paying everybody of one frequency for one period: days and hours, additions and deductions, then finalize and pay.',
  tutorials: [
    {
      id: 'start-a-run',
      title: 'Start a pay run',
      features: [PAYROLL_FEATURE.prepare],
      body: md`
        A run pays everybody paid at one frequency for one period. Add your employees first (see
        [Employees](/manual/payroll/employees)).

        1. In Payroll, open **Pay runs** and choose **New run** (**Start the first run** the first time).
        2. Under **How often**, choose **Weekly**, **Twice a month** or **Monthly**.
        3. Under **Period**, check the dates. The app suggests the period after your last run; use the
           arrows to move to the previous or next period.
        4. Check who **will be on it**, then choose **Start run**.

        The periods are fixed: a weekly run covers seven days from the day set in
        [Settings](/manual/payroll/settings), twice a month is the 1st to the 15th and the 16th to the end
        of the month, and monthly is the calendar month. Days follow the **workspace's time zone**, so
        "today" is the shop's day wherever you open the app from.

        **Common questions**

        - *It says there is already a run for this period.* Each period has one run per frequency. Open it
          from the list, or choose another period.
        - *Somebody is missing from the run.* A person is left off a run for days they were already paid
          for on another run, and for days outside their first and last day.
      `,
    },
    {
      id: 'enter-days-and-hours',
      title: 'Enter days and hours',
      features: [PAYROLL_FEATURE.prepare],
      body: md`
        A draft run walks through three steps along its top: **Days & hours**, **Additions & deductions** and
        **Review & finalize**. The totals at the top change as you type.

        1. Open the run from **Pay runs**. It opens on **Days & hours**.
        2. For each person on a **Daily rate**, type the days worked: 10, or 10.5 for a half day.
        3. For each person on an **Hourly rate**, type the hours worked (40, 40.5 or 40:30) and any
           overtime hours. Overtime is paid at the rate set in [Settings](/manual/payroll/settings).
        4. A **Salary** needs nothing typed. If the person started or ended part-way through the period, the
           salary is shared out by calendar days. You can type a different **Base pay** by hand; the review
           shows that you did.

        To put somebody on the run who is not on it, choose them under **Add somebody to this run…** and
        choose **Add**. To take somebody off, use the button at the end of their row.

        **Somebody's pay settings changed since this run started?** A note says so: choose **Refresh rates**
        to use the new ones.

        Change the run's **Pay day** at the top if you pay on a different day.
      `,
    },
    {
      id: 'additions-and-deductions',
      title: 'Add bonuses and deductions',
      features: [PAYROLL_FEATURE.prepare],
      body: md`
        1. In the run, choose **Additions & deductions**. Each person has a card, with the lines that repeat
           on every payslip already on it.
        2. On a person's card, choose whether the line adds to pay or takes from pay.
        3. Type its name (SSS, PhilHealth, Pag-IBIG, Cash advance, Bonus and the usual others are offered as
           you type) and the amount in pesos.
        4. Choose **Add**. The card's **Net pay** changes at once.

        A line added here is for this payslip only. To remove one, use the button beside it.
      `,
    },
    {
      id: 'review-and-finalize',
      title: 'Review and finalize a run',
      features: [PAYROLL_FEATURE.finalize],
      body: md`
        Finalizing freezes the numbers, so the payslips can be printed and paid.

        1. In the run, choose **Review & finalize**.
        2. Read the notes at the top. A red one stops the run from being finalized: usually somebody whose
           net pay would be below zero. Lower a deduction; the rest can go on the next run. Yellow ones are
           worth a look: nobody's days entered, rates that changed, a salary shared out or set by hand.
        3. Check the table of every payslip.
        4. Choose **Finalize run**, then **Finalize**.

        Want to check on paper first? **Print draft** prints the payslips marked DRAFT.

        Not allowed to finalize? The page says that somebody with "Finalize payroll" freezes the run when it
        is ready. Preparing and finalizing are kept apart on purpose, so one person types the numbers and
        another signs them off.
      `,
    },
    {
      id: 'mark-a-run-paid',
      title: 'Mark a run paid',
      features: [PAYROLL_FEATURE.pay],
      body: md`
        Once the money has moved, record it.

        1. Open the finalized run. Under **Pay**, choose where the money came from: **Cash**, **E-wallet**
           or **Bank**.
        2. Set the **Pay day**: the day it was paid. It cannot be in the future.
        3. Choose **Mark paid**, check the amount, and confirm with **Mark paid**.

        When the workspace has the books sub-app, marking a run paid records its net pay there as payroll,
        taken from that cash on hand. Each person on the run is told that their payslip is ready.

        **Common questions**

        - *The run says **Not in the books**.* The books did not get it. Choose **Post to books** on the run
          to send it again.
        - *It says **Books not connected**.* The books were not there when it was paid. When they are,
          **Post to books** records it.
      `,
    },
    {
      id: 'print-payslips',
      title: 'Print payslips',
      features: [PAYROLL_FEATURE.view],
      body: md`
        1. Open the run from **Pay runs**.
        2. Choose **Print payslips** for everybody's, or, on **Review & finalize** or a finalized run, the
           print button on one person's row for theirs alone.

        A draft prints as **Print draft**, with DRAFT on each payslip, so a draft is never mistaken for the
        real thing. Each person can also print their own from [My payslips](/manual/payroll/my-payslips).
      `,
    },
    {
      id: 'fix-a-run',
      title: 'Reopen, correct or void a run',
      features: [PAYROLL_FEATURE.finalize],
      body: md`
        A finalized run is never edited in place. Open it and choose one of:

        - **Reopen**: only before it is paid. It goes back to a draft so the numbers can change, and is
          marked **Reopened**. Payslips already printed may then differ.
        - **Correct**: the run is voided and copied into a new draft with every payslip and line, so you fix
          only what was wrong. Type **Why**, then choose **Void and copy**.
        - **Void**: the run stays for the record but counts in no total, and its payslips stop counting as
          paid. Type **Why**, then choose **Void run**.

        The reason is kept with the run, for whoever looks later. Voiding a paid run also undoes its entry
        in the books.
      `,
    },
  ],
};
