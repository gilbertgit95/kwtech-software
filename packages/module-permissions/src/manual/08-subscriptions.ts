import { type ManualSection, md } from '@kwtech/module-kit';
import { FEATURE } from '../feature-keys.js';

/**
 * Administration → Subscriptions: for the platform's staff, which plan each
 * organization is on, and adjusting it by hand with no payment (#311).
 *
 * An organization's own people see their plan on Billing (module-platform-
 * billing), which replaces this module's read-only Subscription page in this
 * app; that is why the tenant-side page is not described here.
 *
 * Words people see are quoted exactly as `subscriptions-page.tsx`,
 * `subscription-new-page.tsx`, `subscription-edit-page.tsx` and
 * `subscription-form.tsx` print them; change both together.
 */
export const PERMISSIONS_SUBSCRIPTIONS_SECTION: ManualSection = {
  id: 'subscriptions',
  title: 'Subscriptions',
  summary: 'For the platform’s staff: which plan each organization is on, and adjusting it without a payment.',
  tutorials: [
    {
      id: 'see-subscriptions',
      title: 'See which plan each organization is on',
      features: [FEATURE.subscriptionsRead],
      body: md`
        1. Open **Subscriptions** under **Administration** in the side bar.
        2. Each row is one subscription: the **Organization**, its **Scope** (**Organization-wide**, or one
           workspace), the **Plan**, its **Status**, when it **Renews**, whether it is **Entitling** (gives
           access right now) and when it **Ended**.

        A **Status** of **Active** gives the plan's features. **Past due** and **Canceled** give nothing.

        A plan says what an organization bought; a role still has to give those features to a person.
      `,
    },
    {
      id: 'adjust-a-subscription',
      title: 'Start, change or end a subscription by hand',
      features: [FEATURE.billingManage],
      body: md`
        For an adjustment with **no payment**: a pilot, an agreed discount, putting something right.
        Ordinary renewals and plan changes are paid for and approved through billing instead.

        **To start one:**

        1. On **Subscriptions**, choose **New subscription**.
        2. Choose the **Organization**, the **Scope** (**The whole organization**, or one workspace, which
           adds to what the organization already has) and the **Plan**.
        3. Choose the **Status** and, if it should end, the **Renews on** date. An **Active** subscription
           gives access until 7 days after that date; empty means no end.
        4. Write the **Reason**. It is kept in the organization's billing history, with your name.
        5. Choose **Start subscription**.

        **To change one:** double-click it, change the **Status** or **Renews on** date, write the
        **Reason**, and choose **Save changes**. The organization, scope and plan cannot change: to move
        an organization to another plan, end this subscription and start a new one.

        **To end one:** open it, choose **End this subscription**, write the **Reason** and confirm with
        **End it**. It stops giving access at once. The row is kept, so past access stays readable.
      `,
    },
  ],
};
