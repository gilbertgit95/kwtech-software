import { type ManualSection, md } from '@kwtech/module-kit';
import { POS_FEATURE } from '../feature-keys.js';

/**
 * Items: what the store sells, and the lists around it (categories, order
 * types, references). First in the chapter, though it is the third tab: a
 * store sells nothing until it has items, and the demo shop's first item is
 * made here, so the pictures after it have something on the till.
 */
export const ITEMS_SECTION: ManualSection = {
  id: 'items',
  title: 'Items',
  summary: 'What the store sells, its sizes and prices, the categories on the till, order types and references.',
  tutorials: [
    {
      id: 'add-an-item',
      title: 'Add an item',
      features: [POS_FEATURE.manageItems],
      screenshots: [
        {
          id: 'editor',
          alt: 'The Items tab, with a new item saved and its form open beside the list.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [
            { click: { role: 'tab', name: 'Point of sale' } },
            { click: { role: 'button', name: 'Items' } },
            { click: { role: 'button', name: 'New item' } },
            { fill: { role: 'textbox', name: 'Name' }, value: 'Iced coffee' },
            { fill: { role: 'textbox', name: 'Price (₱)' }, value: '120' },
            { click: { role: 'button', name: 'Add item' } },
            { waitFor: { role: 'button', name: 'Save changes' } },
          ],
        },
      ],
      body: md`
        1. Open **Point of sale** on the Apps page and choose **Items**.
        2. Choose **New item**.
        3. Type the **Name**. Choose its **Kind**: a **Product**, or a **Service** (a service is never counted
           as stock).
        4. If you like, choose a **Category**, and give it a **Code** for search and a barcode scanner, and a
           one-line **Description** shown on the till under the name.
        5. Type the **Price (₱)**. **Cost (₱)** is optional: it is what one costs the store, used for profit in
           the reports. Cashiers never see it.
        6. Choose **Add item**.

        ![The Items tab with a new item](shot:editor)

        **Sizes and types.** An item sold in sizes ("Small", "Large", "250 mic · A4") gets **Variants**: choose
        **Add variant** and give each one its own name, price and cost. The till then asks which one. Without
        variants the item goes straight into the order.

        **Common questions**

        - *How do I delete an item?* Open it and choose **Archive**. Old orders still point at it, so it is never
          deleted. **Show archived** lists archived items again, and **Restore** brings one back.
        - *Is there a limit?* Your plan sets how many active items and variants a store may have. Archived ones
          do not count.
      `,
    },
    {
      id: 'set-up-from-excel',
      title: 'Set up the whole store from Excel',
      features: [POS_FEATURE.manageItems],
      body: md`
        The fastest way to start: items, sizes, categories, order types and references, all from one Excel file.

        1. On **Items**, choose **Import from Excel** (or **Set up from Excel** while the store has no items).
        2. Download the template, fill it in, and choose the file. A file exported from this or another store
           works too.
        3. Check what will change. Nothing changes until you confirm.

        **Export to Excel** saves the store's whole setup to one file: a copy to keep, or a start for another
        branch.
      `,
    },
    {
      id: 'categories',
      title: 'Group items into categories',
      features: [POS_FEATURE.manageItems],
      body: md`
        Categories are the tabs across the top of the till.

        1. On **Items**, choose the **Categories** tab, then **New category**.
        2. Type the **Name** and choose **Add category**.
        3. Use the arrows to put them in the order the till shows them.

        Rename a category or **Archive** it from its row. Give an item its category from the item's own form.
      `,
    },
    {
      id: 'order-types',
      title: 'Order types: dine-in, takeout',
      features: [POS_FEATURE.manageItems],
      body: md`
        An order type says how an order is served, such as "Dine-in" or "Takeout". It is optional: without any,
        the till never asks.

        1. On **Items**, choose the **Order types** tab, then **New order type**.
        2. Type the **Name** and choose **Add order type**.
        3. **Set default** makes one the type every new order starts with. **No default** takes it off.
      `,
    },
    {
      id: 'references',
      title: 'Reference options: tables and tags',
      features: [POS_FEATURE.manageItems],
      body: md`
        A reference tells orders apart: a table number, a pickup tag. Cashiers can type any reference, and the
        options you set here are quick picks.

        1. On **Items**, choose the **References** tab.
        2. Type an option ("Table 1", "Take-out") in the box at the foot of the list and choose **Add**.
        3. **Set default** makes one the reference a new order starts with.
        4. Choose **Save reference options**. Open tills pick up the change on their own.
      `,
    },
    {
      id: 'mark-not-available',
      title: 'Mark items not available',
      features: [POS_FEATURE.setAvailability],
      body: md`
        Sold out for the day, or a machine is down? Take the item off sale for a while. Its price and name stay as
        they are.

        1. At the till, choose **Availability** above the items. Or, on **Items**, choose the **Availability**
           tab.
        2. Find the item with the search box, the **Category** list, or the list of what is available and not.
        3. Tick the items, or single variants, and choose **Mark not available**. **Mark available** puts them
           back.

        Items not available stay on the till, greyed out, so nobody wonders where they went.
      `,
    },
    {
      id: 'price-list',
      title: 'Print a price list',
      features: [POS_FEATURE.manageItems],
      body: md`
        On **Items**, choose **Print price list** and the printer, or **CSV** to save the list as a spreadsheet.
      `,
    },
  ],
};
