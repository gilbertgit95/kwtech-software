import { type ManualSection, md } from '@kwtech/module-kit';
import { CRM_FEATURE } from '../feature-keys.js';

/**
 * CRM → Company contacts: who works where, in one list, and the links
 * between a contact and a company (#311).
 *
 * Words people see are quoted exactly as `src/react/` prints them
 * (`crm-app.tsx`, `components/records.tsx`); change both together.
 */
export const CRM_COMPANY_CONTACTS_SECTION: ManualSection = {
  id: 'company-contacts',
  title: 'Company contacts',
  summary: 'Who works where: linking a contact to a company, their title there, and unlinking.',
  tutorials: [
    {
      id: 'see-who-works-where',
      title: 'See who works where, and link someone',
      features: [CRM_FEATURE.use],
      screenshots: [
        {
          id: 'list',
          alt: 'The Company contacts list of the CRM, still empty.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'tab', name: 'CRM' } }, { click: { role: 'tab', name: 'Company contacts' } }],
        },
      ],
      body: md`
        The **Company contacts** list shows each person beside the company they work at, with their
        title there. The search box finds them by name, company, phone or e-mail.

        ![The Company contacts list](shot:list)

        **To link a contact to a company:**

        1. Open the contact and choose **Link to a company**.
        2. Type a **Title at the company (optional)**, such as "Owner" or "Purchasing".
        3. Find the company and choose it.

        You can also start from the company's page, with **Link someone** (see
        [Companies](/manual/crm/companies#add-people-to-a-company)).
      `,
    },
    {
      id: 'titles-and-unlinking',
      title: 'Change a title, or unlink someone from a company',
      features: [CRM_FEATURE.manage],
      body: md`
        On the contact's page, each company they work at has its own part.

        - **Add a title** or **Change title** sets what they do there. Choose **Save**.
        - The unlink button beside the company's name ends the link. Confirm with **Unlink**.

        After unlinking, "Name (Company)" stops being offered when somebody picks. Records already made
        that way keep showing it. Linking them again later brings back their details at that company.
      `,
    },
  ],
};
