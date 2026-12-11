import { type ManualSection, md } from '@kwtech/module-kit';
import { STOCK_FEATURE } from '../feature-keys.js';

/**
 * Products: what each point-of-sale product uses up when it sells. Words
 * quoted as `products-section.tsx` prints them.
 */
export const PRODUCTS_SECTION: ManualSection = {
  id: 'products',
  title: 'Products',
  summary: 'What each point-of-sale product uses up when it sells, and how many more can be made.',
  tutorials: [
    {
      id: 'set-what-a-product-uses',
      title: 'Set what a product uses',
      features: [STOCK_FEATURE.manage],
      screenshots: [
        {
          id: 'list',
          alt: 'The Products tab: the point of sale’s products and what each one uses.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'tab', name: 'Stock' } }, { click: { role: 'button', name: 'Products' } }],
        },
      ],
      body: md`
        Each product sold at the point of sale can have a materials list: what one sale takes off the shelf. A
        printed mug takes one blank mug and one sheet of transfer paper; a large coffee takes one large cup.

        1. Open **Stock** and choose **Products**.
        2. Choose the product.
        3. Under **Each sale uses**, choose **Add material**, pick the **Material** and type how much it uses
           **Per sale**. Add as many as it needs.
        4. Choose **Save list**. **Discard** throws away changes not saved yet.

        ![The Products tab](shot:list)

        **Sizes and types.** A product with variants has a shared list, **Every variant uses**, for what every
        size takes, and a list per variant ("Large also uses") for what only that one takes. A sale takes both.

        For each product the page shows how many **left** can be made from what is on hand, which material it is
        **Limited by**, and what its materials cost a sale. A product with no list says **Not tracked**: its sales
        take nothing off.

        Each sale keeps the list as it was when it was sold: changing a list changes later sales, not earlier ones.

        **Common questions**

        - *It says no point of sale is connected.* The workspace has no point of sale to read. Stock items can
          still be received, adjusted, wasted and counted.
      `,
    },
  ],
};
