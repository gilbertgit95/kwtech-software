import { type ManualSection, md } from '@kwtech/module-kit';
import { STOCK_FEATURE } from '../feature-keys.js';

/**
 * Stock: what the store counts, and what comes in, goes out and spoils. Words
 * quoted as `stock-section.tsx`, `dialogs.tsx` and `view/labels.ts` print them.
 */
export const STOCK_SECTION: ManualSection = {
  id: 'stock',
  title: 'Stock',
  summary: 'What is on hand and what it is worth, adding goods and materials, deliveries, waste and corrections.',
  tutorials: [
    {
      id: 'see-what-is-on-hand',
      title: 'See what is on hand',
      features: [STOCK_FEATURE.read],
      screenshots: [
        {
          id: 'list',
          alt: 'The Stock tab: worth at cost, items counted, running low, and the list of stock items.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'tab', name: 'Stock' } }],
        },
      ],
      body: md`
        Open **Stock** on the Apps page. It opens on the **Stock** tab.

        ![The Stock tab](shot:list)

        - **Worth at cost**: what everything on the shelf cost the store.
        - **Items counted**, **Running low** (at or under their low level) and **Out or count off**. Choose one
          to list only those items.
        - Search by name or code, choose a **Category**, or show **All**, **Low and out**, **Out**,
          **Materials** or **For sale**.

        Choose an item to see **On hand**, its **Cost per unit**, what it is **Worth**, which products it is
        **Used by**, and its **History**: every delivery, sale, waste and count, with who did it and when, in the
        workspace's time zone.

        **Selling takes stock off on its own.** Each sale at the point of sale takes off what the product uses
        (see [Products](/manual/stock/products)). A voided or refunded order puts it back.

        **Common questions**

        - *An item says "Count is off".* More was used than was ever recorded. Sales are never stopped for it:
          count the shelf with a [stock take](/manual/stock/stock-takes) or [adjust](#adjust-stock) it.
      `,
    },
    {
      id: 'add-a-stock-item',
      title: 'Add a stock item',
      features: [STOCK_FEATURE.manage],
      screenshots: [
        {
          id: 'form',
          alt: 'The New stock item form.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'tab', name: 'Stock' } }, { click: { role: 'button', name: 'New item' } }],
          clip: { role: 'dialog', name: 'New stock item' },
        },
      ],
      body: md`
        A stock item is anything the store counts: goods it sells as they are, and materials it uses up making
        something (paper, ink, cups).

        1. On **Stock**, choose **New item**.
        2. Type the **Name**. Under **What it is**, choose **For sale** or **Material**.
        3. Choose what it is **Counted in**: **Pieces**, **Sheets**, **Packs**, millilitres, litres, grams,
           kilograms or metres. This is fixed once stock has moved.
        4. If you like, type the **Cost per unit (₱)**, a **Low at** level, a **Code** and a **Category**.
        5. Choose **Save**.

        ![The New stock item form](shot:form)

        **Already selling it at the point of sale?** Choose **From POS products**, tick the products, and choose
        **Create stock items**. Each becomes a stock item at 0, counted in pieces, and every sale of it takes one
        off. Count the shelf afterwards with a stock take.

        **Edit item** and **Archive item** are on the item. An archived item is never deleted: its history stays.
        Your plan sets how many active stock items a store may have.
      `,
    },
    {
      id: 'receive-stock',
      title: 'Receive a delivery',
      features: [STOCK_FEATURE.receive],
      body: md`
        1. On **Stock**, choose **Receive stock** (or **Receive** on the item).
        2. Choose **What arrived** and type **How many**.
        3. Type the **Cost per unit (₱)** if you know it: a new cost updates the item's.
        4. Pick the **Supplier** from the CRM, or type one under **Or type a supplier**. Add the **Reference**
           from the receipt or delivery note if you like.
        5. Choose **Record delivery**.

        **Counting stock for the first time?** Tick **This is the stock already on the shelf when we started
        counting**: it is recorded as opening stock, not a delivery.
      `,
    },
    {
      id: 'record-waste',
      title: 'Record waste',
      features: [STOCK_FEATURE.receive],
      body: md`
        For a misprint, or something spoiled or damaged.

        1. On **Stock**, choose **Record waste** (or **Waste** on the item). On **Products**, **Record waste** on a
           product fills in what one spoiled piece uses, from its materials list.
        2. Type how much was **Wasted** of each item. **Add another item** adds a line.
        3. Choose the **Reason**: **Misprint**, **Damaged while making**, **Damaged in storage**,
           **Reprint for the customer** or **Other**. **Other** needs a **Note**.
        4. Choose **Record waste**.
      `,
    },
    {
      id: 'adjust-stock',
      title: 'Adjust stock',
      features: [STOCK_FEATURE.receive],
      body: md`
        A correction by hand, for one item. A whole shelf counted is a stock take instead.

        1. On **Stock**, choose **Adjust** (or **Adjust** on the item).
        2. Choose **Which item**, then **Out — less** or **In — more**, and **How many**.
        3. Choose the **Reason**: **Damaged in storage**, **Lost or missing**, **Used in-house**, **Found**,
           **Correction** or **Other**. **Other** needs a **Note**.
        4. Choose **Record adjustment**.
      `,
    },
  ],
};
