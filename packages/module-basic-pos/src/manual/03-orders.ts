import { type ManualSection, md } from '@kwtech/module-kit';
import { POS_FEATURE } from '../feature-keys.js';

/**
 * Orders: every order of the store, found, opened, settled, refunded or
 * voided. Words quoted as `orders-section.tsx` and `view/manage.ts` print them.
 */
export const ORDERS_SECTION: ManualSection = {
  id: 'orders',
  title: 'Orders',
  summary: 'Finding an order, settling what is unpaid or owed, refunds, voids and reprinting a receipt.',
  tutorials: [
    {
      id: 'find-an-order',
      title: 'Find an order',
      features: [POS_FEATURE.read],
      screenshots: [
        {
          id: 'list',
          alt: 'The Orders tab, with the period, the status filter and the search box.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'tab', name: 'Point of sale' } }, { click: { role: 'button', name: 'Orders' } }],
        },
      ],
      body: md`
        1. Open **Point of sale** and choose **Orders**.
        2. Choose the period at the top: **Today**, **This week**, **This month** and the others, or a custom
           range. The days are the workspace's days, in its time zone.
        3. Filter by status: **All**, **Paid**, **Pending**, **Unpaid**, **Change owed** or **Cancelled**.
        4. Or search by order number, customer or reference.
        5. Choose an order to see its lines, totals and payment.

        ![The Orders tab](shot:list)

        The number beside **Orders** counts what still needs somebody: orders on hold, unpaid, or owed change.
        **Reset** clears the filters.

        A held order that is still open shows **Resume at the till**, which puts it back on the till to change.
      `,
    },
    {
      id: 'settle-unpaid-and-change-owed',
      title: 'Settle an unpaid order or change owed',
      features: [POS_FEATURE.takePayment],
      body: md`
        **The customer comes back to pay** (an order under **Unpaid**):

        1. Open the order and choose **Take payment**.
        2. Take the payment as at the till. See [Take payment](/manual/pos/sell#take-payment).

        **The store owes the customer change** (an order under **Change owed**):

        - Handed it over? Open the order and choose **Change given**.
        - The customer said to keep it? Choose **Customer let us keep it**. It is recorded as a tip.
      `,
    },
    {
      id: 'refund-an-order',
      title: 'Refund an order',
      features: [POS_FEATURE.refund],
      body: md`
        Only a paid order can be refunded.

        1. Open the order in **Orders** and choose **Refund**.
        2. Under **Refund by**, choose:
           - **Items came back**: type how many of each item came back. When the store counts its stock,
             **Put back in stock** is ticked: untick it for anything that cannot be sold again.
           - **Money only**: type the **Amount to give back**.
        3. Choose **How the money went back**, give a **Reason**, and choose **Record refund**.

        A refunded order shows **Refunded** or **Partly refunded**, with each refund listed under it. You cannot
        refund more than was paid, counting earlier refunds.
      `,
    },
    {
      id: 'void-an-order',
      title: 'Void an unpaid order',
      features: [POS_FEATURE.refund],
      body: md`
        An unpaid order whose items came back is voided, not refunded: no money was taken.

        1. Open the order and choose **Void**.
        2. Answer **Why are the items back?** and choose **Void order**.

        The order keeps its number, shows **Voided**, and leaves the unpaid list.
      `,
    },
    {
      id: 'reprint-a-receipt',
      title: 'Reprint a receipt',
      features: [POS_FEATURE.read],
      body: md`
        Open a paid order and choose **Reprint receipt**. The reprint says it is one, with the time it was printed.
      `,
    },
  ],
};
