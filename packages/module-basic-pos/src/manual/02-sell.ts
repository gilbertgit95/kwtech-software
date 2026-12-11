import { type ManualSection, md } from '@kwtech/module-kit';
import { POS_FEATURE } from '../feature-keys.js';

/**
 * Sell: the till. Ringing up, the customer, holding for a cashier, taking
 * payment, discounts, the receipt. Words quoted as `till.tsx`, `cashier.tsx`,
 * `payment-dialog.tsx` and `dialogs.tsx` print them.
 */
export const SELL_SECTION: ManualSection = {
  id: 'sell',
  title: 'Sell',
  summary: 'Ringing up an order, the customer, holding it for the cashier, taking payment and printing the receipt.',
  tutorials: [
    {
      id: 'ring-up-an-order',
      title: 'Ring up an order',
      features: [POS_FEATURE.read, POS_FEATURE.sell],
      screenshots: [
        {
          id: 'till',
          alt: 'The Sell tab: the items on the left, the order on the right.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'tab', name: 'Point of sale' } }],
        },
      ],
      body: md`
        The point of sale opens on **Sell**. If you take payment too, it has two screens: **Cashier**, with the
        orders waiting for payment beside the till, and **Classic**, the till on its own. Both ring up the same
        way.

        1. Choose an item from the grid, or type its name or code in the search box and press Enter. A scanner
           types the code for you.
        2. An item with sizes asks which one.
        3. To ring up several at once, type the quantity and a star first: \`3*\` then the item.
        4. In the order, use **+** and **−**, or type the quantity, to change a line. The bin removes it.

        ![The Sell tab](shot:till)

        Every change is saved as you go: leaving **Sell** for another tab loses nothing.

        **Common questions**

        - *It says the store has no items yet.* Somebody who manages items adds them first. See
          [Add an item](/manual/pos/items#add-an-item).
        - *It says my role or plan does not include selling.* You can see orders but not ring them up. Ask the
          workspace's owner.
        - *An item is greyed out.* It is marked not available. See
          [Mark items not available](/manual/pos/items#mark-not-available).
      `,
    },
    {
      id: 'customer-and-reference',
      title: 'Add the customer, a reference and the order type',
      features: [POS_FEATURE.sell],
      body: md`
        Each order can say who it is for and how to find it again. All of it is optional.

        - **Customer:** choose **Walk-in — add a customer**. Search **From the CRM**, the organization's contacts,
          or type a new name and choose to add them as a new contact. For somebody you will not see again, fill in **Or a walk-in** and choose
          **Use as typed**: the name stays on this order only.
        - **Reference:** choose **No reference — add one (table no., tag…)** and type it, or pick one under
          **Quick select**. It is how held orders and tables are told apart.
        - **Order type:** when the store has order types, choose one under **Order type**.

        A **Line note** (the note button on a line) tells the kitchen or the counter something about one item.

        **Pay later** and owing change both need the customer's name and a phone or email.
      `,
    },
    {
      id: 'hold-an-order',
      title: 'Hold an order for the cashier',
      features: [POS_FEATURE.sell],
      body: md`
        Whoever takes orders does not always take the money. A held order waits for the cashier.

        1. Ring up the order.
        2. Choose **Hold** (or **Hold for the cashier**, if you do not take payment).
        3. Give it an **Order reference (optional)**, such as the table, and choose **Hold**.

        The order appears at once on every **Cashier** screen, under **Waiting for payment**, oldest first.
        **Pending** at the top of the order lists what is on hold; choose one to open it on the till again.
      `,
    },
    {
      id: 'take-payment',
      title: 'Take payment',
      features: [POS_FEATURE.takePayment],
      screenshots: [
        {
          id: 'cashier',
          alt: 'The Cashier screen, with the orders waiting for payment beside the till.',
          path: '/organizations/:organizationId/workspaces/:workspaceId/apps',
          steps: [{ click: { role: 'tab', name: 'Point of sale' } }, { click: { role: 'tab', name: 'Cashier' } }],
        },
      ],
      body: md`
        1. On **Cashier**, choose the order under **Waiting for payment**. Or ring one up on the till.
        2. Choose **Pay** and the total.
        3. Choose how it was paid: **Cash**, **E-wallet** or **Card**.
        4. Type the amount **Received (₱)**. For an e-wallet or card, add the **Reference** number if there is one.
        5. Check the **Change**, then choose **Pay** again to finish.

        ![The Cashier screen](shot:cashier)

        **Next order** clears the till for the next customer.

        **When the money is not straightforward:**

        - **Keep what is over as a tip**: the change is kept, and shows as a tip.
        - **Change owed — hand it over later (needs the customer)**: when there is no change in the drawer. The
          order waits under **Change owed** in [Orders](/manual/pos/orders#settle-unpaid-and-change-owed).
        - **Pay later**: the customer takes the order now and pays another day. It needs their name and contact,
          and waits under **Unpaid** in Orders.

        **Cancel** (under the order) cancels an order that will bring no money. It asks for a **Reason**.

        **Order sounds.** The Cashier screen can play a sound when an order arrives or changes. The sound button
        beside **Waiting for payment** opens **My order sounds**, your own choice on your own screen.
      `,
    },
    {
      id: 'give-a-discount',
      title: 'Give a discount',
      features: [POS_FEATURE.discount],
      body: md`
        - **On one line:** choose the **Line discount** button on the line.
        - **On the whole order:** choose **Order discount** under the total.

        Then choose **₱ amount** or **% percent**, type the amount, give a **Reason** (such as "suki"), and choose
        **Apply**. **Remove discount** takes it off again.

        The order shows the **Subtotal**, the **Discounts** and the new **Total**.
      `,
    },
    {
      id: 'print-a-receipt',
      title: 'Print a receipt or an order summary',
      features: [],
      body: md`
        - Before payment, **Print order summary** prints what the customer is about to pay. It says on it that it
          is not a receipt.
        - After payment, **Print receipt** prints the receipt. Tick **Always print after payment, on this device**
          to print every receipt without asking.

        The arrow beside the button chooses the printer: a receipt printer, another printer (it prints as a page),
        or **Print from this browser**. Receipt printers are set up in the **Printers** app: choose
        **Use for receipts…** on a printer there.

        The time on a receipt is the workspace's time zone.
      `,
    },
    {
      id: 'keyboard-shortcuts',
      title: 'Work from the keyboard',
      features: [],
      body: md`
        The till is made to be used without a mouse. The bar under the till shows the keys that work where you
        are, and the **Keyboard shortcuts** button lists them all. Esc on any other tab comes back to **Sell**.

        The keys are the store's: somebody who changes store settings sets them under
        [Settings](/manual/pos/settings#hot-keys).
      `,
    },
  ],
};
