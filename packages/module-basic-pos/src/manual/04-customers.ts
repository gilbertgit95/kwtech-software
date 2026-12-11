import { type ManualSection, md } from '@kwtech/module-kit';
import { POS_FEATURE } from '../feature-keys.js';

/** Customers: the CRM's contacts as the store has met them, and their orders here. */
export const CUSTOMERS_SECTION: ManualSection = {
  id: 'customers',
  title: 'Customers',
  summary: 'Who has ordered here, what they spent, what they owe, and their past orders.',
  tutorials: [
    {
      id: 'look-up-a-customer',
      title: 'Look up a customer',
      features: [POS_FEATURE.read],
      screenshots: [
        {
          id: 'list',
          alt: 'The Customers tab, with the search box and the customers who ordered here lately.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'tab', name: 'Point of sale' } }, { click: { role: 'button', name: 'Customers' } }],
        },
      ],
      body: md`
        1. Open **Point of sale** and choose **Customers**.
        2. Search by name, company, phone or e-mail, or choose somebody under **Ordered here lately**.
        3. **Orders**, **Spent** and **Owes** sum them up, and **Their orders here** lists each order. Choose
           one to open it in **Orders**.

        ![The Customers tab](shot:list)

        Customers are the organization's contacts in the **CRM** app, the same for every store. Their names,
        numbers and companies are changed there, not here.

        **Common questions**

        - *It says there are no linked customers yet.* Customers appear here once they are picked on an order at
          the till. See [Add the customer](/manual/pos/sell#customer-and-reference).
      `,
    },
  ],
};
