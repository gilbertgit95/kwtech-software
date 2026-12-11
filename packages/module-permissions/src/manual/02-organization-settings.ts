import { type ManualSection, md } from '@kwtech/module-kit';
import { FEATURE } from '../feature-keys.js';

/**
 * Administration → Organization settings: renaming the organization and
 * leaving it (#311).
 *
 * Words people see are quoted exactly as `organization-settings-page.tsx`
 * prints them; change both together.
 */
export const PERMISSIONS_ORGANIZATION_SETTINGS_SECTION: ManualSection = {
  id: 'organization-settings',
  title: 'Organization settings',
  summary: 'Your organization’s name, key and description, and leaving an organization.',
  tutorials: [
    {
      id: 'rename-your-organization',
      title: 'Change the organization’s name, key or description',
      features: [FEATURE.organizationUpdate],
      screenshots: [
        {
          id: 'page',
          alt: 'The organization’s Settings page: Name, Key and Description, and Leave this organization below.',
          path: '/organizations/:organizationId/settings',
        },
      ],
      body: md`
        1. Open **Settings** under **Organization** in the side bar.
        2. Under **Organization**, change the **Name**, the **Key** or the **Description**.
        3. Choose **Save**.

        ![The organization's Settings page](shot:page)

        - The **Name** is a label: safe to change when the business rebrands.
        - The **Key** must be unique across the whole app. It appears in addresses only, so changing it
          breaks nothing.
        - The **Description** tells your people what they are looking at. New organizations start with
          their name here; left empty, it goes back to the name.

        Seeing the values as plain text, with *Only somebody who can manage this organization may change
        these*? Your role here does not include changing them.
      `,
    },
    {
      id: 'leave-an-organization',
      title: 'Leave an organization',
      /*
       * No key: leaving is not a right anybody grants. Every member may leave,
       * except the last one, which the page explains.
       */
      features: [],
      body: md`
        1. Open the organization's **Settings**.
        2. Under **Leave this organization**, choose **Leave** followed by the organization's name.
        3. Confirm with **Leave**.

        Your role there and your place in each of its workspaces go. Your account is untouched, and
        somebody inside can invite you back.

        **Common questions**

        - *The Leave button is greyed out.* You are the last member. Add somebody else first: an
          organization with nobody in it cannot be reached by anyone.
      `,
    },
  ],
};
