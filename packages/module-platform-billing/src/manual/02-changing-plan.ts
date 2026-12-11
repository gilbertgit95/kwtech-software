import { type ManualSection, md } from '@kwtech/module-kit';
import { PLATFORM_BILLING_FEATURE } from '../feature-keys.js';

/**
 * Administration → Changing plan: comparing the plans, and the owner's acts on
 * the Billing page — choosing, changing, replacing and cancelling the plan,
 * and renewing from credit (#311).
 *
 * ⚠ Choosing the plan is the OWNER's (PLATFORM-BILLING-PLAN D8); the page says
 * so on the button when somebody else opens it, and so does this section.
 *
 * Words people see are quoted exactly as `src/react/` prints them
 * (`billing-page.tsx`, `plan-request.tsx`, `billing-plans-page.tsx`); change
 * both together.
 */
export const PLATFORM_BILLING_CHANGING_PLAN_SECTION: ManualSection = {
  id: 'changing-plan',
  title: 'Changing plan',
  summary: 'Comparing the plans, choosing or changing one, renewing from credit, and cancelling.',
  tutorials: [
    {
      id: 'compare-plans',
      title: 'Compare the plans',
      features: [PLATFORM_BILLING_FEATURE.read],
      screenshots: [
        {
          id: 'page',
          alt: 'Compare plans: each plan side by side with its price, how many of each thing it allows, and what it includes.',
          path: '/organizations/:organizationId/billing/plans',
        },
      ],
      body: md`
        1. On **Billing**, choose **Compare plans**.
        2. Each plan is a column, with its price a month. **Your plan** marks the one you are on.
           **How many** lists the limits (how many workspaces, people and so on), and **Includes** ticks
           what each plan has.

        ![Compare plans](shot:page)

        The prices are today’s. **← Back to billing** returns to the Billing page, where a change shows
        its price before you make it.
      `,
    },
    {
      id: 'choose-a-plan',
      title: 'Choose a plan',
      features: [PLATFORM_BILLING_FEATURE.changePlan],
      body: md`
        With no paid plan, or during a trial, the main button on **Billing** is **Choose a plan**.

        1. Choose **Choose a plan**.
        2. Pick a plan, and how many months to **Pay for**.
        3. Read the price the app works out, then choose **Request this plan**.
        4. Pay outside the app and [add your payment details](/manual/administration/billing#add-payment-details).

        The plan starts when our staff approve the request.

        **A trial** shows as **Trial of …**: free until the day given, with no grace after it. Choose a plan
        before then to keep it; otherwise the organization goes back to the free plan.
      `,
    },
    {
      id: 'change-plan',
      title: 'Change to another plan',
      features: [PLATFORM_BILLING_FEATURE.changePlan],
      body: md`
        1. On **Billing**, choose **Change plan**.
        2. Pick the new plan. The app shows what the change costs for the rest of this period.
        3. Choose **Request this plan**, then pay and add your payment details as for any request.

        **How the price is worked out:** you are charged the new plan for the days left in the period and
        credited the old plan for the same days. Moving to a dearer plan costs the difference; moving to a
        cheaper one costs nothing and leaves credit, which lowers your next bills. A cheaper plan is
        billed on the day it is approved, with that day’s credit, so nothing needs paying before then.

        If the new plan allows fewer of something than you have (people, workspaces), the request cannot
        be made: the page lists what to remove first.

        **Change plan** is off, with its reason, while another request is waiting (*Finish or withdraw it
        first*) and while the plan is overdue (*Renew first*).
      `,
    },
    {
      id: 'auto-renew',
      title: 'Renew automatically from credit',
      features: [PLATFORM_BILLING_FEATURE.changePlan],
      body: md`
        Paid several months ahead? The plan can renew itself from that credit, with no request each month.

        - On **Billing**, tick **Renew automatically from credit**. The note under it says whether your
          credit covers the next renewal, and how much more it needs if not.
        - Or tick it when you pay for more than one month: the panel offers it there.

        When your credit pays a whole renewal, the plan renews by itself on its due date, and the history
        shows **Renewed automatically from credit**. Until then you renew and pay as usual. Untick it to
        turn it off.
      `,
    },
    {
      id: 'replacement-plan',
      title: 'Your plan is no longer offered',
      features: [PLATFORM_BILLING_FEATURE.changePlan],
      body: md`
        When we stop offering a plan, **Billing** says **… is no longer offered**. It gives no access any
        more, and any paid days it lost were added to your credit.

        1. Choose **Choose a replacement plan**.
        2. Pick a plan, then choose **Request this plan**, and pay as for any request.
      `,
    },
    {
      id: 'cancel',
      title: 'Cancel the plan',
      features: [PLATFORM_BILLING_FEATURE.changePlan],
      body: md`
        1. On **Billing**, choose **Cancel at the end of the period**.
        2. Read the message, and confirm with **Cancel at the end of the period**.

        Access ends on the last day of the period, **with no grace after it and no credit for what is
        left**. Until then **Billing** says **… ends on** that day. Changed your mind? Renew before then
        to keep the plan.

        **Common questions**

        - *The buttons are greyed out with “Only the organization’s owner can choose, change or cancel
          the plan.”* Choosing the plan is the owner’s. An admin can still renew and add payment details.
      `,
    },
  ],
};
