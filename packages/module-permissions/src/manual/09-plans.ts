import { type ManualSection, md } from '@kwtech/module-kit';
import { FEATURE } from '../feature-keys.js';

/**
 * Administration → Plans: for the platform's staff, what each plan includes
 * and its limits, and retiring one (#311). Prices are billing's, not this
 * page's.
 *
 * Words people see are quoted exactly as `plans-page.tsx`, `plan-new-page.tsx`,
 * `plan-edit-page.tsx` and `plan-form.tsx` print them; change both together.
 */
export const PERMISSIONS_PLANS_SECTION: ManualSection = {
  id: 'plans',
  title: 'Plans',
  summary: 'For the platform’s staff: what each plan includes, its limits, and retiring a plan.',
  tutorials: [
    {
      id: 'see-plans',
      title: 'See the plans and what each includes',
      features: [FEATURE.plansRead],
      body: md`
        1. Open **Plans** under **Administration** in the side bar.
        2. The table shows each plan's **Key**, **Label**, how many **Features** it includes, a column per
           limit, its **Visibility** (**Public** or **Private**) and its **Status** (**Live** or
           **Archived**).
        3. Double-click a plan to open it.

        A plan is exactly the list of features it includes, plus its limits. A role still has to give
        those features to a person: the plan decides what an organization **may** use, the roles decide
        who in it does.
      `,
    },
    {
      id: 'create-a-plan',
      title: 'Create a plan',
      features: [FEATURE.plansCreate],
      body: md`
        1. On **Plans**, choose **New plan**.
        2. Type a **Key** (lower-case words joined by hyphens, such as \`team-annual\`) and a **Label**, and
           optionally choose an **Icon**.
        3. Leave **Offer this plan in the catalogue** ticked for a plan organizations can choose. Untick it
           for a one-off or grandfathered plan.
        4. Fill in the **Limits**: how many of something the plan allows. Those marked * are required.
        5. Tick the features it includes, or **Clone from…** another plan.
        6. Choose **Create plan**.
      `,
    },
    {
      id: 'edit-a-plan',
      title: 'Change what a plan includes',
      features: [FEATURE.plansUpdate],
      body: md`
        1. On **Plans**, double-click the plan.
        2. Change its label, catalogue setting, limits or features. The key cannot change.
        3. Choose **Save changes**.

        The change applies at once to every organization on the plan.
      `,
    },
    {
      id: 'archive-a-plan',
      title: 'Archive a plan, or restore it',
      features: [FEATURE.plansArchive],
      body: md`
        1. Open the plan.
        2. At the bottom, choose **Archive this plan**, and confirm with **Archive**.

        Every organization on it stops getting its features on their next action, and nothing new can
        choose it. Nothing is deleted: open it and choose **Restore** to bring everything back.

        To stop offering a plan while still honouring it for those already on it, untick **Offer this
        plan in the catalogue** instead.
      `,
    },
  ],
};
