import { type ManualSection, md } from '@kwtech/module-kit';
import { PLATFORM_BILLING_FEATURE } from '../feature-keys.js';

/**
 * Administration → Billing approvals: the PLATFORM's side of billing, for the
 * people who run the app — the queue of requests, approving, voiding, every
 * organization's standing, the reports and the settings (#311).
 *
 * ⚠ NOT PICTURED. Every page here is app level (`/admin/billing…`), and the
 * screenshots are taken as the demo organization's owner, who is not platform
 * staff and would be refused. Explained in words only.
 *
 * Words people see are quoted exactly as `src/react/pages/admin-*.tsx` and
 * `view/admin-tabs.ts` print them; change both together.
 */
export const PLATFORM_BILLING_APPROVALS_SECTION: ManualSection = {
  id: 'billing-approvals',
  title: 'Billing approvals',
  summary: 'For the people who run the app: approving organizations’ requests, reports, and billing settings.',
  tutorials: [
    {
      id: 'the-billing-queue',
      title: 'Find the requests waiting',
      features: [PLATFORM_BILLING_FEATURE.queueRead],
      body: md`
        This part is for the app’s own staff, not a shop: the people who confirm that an organization has
        paid.

        1. Open **Billing** in the side bar, under **Administration**. It opens on the **Queue** tab, the
           **Billing queue**; **Organizations**, **Reports** and **Settings** are the tabs beside it.
        2. **Waiting** lists every organization’s requests waiting for a decision. Each says **Ready to
           check** (payment details are in) or **Waiting for payment details**, its bill, and how many
           checks to read.
        3. **Decided** lists the requests already approved, rejected or withdrawn, newest first.

        Open a request to see its **Checks**, its **Bill**, the **Payment details from the organization**
        and its **Timeline**. The checks flag what to look at (an amount that does not match the bill, a
        reference used before); they never decide for you.
      `,
    },
    {
      id: 'approve-a-request',
      title: 'Approve, reject, or keep as credit',
      features: [PLATFORM_BILLING_FEATURE.approve],
      body: md`
        Approve a request only once the money has actually arrived.

        1. Open the request from the **Billing queue**.
        2. Under **Decide**, confirm the payment as it arrived: **Paid by**, **Amount received**,
           **Day received** and **Reference number**. They start from the organization’s own details.
        3. Choose one:
           - **Approve**: the plan is applied, the bill marked paid and a receipt issued.
           - **Reject**: give a reason, then **Reject it**. The bill is cancelled, nothing changes, and the
             organization reads your reason in its history.
           - **Close as credit**: the money is recorded and added to the organization’s credit, but the plan
             does not change and the bill is cancelled. Use it when a payment arrived but the request
             should not go ahead.

        If the organization changes its payment details while you are deciding, you are asked to review
        them again before approving.

        Without the right role the page says *Deciding requests needs the billing approver role.*
      `,
    },
    {
      id: 'void-an-approval',
      title: 'Undo a mistaken approval',
      features: [PLATFORM_BILLING_FEATURE.void],
      body: md`
        1. Open the approved request.
        2. Under **Reverse this approval**, choose **Void this approval**.
        3. Give the reason and choose **Void it**.

        The receipt then reads **VOID**, the bill is unpaid again, its credit is reversed and the
        organization’s subscription goes back to what it was. Only an organization’s latest approval can
        be voided.
      `,
    },
    {
      id: 'organizations-and-reports',
      title: 'See every organization, and the reports',
      features: [PLATFORM_BILLING_FEATURE.queueRead],
      body: md`
        - **Organizations** shows where every organization stands today and the credit it holds or owes.
          Narrow it with **All**, **Needs attention**, **Overdue**, **Expired**, **Credit or owed** or
          **Request waiting**.
        - **Reports** shows what was **Collected** over the days you choose with **From** and **To**
          (then **Show**): by month, by day and per plan, with **Credit held for organizations**,
          **Owed to us** and how many **Need attention**. **Download CSV** or **Print** it.

        Money is counted on the day its receipt was issued, in the billing time zone, so a closed month
        never changes. A voided receipt is never counted.
      `,
    },
    {
      id: 'billing-settings',
      title: 'Change the billing settings and prices',
      features: [PLATFORM_BILLING_FEATURE.manageSettings],
      body: md`
        1. Open the **Settings** tab.
        2. Under **Settings**, set:
           - **Currency** and **Time zone**: every billing day is counted in this time zone. Both are fixed
             once bills have been issued.
           - **Grace days**: the days after a period ends before access stops.
           - **Issuer name** and **Issuer details**: printed at the top of every bill and receipt.
           - **Where organizations pay**: one line per account, with its method, a label and the account
             name and number. **Add an account** adds one. With none, organizations see only cash.
        3. Choose **Save settings**.

        **Plan prices:** pick the **Plan**, type its **Monthly price** and the day it applies **From**, then
        choose **Set price**. A plan with no price cannot be subscribed to. A new price applies to bills
        issued from its day on.

        A bill or receipt keeps what it said when it was issued: a change here reaches only documents
        issued after it. Anybody who can see the billing pages can read the settings; changing them needs
        its own permission.
      `,
    },
  ],
};
