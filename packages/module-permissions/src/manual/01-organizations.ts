import { type ManualSection, md } from '@kwtech/module-kit';
import { FEATURE } from '../feature-keys.js';

/**
 * Administration → Organizations: the organizations a person belongs to,
 * making a new one, and an organization's Overview page (#311).
 *
 * Words people see are quoted exactly as `src/react/pages/` prints them
 * (`my-organizations-page.tsx`, `organization-new-page.tsx`,
 * `organization-home-page.tsx`, `organization-getting-started.tsx` and the
 * steps in `view/getting-started.ts`); change both together.
 */
export const PERMISSIONS_ORGANIZATIONS_SECTION: ManualSection = {
  id: 'organizations',
  title: 'Organizations',
  summary: 'The organizations you belong to, starting a new one, and an organization’s Overview page.',
  tutorials: [
    {
      id: 'your-organizations',
      title: 'See the organizations you belong to',
      /*
       * No key: the list answers about the person asking, from their session.
       * Somebody who belongs nowhere holds no key anywhere, and is exactly the
       * person who needs this page.
       */
      features: [],
      body: md`
        1. Open the **organization switcher** at the top of the side bar.
        2. Choose **All organizations**.

        The **Organizations** page lists every organization you are in, with the role you hold in each.
        **No role** means you were added but not given a role yet. Choose an organization to open its
        Overview.

        Not in any organization yet? The page says so. Create one, or ask somebody to invite you to
        theirs: the invitation arrives by email.
      `,
    },
    {
      id: 'create-an-organization',
      title: 'Create an organization',
      /*
       * No key either: there is no organization yet to grant one in. The cap on
       * how many organizations an account may start refuses at the write, with
       * its reason.
       */
      features: [],
      body: md`
        An **organization** is your business. Create one only when you are starting a new business in the
        app; a new branch or counter is a **workspace** inside the one you have.

        1. Open the **organization switcher** and choose **New organization** (or **New organization** on
           the **Organizations** page).
        2. Type a **Key**: a short, stable handle such as \`acme\`. It must be unique across the whole app
           and appears in addresses, so choose one you will not want to change.
        3. Type the **Name** people will read. You can change it whenever you like.
        4. Optionally, type a **Description**. Left empty, it starts as the name.
        5. Choose **Create organization**.

        You become its first member. The organization starts on the free plan, with a free trial of a
        paid plan if one is offered and your account has not had one.

        **Common questions**

        - *It says I cannot create another organization.* Each account may start a limited number of
          organizations. The message says so; ask whoever looks after the app if you need more.
      `,
    },
    {
      id: 'organization-overview',
      title: 'Use an organization’s Overview',
      features: [FEATURE.organizationRead],
      screenshots: [
        {
          id: 'page',
          alt: 'An organization’s Overview: its description, the Getting started steps, the counts of members, workspaces and plan, and the cards to its pages.',
          path: '/organizations/:organizationId/overview',
        },
      ],
      body: md`
        Open **Overview** under **Organization** in the side bar. The page shows:

        - which role **You are** here;
        - the organization's **Description** (until somebody changes it, it is the name, and the page
          says so);
        - **Getting started**, while there is something left to set up (see below);
        - how many **Members** and **Workspaces** it has, and its **Plan**;
        - a card for each page you can open: **Members**, **Workspaces**, **Billing** and **Settings**.

        ![An organization's Overview](shot:page)

        **Getting started** lists what is left to set up, in order, and each step opens the page that
        does it:

        1. **Workspaces for where work happens**: add a workspace for each place work happens (a counter,
           a kitchen, a branch). See **Workspaces** in this chapter.
        2. **Your staff**: invite each person who will use the app, so each signs in as themselves.
        3. **A role in a workspace for each person**: nobody can open a sub-app until they have a role in
           a workspace.

        Done steps get a tick. Choose **Hide** to put the list away for good on this device; it also
        goes on its own once every step is done. You only see it if you can invite people or add
        workspaces.

        **Common questions**

        - *The Plan shows a dash.* You may open the organization but not see what it is subscribed to.
          That is not the same as having no plan.
        - *I cannot see the Members or Workspaces card.* Your role here does not include seeing them.
      `,
    },
  ],
};
