import { type ManualSection, md } from '@kwtech/module-kit';
import { CRM_FEATURE } from '../feature-keys.js';

/**
 * CRM → Companies: the businesses the organization deals with, their own
 * details, and the people who work there (#311).
 *
 * Words people see are quoted exactly as `src/react/` prints them
 * (`crm-app.tsx`, `components/forms.tsx`, `components/records.tsx`); change
 * both together.
 */
export const CRM_COMPANIES_SECTION: ManualSection = {
  id: 'companies',
  title: 'Companies',
  summary: 'Adding a company, its own phones and addresses, and the people who work there.',
  tutorials: [
    {
      id: 'add-a-company',
      title: 'Add a company',
      features: [CRM_FEATURE.use],
      screenshots: [
        {
          id: 'form',
          alt: 'The Add a company form, with Company name, Country, Org number, TIN, the phone and e-mail lines and Note.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [
            { click: { role: 'tab', name: 'CRM' } },
            { click: { role: 'tab', name: 'Companies' } },
            { click: { role: 'button', name: 'Add company' } },
          ],
        },
      ],
      body: md`
        1. In the CRM, choose the **Companies** list, then **Add company**.
        2. Type the **Company name**. It is the only thing needed.
        3. Choose its **Country**. Two companies may share a name in different countries.
        4. If you have them, type its **Org number (optional)** (its registration: SEC, DTI, or another
           country's register) and its **TIN (optional)**.
        5. Add the company's own phones, e-mails and addresses under **Phones, e-mails and addresses**,
           and a **Note (optional)**.
        6. Choose **Add company**.

        ![The Add a company form](shot:form)

        As with contacts, **Possible duplicates** shows companies already in the CRM that look the
        same. Choose **Open this one** if it is the one you meant.
      `,
    },
    {
      id: 'add-people-to-a-company',
      title: 'Add the people who work there',
      features: [CRM_FEATURE.use],
      body: md`
        Open the company. Under **People**:

        - **New person** opens **Add a contact** with the company already chosen. Their details
          on that form are theirs at this company.
        - **Link someone** adds a contact who is already in the CRM. Type their
          **Title at the company (optional)** first, then find the person and choose them.

        A person can work at several companies, and be a personal contact too. Each shows separately
        when somebody picks a customer in another app: "Mark (Personal)", "Mark (Company A)".
      `,
    },
    {
      id: 'edit-or-archive-a-company',
      title: 'Change, archive or restore a company',
      features: [CRM_FEATURE.manage],
      body: md`
        **To change it:** open the company, choose **Edit**, change what is needed and choose **Save**.
        A new name shows at once wherever the company is used.

        **To archive it:** choose **Archive** and confirm. Its people stop being offered as "at this
        company" when somebody picks. Records that already name it keep showing it.

        **To restore it:** tick **Show the archive instead**, open the company and choose **Restore**.

        **Changes** shows what was done to the company, as it does for a contact.
      `,
    },
  ],
};
