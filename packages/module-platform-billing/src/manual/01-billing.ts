import { type ManualSection, md } from '@kwtech/module-kit';
import { PLATFORM_BILLING_FEATURE } from '../feature-keys.js';

/**
 * Administration → Billing: the organization's own Billing page, as its owner
 * and admins meet it (#311). What the plan is, what is due, renewing, the
 * payment details, and the bills, receipts and statement that come of it.
 *
 * Words people see are quoted exactly as `src/react/` prints them
 * (`billing-page.tsx`, `pending-request.tsx`, `billing-history.tsx`, the
 * headlines in `view/billing-view.ts`); change both together.
 */
export const PLATFORM_BILLING_BILLING_SECTION: ManualSection = {
  id: 'billing',
  title: 'Billing',
  summary: 'Your organization’s plan, what is due and when, renewing, paying, and the bills and receipts.',
  tutorials: [
    {
      id: 'read-your-billing',
      title: 'See where your plan stands',
      features: [PLATFORM_BILLING_FEATURE.read],
      screenshots: [
        {
          id: 'page',
          alt: 'The Billing page: the plan’s status at the top with its period, due date and credit, then the history.',
          path: '/organizations/:organizationId/billing',
        },
      ],
      body: md`
        The app is paid for per organization, a month at a time. **Billing** shows where your
        organization stands.

        1. Open **Billing** in the side bar, under your organization.
        2. Read the box at the top. Its heading says how the plan stands, for example
           **… is active**, **… is overdue: 5 days of access left** or **No paid plan**, and the lines
           under it say why, with every date.
        3. Beside it: the **Period** you are in, the day it is **Due**, and your **Credit**.

        ![The Billing page](shot:page)

        Payment is made **outside the app**: cash, e-wallet or bank transfer. You make a request here,
        pay, add your payment details, and our staff confirm the payment and apply the plan.

        **What happens around the due date**

        - **Renewing opens 7 days before the due date.** Before then **Renew** is off, and the page says
          the day it opens. You are reminded.
        - **After the due date there are a few days of grace**, set by us; the page counts them down. The
          organization keeps working while you renew and pay.
        - **Your payment details came in before grace ended?** The page says the plan **is held while we
          check your payment**: access lasts a little longer until we decide.
        - **Nothing paid by the end of grace?** The plan has **ended** and the organization goes back to
          the free plan. Nothing is deleted. **Billing** stays open, and **Renew to restore access**
          brings the plan back; the days used after the due date are charged on that renewal.

        Billing days are counted in **the billing time zone** our staff set, not your workspace’s or
        your device’s.

        **Common questions**

        - *What is credit?* Money held towards your next bills: months paid ahead, or what was left over
          from a plan change. A negative credit is owed, and is added to your next bill.
        - *The free plan: what is it?* What an organization has with no paid plan. Which sub-apps it
          includes is on **Compare plans** (see [Changing plan](/manual/administration/changing-plan)).
      `,
    },
    {
      id: 'renew',
      title: 'Renew the plan',
      features: [PLATFORM_BILLING_FEATURE.renew],
      body: md`
        1. On **Billing**, choose **Renew** (or **Renew to restore access** after the plan has ended).
        2. Under **Pay for**, choose **1 month**, **3 months**, **6 months** or **12 months**. The months
           after the first are kept as credit and pay each renewal after it.
        3. Read the price. The app works it out first and shows each line and **To pay**. If the renewal
           cannot be made, it says why and what to do instead, before you press anything.
        4. Choose **Request renewal**.

        The request now waits on the page. Pay it outside the app, then
        [add your payment details](#add-payment-details).

        **Renew** is off with its reason when renewing is not open yet, or when your role does not
        include it: *Your role does not include renewing. Ask the owner or an admin.*
      `,
    },
    {
      id: 'add-payment-details',
      title: 'Add your payment details',
      features: [PLATFORM_BILLING_FEATURE.enterPayment],
      body: md`
        A request waits under a heading such as **Renewal: waiting for approval**. It shows the **Bill**
        and **Where to pay**: the accounts we take payment in.

        1. Pay the amount under **To pay**, outside the app, into one of the accounts shown.
        2. Under **Your payment details**, fill in:
           - **Paid by**: **Cash**, **E-wallet** or **Bank transfer**.
           - **Amount paid**, as you sent it.
           - **Day paid**.
           - **Reference number**: required for e-wallet and bank transfer; copy it from the payment
             confirmation.
           - **Sent by**, if the name on the payment is not yours, and a **Note** if it helps.
        3. Choose **Save payment details**.

        **Nothing can be approved until you add how and when you paid.** Our staff check the details
        against what arrived and approve the request; the plan is then applied and a receipt issued.
        Made a mistake? Correct the fields and choose **Save new payment details**.

        **Withdraw request** (then **Withdraw it**) takes the request back: its bill is cancelled and
        nothing changes on your plan.
      `,
    },
    {
      id: 'bills-and-receipts',
      title: 'Find a bill or receipt',
      features: [PLATFORM_BILLING_FEATURE.read],
      body: md`
        Every request you ever made is under **History**, newest first.

        1. Narrow it with **Year** and **State**, or tick **Hide withdrawn and rejected**.
        2. Open a request. It lists its bills and receipts, and every step with the day it happened and
           the reason given, if any.
        3. Choose **Print** beside a bill or receipt. It opens as its own page; choose **Print** there to
           print it or save it as a PDF.

        A bill keeps what it said when it was issued, even if our details or prices change later.
      `,
    },
    {
      id: 'statement-of-account',
      title: 'Print a statement of account',
      features: [PLATFORM_BILLING_FEATURE.read],
      body: md`
        1. Under **History**, choose **Statement of account**. It opens on this month.
        2. Choose the days with **From** and **To**, then **Show**.
        3. Choose **Print**, or **Download CSV** for a spreadsheet.

        The statement lists everything billed, paid and credited in those days, with the **Credit
        balance** after each line. Cancelled bills and voided receipts are listed but count for nothing.
      `,
    },
  ],
};
