# @kwtech/module-basic-pos

A point of sale per workspace, run as a **sub-app** on the workspace's Apps page
(`module-app-hub`).

> **Placeholder.** This package is the initial drop: one feature key and a
> static screen with sample products and a cart, so the Apps page and the module wiring can be
> tested with more than one app. Nothing is read or saved. There is no schema,
> no server half and no API yet.

## What it contributes

| | |
|---|---|
| Feature key | `pos:read` (workspace level): offers the app on the Apps page |
| Sub-app | `pos`, label "Point of sale", icon `store`, order 40, component `PosApp` |
| Routes, nav | none. A sub-app has no drawer entry |
| Role presets | `pos-order-taker`, `pos-cashier`, `pos-supervisor` (the manager without the store settings), `pos-manager` (`POS_ROLE_PRESETS`), exported as data, never seeded by the module |

```ts
// apps/web-app/src/modules.ts
import { posWebModule } from '@kwtech/module-basic-pos/react';
const FEATURE_MODULES = [..., posWebModule()];
```

The web server only needs the registry, for `db:sync`:

```ts
// apps/web-server/src/seed/registry.ts
{ key: 'pos', features: POS_FEATURE_REGISTRY },
```

## Customers are the CRM's contacts (#252)

Who an order is for is a contact from the organization's CRM (`module-crm`),
picked with web-ui's `ContactPicker` — "Mark (Personal)", "Mark (Company A)",
or added on the spot — or a walk-in with whatever was typed, or nobody. The
POS's own customer list (`pos_customer`, D5) is **legacy**: a sync step
(`crm:pos-customers` in the app) moved its rows into the CRM, matched by
phone or e-mail, then by the same name when exactly one contact has it
(#264), and linked their orders. Nothing writes it any more.

- **An order stores the references and the values at the time**:
  `crmContactId`, `crmCompanyId` (a company pick), `crmDetailId` (the number
  picked), and `customerName`, `customerCompanyName`, `customerContact` as they
  were. Screens, reports and a reprinted receipt show what the references read
  TODAY (`customerNow`, one batched lookup per page), with "was Mark Santos at
  the time" beside them when they differ (`posCustomerShown`).
- **The port**: `POS_CONTACT_DIRECTORY` (`PosContactDirectory`), bound by the
  app to the CRM's `CrmDirectoryService`. Its operations are the POS's:
  `posContacts` (`pos:read`), `posContactDuplicates` and `addPosContact`
  (`pos:sell`) — no CRM key is needed to pick or add a customer.
- **The CRM is never needed to sell.** Unbound or unreachable, picking says why
  (`crm_unavailable`) and a walk-in still works; a list shows the values at
  the time marked "current name unavailable". An archived contact cannot be
  picked for a new order (`contact_archived`).
- **Live**: a CRM change arrives as the POS's own `customers` event, for every
  store of the organization (`workspaceId` null — only ever for `customers`,
  `isPosEventFor`); open orders, lists and reports re-read their names.
- **The Customers section** lists the contacts who ordered here lately, finds
  anybody in the CRM, and shows a contact's details and their orders here.
  Their details are edited in the CRM app.

## On a phone (issue #22)

`@kwtech/module-basic-pos/mobile` offers the phone layout the **Point of sale**
app, gated by `pos:read` as on the Apps page, with its parts as SECTIONS in the
phone frame's strip: **Sell** (`pos:sell`, the screen "Take orders"),
**Cashier** (`pos:take_payment`, issue #69: the held orders, paid on the phone
— see "Cashier on a phone" below) and **Orders** (`pos:read`, issue #72: past
orders, found, opened and printed — see "Orders on a phone" below). With one
section held the frame shows no strip at all, so that screen has the whole
height. Items, Customers,
Reports and Settings stay on the full site and join as sections when they come
to the phone, each gated by
its own key, without the app or its address (`?screen=pos&section=…`)
changing. The frame offers the app only while its holder has at least one
section, so somebody who may not sell is not shown an empty point of sale.

⚠ Since issue #23, Sell on the phone is **Take orders**, not the till (see
"Take orders and Cashier" below); `Till`'s `phone` mode is unused there.
Before that, Sell was the same `useTill` and `Till`, in `Till`'s `phone` mode: the item grid
fills the screen and the order waits in a summary bar at the foot ("2 items ·
₱250 · View order"), opening over the items with "‹ Items" and opening by
itself to show the receipt. No shortcut bar and no shortcut help (a phone has
no function keys), and the search does not take focus on arrival, which would
raise the keyboard before anybody asked to type. `useTill` sits above the
sections (`PosMobileApp`), so a later section never costs the order being
built.

## Entry points

| Import | Contents |
|---|---|
| `@kwtech/module-basic-pos` | `POS_FEATURE`, `POS_FEATURE_REGISTRY`, `POS_ROLE_PRESETS`. No framework |
| `@kwtech/module-basic-pos/react` | `posWebModule()`, `PosApp` |
| `@kwtech/module-basic-pos/manual` | `POS_MANUAL`, its chapter of the user manual (`src/manual/`, one file per section, #311). No framework |

## Growing it into the real app

The plan (a basic till first: items, orders, an optional customer reference,
recorded payment): `docs/POS-PLAN.md`. The package is `module-basic-pos`, but
its prefix is `pos` (`pos:*` keys, app key `pos`, `Pos*` models).

Follow `module-queuing-window`, file for file:

1. `prisma/pos.prisma` with `Pos*` models and `pos_*` tables keyed by
   `workspaceId`, and a `"./prisma"` export. The schema compose script picks up
   the folder on its own.
2. `src/server/` (a `"./server"` export, Nest peers, decorators in `tsconfig`
   and `jest.config.mjs`), with `REQUIRED_SCOPE_METADATA` on every resolver.
3. `src/operations.ts`, and **bind every operation** in `POS_FEATURE_REGISTRY`.
   The bindings are this module's guard: an unbound operation is reachable by
   anybody signed in. Split keys by risk (`pos:sell`, `pos:manage_items`).
4. Keep the app key `pos`. It is saved in people's layouts.

## The order panel's width

On the full screen, where the order sits beside the items, the order panel's
LEFT edge is a handle: drag it to give the order or the items more room
(288–720 px, never more than 65% of the till), or focus it and use ← → (Shift
for bigger steps), Home and End; double-click puts back the default 352 px
(22rem). Remembered per viewer and per device in localStorage
(`kwtech:pos-order-panel-width`), not as a store setting, since how wide it
should be depends on the screen. The rules are `view/order-panel.ts`. The
phone has no handle: its order opens over the items.

## Order reference (issue #24)

An order can carry one optional **reference**: free text, letters or numbers,
at most 40 characters (`POS_LABEL_MAX`), checked by `preparePosLabel`. A
restaurant puts the table number in it ("Table 5"); another store a pickup
tag or a job code. Nothing about it is restaurant-specific, and a store that
never uses it sees "No reference — add one" under the customer. It is the
same dashed box as the customer's, not a quieter line: optional, but what
tells held orders and tables apart (the operator, 2026-10-29).

- **It is the order's `label`**, the same column Hold has always asked for
  (D8). The GraphQL names (`label`, `setPosOrderLabel`) are unchanged; only
  the words on screen say "reference".
- **Set on the till** for any open order (the line under the customer), or
  when holding it. Setting it on a clear till starts the order, as adding a
  customer does.
- **Shown** in the cart's heading, the on-screen receipt and the order's
  details; **printed** on the receipt as "Order ref: …", apart from a
  payment's own "Reference"; **found** by the Orders search.

### Reference options (issue #30)

A store can set up the references its cashiers reuse all day ("Table 1" …
"Table 12", "Take-out", "Pickup"), so they take one tap and are spelled the
same every time. Optional: with none, both dialogs are the plain text box.

- **Kept on `PosSettings.referenceOptions`**, a JSON list in the store's
  order, at most 50 (`POS_REFERENCE_OPTIONS_MAX`), each a valid label, no two
  the same after `posReferenceKey` (case and spacing folded). Checked by
  `validateReferenceOptions` on write; re-read by `readReferenceOptions`,
  which drops what no longer passes rather than the whole list.
- **Edited in Items → References** (add, rename, move up and down, remove,
  set a default; in Settings until 2026-10-29), saved with
  `savePosReferenceOptions` under `pos:manage_items`.
  ⚠ It is a mutation of its own: `savePosSettings` writes the keymap it is
  given or the defaults, so a list sent through it would reset every hot key.
  Every till reads the options with `posSettings`.
- **On the till, the Reference and Hold dialogs are a combobox**
  (`ReferenceDialog`): under the box, a **Quick select** grid of equal tiles,
  one per option, in the store's order (as many columns as fit at 7rem: two
  or three on a phone, four on the full till). Typing filters the tiles, and
  a click, a tap, or ↑ ↓ and Enter picks one and saves it at once. The one on
  the order is filled in. Esc hides the grid, not the dialog. The keys are
  `useOptionList`, the same hook as the customer picker. Text typed that is
  an option but for case or spacing is saved in the option's spelling
  (`snapToReferenceOption`); anything else is saved as typed.
- **On a phone** the tiles are taller (`min-h-14`, a thumb's target), and the
  box does not take focus, so the keyboard does not come up over the tiles;
  a tap on the box brings it.
- **"On hold" is a hint, never a lock.** An option carried by an order on
  hold (the till's Pending list) is flagged and stays pickable; the order on
  the till is never flagged against itself, even a resumed held one
  (`heldReferenceKeys`). The server does not refuse duplicate references.
- **Stored as text.** A picked option is the order's `label`, like a typed
  one, so receipts, the Orders list and search need nothing new. Recently
  used references that are not options are not suggested.

## Taking orders and taking payment (issue #23)

A sale can be split between a **seller**, who takes orders and holds them,
and a **cashier**, who takes the payment. Each is a key of its own:

| Key | Covers | Preset |
|---|---|---|
| `pos:sell` | create orders, add, edit and remove lines, customer, reference, hold, resume; pick and add customers (CRM contacts) | `pos-order-taker` (read, sell) |
| `pos:take_payment` | `payPosOrder`, `payLaterPosOrder`, `cancelPosOrder`, `settlePosChangeOwed` | `pos-cashier`, `pos-supervisor` and `pos-manager` add it |

- ⚠ **No operation is bound to both.** The guard requires every key bound to
  an operation, so a shared binding would lock out whoever holds one; a
  cashier holds both (`feature-keys.test.ts` checks it).
- **Without `pos:take_payment`** the till hides Pay, Cancel and the payment
  shortcuts and ends the sale with **Hold for the cashier**; Orders hides
  Take payment and settle change (`orderActions`). The bindings refuse all
  the same.
- **Live across devices.** Every order write publishes `order` on
  `posEvents`, and each till re-reads its held orders, so an order held on
  one device shows on the others, and leaves them once paid.
- ⚠ A role made before this holds `pos:sell` alone, and cannot pay until it
  is granted `pos:take_payment`.

### Take orders and Cashier (the two screens)

The same order process, split by who uses it:

- **Take orders** (`TakeOrders`, `pos:sell`): the seller's screen, built for
  a phone or a handheld. Held orders as chips across the top (tap to reopen
  and add to one), a search box, the items **grouped by category** under
  headings that open and close (`itemGroups`; uncategorised items last, as
  "Other"), rows a thumb can hit, and the order at the foot. An item with
  sizes opens the variant picker. Inside the order: the order type, then the
  customer and the reference — optional, the classic till's dashed boxes and
  dialogs, a thumb tall.
- **Long text never widens the list:** a row cuts the name at two lines and
  the description at one, with "…". An item with more to read
  (`hasMoreToRead`: a description, or a name past 40 characters) has **ⓘ**
  beside its row: a sheet with the whole name and description, the price,
  what is left, and each size or "Add to order".
- **It feels like a phone:** the order opens as a BOTTOM SHEET (web-ui's
  `BottomSheet`: it rises, has a handle, swipes down or taps outside to
  close), and every dialog inside Take orders — sizes, customer, reference,
  hold — opens as a sheet over it (`PhoneDialogs` around the screen makes
  the POS's `Modal` a sheet). The full screen keeps its dialogs. **Every order ends at Hold**: there is no
  Pay on this screen, even for a cashier.
- **Cashier** (`Cashier`, `pos:take_payment`): the full screen at the
  cashier's window. A live column of held orders, oldest first, beside the
  keyboard till, which opens, edits and pays them. The column's RIGHT edge
  is a handle, like the order panel's left (224–560 px, at most 40% of the
  screen; ← → Shift Home End; double-click resets to 320 px), remembered per
  device (`kwtech:pos-waiting-column-width`). Both edges are one component,
  `PanelEdgeHandle`, over one set of rules, `panelWidthRules`.
- **How long each has waited**, on the Cashier's cards and the sellers'
  chips: "12 min", "1 h 20 min" (`waitText`), ticking on its own every half
  minute (`useNow`), and coloured by urgency (`waitUrgency`): new under 30
  min, then 30 min, 1 h, and 2 h, when the dot pulses (not for somebody who
  asked for less motion). Counted from when the order was started.
  ⚠ The colours are tints of the theme's `primary`, so they follow the theme
  picker; the status colours are fixed across palettes and would not
  (`wait-badge.tsx`).
- **Where:** on a phone, Sell is Take orders and the keyboard till is not
  offered; Cashier is its own section (issue #69, below).
  On the full screen (the Apps page) Take orders is NOT offered — it is
  built for a phone, and Cashier does all it does there. Sell has two tabs,
  **Cashier** (only with `pos:take_payment`) and **Classic**, the keyboard
  till as it was before issue #23; somebody without the key gets Classic
  alone (without Pay, ending at "Hold for the cashier"), and no tabs.
  Remembered per device (`kwtech:pos-sell-mode`).
- ⚠ **An order never held is listed nowhere**, so neither screen lets it be
  left for another (`canLeaveOrder`): it asks for Hold first.
- **A held order on the till says so** (issue #162), on all four sell
  screens. A seller once opened a pending order by accident and rang up a
  new customer onto it. While the order on the till is in the pending list
  (`heldOrderOnTill`), a banner in the status-warning colour
  (`HeldOrderBanner`) names it on ONE line ("**Table 4** · Held order ·
  edits saved", cut with "…" where narrow; the whole sentence on
  hover and for screen readers), and has **Close**. It was three lines at
  first, and they took too much of the till's height. Close takes the order off the till
  unchanged, so the order keeps waiting, and starts a new one. You don't
  have to tap Hold again. The banner sits above the cart in Classic and
  Cashier, and over the items and in the order sheet in Take orders. In
  Phone cashier it is in the sheet. There, closing the sheet also takes a
  held order off the till, so Take orders never opens with it by surprise.
  **Add items** is the only way to carry it over on purpose.

### Cashier on a phone (issue #69)

So a cashier or a manager never has to be at a desktop to take a payment.
`PhoneCashier`, the phone's **Cashier** section (`pos:take_payment`), is the
full screen's Cashier board made for a thumb, not the board shrunk:

- **The same list:** `state.pending`, live, oldest first, coloured by how long
  each has waited (`URGENCY_CARD`, shared with `cashier.tsx`, and `WaitBadge`).
  One column of cards a thumb tall; a head with how many wait, what they come
  to, and how long the oldest has waited (`waitingSummary`).
- **Tap an order and it rises as a bottom sheet:** its type, customer,
  reference and lines, the total, **Pay** and **Cancel order**. Payment, the
  customer, the reference and the cancel reason open as sheets over it
  (`PhoneDialogs`). An order being taken on the same phone and not held yet is
  never left stranded: the tap says to hold it first (`canLeaveOrder`).
- **Every control follows its key**, as Take orders does: Pay, Pay later and
  Cancel with `pos:take_payment`, changing the order (type, customer,
  reference, quantities, **Add items**) with `pos:sell`. Somebody with only
  the first sees the order read-only. The section itself is checked against
  the key in `PosMobileApp` too, so an old `?section=cashier` address opens
  Sell for somebody who no longer holds it.
- **Add items is Take orders'**: it switches to the Sell section with the order
  still on the till (`useTill` lives above both sections), its grouped list,
  search and sizes, not a second copy of them.
- **Payment on a phone** (`PaymentDialog`'s `phone`): no key hints, thumb-sized
  buttons, the amount box not focused on arrival (that would raise the keyboard
  over the methods), and **quick cash** for cash: Exact and the next three
  round amounts the total rounds up to by bill (`quickCashAmounts`: ₱645 →
  Exact, ₱650, ₱660, ₱700).
- **After a sale, its receipt**, with the change to hand back in large type,
  Print and Done. ⚠ Only for a sale THIS phone made (`phoneCashierSheet`): an
  order paid or cancelled at another till while its sheet was open says so
  ("This order was paid at another till"), never shows as this phone's receipt
  — the cashier would hand over change for a payment somebody else took.
- **How many wait, on the Cashier chip** in the phone's section strip
  ("Cashier 3"), reported by `PosMobileApp` with module-kit's
  `useMobileSectionBadge` from the same live list, as well as in the screen's
  head.
- **Pay later is inside payment**, one step past Pay, exactly as on the full
  screen: it needs the customer's name and contact, which the payment sheet
  explains (the operator, 2026-11-05).
- **Not done:** no order discounts or line notes on the phone (the full till
  has them).

### Orders on a phone (issue #72)

So whoever may see orders finds a past sale, opens it and prints it without a
desktop. `PhoneOrders`, the phone's **Orders** section (`pos:read`, the full
screen's Orders tab's key, so whoever may open the app has it):

- **The same list as the full screen:** `useOrderList`, shared with
  `OrdersSection`, holds the days (the reports' picker plus **All dates**, in
  the workspace's zone), the status, the search, and how many Pending, Unpaid
  or Change owed orders other days hold ("1 more unpaid order on other days ·
  Show all dates"). It opens on today, every status, and reads again on any
  order event. The rows' second line (`orderRowDetail`), the empty text
  (`ordersListEmptyText`), the chips and the total under the list are the full
  screen's too.
- **Laid out for a thumb:** a search box that does not raise the keyboard on
  arrival, the phone's own period picker, the status as a row of chips that
  scrolls sideways, one column of cards, the list's total pinned under it.
- **The phone's period picker** (`PhonePeriodPicker`; the operator,
  2026-11-05: the full screen's `PeriodPicker` is a desktop control on a
  phone): a full-width row with ‹ › a thumb wide and the period's name and
  days between them. Tapping it raises a bottom sheet with the presets as
  tiles, each with its days, and **All dates**; one tap applies. A custom range
  is two taps on one calendar there, the first day then the last
  (`tapRangeDay`: a tap before the start moves the start, a third tap starts
  again), the days between lit, then **Show …**. Nothing after the store's
  today can be picked, and the range's limits are the full screen's
  (`prepareCustomDays`). The periods themselves are `view/reports.ts`'s, as on
  the full screen.
- **Tap an order and it rises as a bottom sheet:** its status and when, its
  type, customer and reference, its lines with their discounts, notes and
  refunds, what it came to and how it was paid (`OrderTotals`, `OrderRefunds`,
  shared with the full screen's drawer), and **Print receipt**.
- ⚠ **View and print only:** nothing on it changes an order. An order that
  still needs somebody says what, and where (`phoneOrderNextStep`): a held one
  offers **Open Cashier** to somebody who may take payment; an unpaid one, and
  change still owed, point to the full screen's Orders tab.
- **Reprint receipt** is the full screen's (see "Receipts on a receipt
  printer"): marked as a reprint with the time, sent to this device's receipt
  printer through the print agent, the browser's print sheet in its menu.
- **Not done:** paying, voiding, refunding or settling change from the phone's
  Orders.

## Receipts on a receipt printer (#144, R5)

A sale's receipt prints on a thermal receipt printer at the shop's computer,
through the print agent, with one tap: after payment (the till, the phone's
Cashier), and as a reprint from Orders (the full screen and the phone).

- **What prints** is `receiptLines(order, { timeZone, storeName, reprintedAt })`
  (`view/receipt-lines.ts`): the workspace's name, the number and time in the
  workspace's zone, how it was served, the reference and customer, the lines
  with their discounts and notes, the totals, the payment and change, a
  thank-you and the cut — what `receiptHtml` prints in a browser, as lines.
  Money is spelled `PHP 180.00`: a roll has no peso sign. ⚠ A reprint says
  REPRINT with its time and never opens the drawer; the original of a cash
  sale opens it, where one is plugged in.
- **Where it prints** is `module-print`'s pick, through module-kit's port
  (`useReceiptPrinters`): this device's choice, the workspace default, the
  only receipt printer online, otherwise the menu opens and says why. The
  line under the button says where ("on Counter 1 · Online") and how it went.
- **The ▾ menu**: every receipt printer with its computer, width and status
  (offline ones greyed, "Offline since 9:02 PM"); choosing one prints there
  and makes it this device's. Then "Other printers (prints as a page)", the
  narrow-page fallback, then "Print from this browser" (`receiptHtml`).
  Inside a phone's sheet the menu opens inside it.
- ⚠ **The browser's receipt keeps 5 mm of paper on every edge**
  (`RECEIPT_MARGIN_MM`, #160): printers cannot print their outer few
  millimetres (3 mm on Epson's L-series), and with no margin an inkjet cut
  the receipt's left side off.
  The print agent's raw receipts (`receiptLines`) are not affected.
- **An order summary before payment** (#163). The open order prints as an
  ORDER SUMMARY so the customer can see what they are about to pay. The
  button reads "Print order summary". It sits above Hold and Pay on Classic
  and Cashier, and in the order sheet's footer on Phone cashier and Take
  orders. It uses the same printers and menu as a receipt.
  (`isOrderSummary`, `receiptTitle`, `receiptTime` in `view/receipt.ts`.)
  ⚠ It is never a receipt. It reads NOT A RECEIPT under its title and
  "This is not a receipt." at its foot. It shows the time it was printed,
  and it has no payment lines. It never opens the drawer and is never marked
  REPRINT. It never counts as the original either, so the receipt printed
  after payment is still the original. The button is disabled while the
  order is empty, and "Always print after payment" never prints one.
- ⚠ **Decided on a fresh read** at each tap, never the list on screen.
- **Always print after payment** (a switch under the till's receipt, per
  device, in this browser): prints once when THIS screen sees the order go
  from open to paid, never for an order that was already paid when it
  appeared, so a reload does not print it again. The phone's Cashier follows
  the same switch.
- **Unbound, or no printer paired**, the button is the browser's print, as
  before. The till's print shortcut presses the same button.
- The parts: `useReceiptPrint(order, { scope, timeZone, reprint,
  autoAfterPayment })` and `ReceiptPrintButton` (`components/receipt-print.tsx`).

## Order types and defaults (the Items tab)

How an order is served — "Dine-in", "Takeout", "Delivery" — is the store's
own list, kept on **Items → Order types** beside Categories, under
`pos:manage_items`. **References** (the reference options of issue #30) moved
there too, from Settings.

- **`PosOrderType`** (`pos_order_type`): name, case-blind `nameKey`
  (`@@unique` per store), sort order, `isDefault`, `archivedAt`. Renamed,
  reordered, archived, never deleted; at most 20 per store
  (`POS_ORDER_TYPES_MAX`). Loaded with the catalogue (`orderTypes`), so a new
  or renamed type reaches every till live.
- **Optional on every order.** `PosOrder.orderTypeId` and `orderTypeName`,
  the NAME COPIED when set, so a renamed type never changes a receipt (as
  lines copy `categoryName`). Set with `setPosOrderType` (`pos:sell`); `null`
  clears it. An archived type, or another store's, is refused.
- **Defaults, per store.** One order type may be the default
  (`setPosDefaultOrderType`; setting one clears the last, archiving it clears
  it), and one reference option may be (`PosSettings.defaultReference`,
  saved with the list by `savePosReferenceOptions`, refused unless it is one
  of the options, dropped when its option is removed). `createPosOrder`
  starts every new order on both; a reference typed when creating wins.
- **At the till:** `OrderTypePicker`, a row of buttons labelled "Order
  type", only inside the order — the Classic till's order panel, and large in
  the Take orders sheet, never on the items screen. Tapping the chosen one
  again clears it. The type shows on the held-order chips, the Cashier's
  cards ("Dine-in · 3 items"), the on-screen and printed receipt, and the
  order's details.
- ⚠ **The References editor changed key:** `savePosReferenceOptions` is bound
  to `pos:manage_items` now, not `pos:manage_settings` (never both: the guard
  would demand both).

## Not available (issue #37)

An item, or a single variant ("only the Large"), can be switched **Not
available** for a while — sold out for the day, an ingredient ran out, a
machine is down — **without archiving it**. Only a person switches it back:
there is no daily reset and no background process.

- **Schema:** `unavailableAt` (null is available) and `unavailableById` on
  `pos_item` and `pos_item_variant`. Switching off again keeps the first time
  and who; switching on clears both. Neither touches `updatedById`.
- **The rule** is `src/domain/availability.ts`, read by the server and the
  till alike. ⚠ **The item's switch wins**: a variant still on under an item
  switched off is not for sale, and an item whose every live variant is off
  counts as not available.
- **Key:** `pos:set_availability` ("Mark items not available"), held by
  `pos-cashier` and `pos-manager`, not `pos-order-taker`. It changes
  availability only, never a price or a name, so it needs no
  `pos:manage_items`. ⚠ A plan created before it does not carry it: an
  operator adds it on `/admin/plans` (see `seed/plans.ts`).
- **One mutation** for one item and for a selection:
  `setPosAvailability(itemIds, variantIds, available)` → `{ items, variants }`.
  At most `POS_AVAILABILITY_BATCH_MAX` (1000) ids. Every id is found by id and
  scope in **one transaction**; one id from another store refuses the whole call
  (`not_found`). One `catalogue` event after the commit, however many rows.
  An empty selection is `empty_selection`.
- **The server refuses** `item_unavailable` on `addPosOrderLine` (tapping it
  again onto its line too) and on `updatePosOrderLine` when the quantity goes
  **up**. An order that already has the item keeps its lines: they can be
  lowered, refreshed, removed and paid.
- **Sell views** (the till, Take orders, the phone): the tile stays, greyed out
  with a **Not available** badge, and cannot be tapped. Not-available items sort
  after the rest in each category (`sellOrder`), and a category with nothing to
  sell sorts last (`gridCategories`, `itemGroups`). The variant picker lists
  sizes that are off last, greyed. Search still finds them, after what can be
  sold, ⚠ except an exact code, which stays on top so a scan never adds whatever
  matched second; the till refuses it in the notice line instead. The printed
  price list is unchanged.
- **Switching:** an **Availability** tab on Items, and an **Availability**
  button on the till's category row and beside Take orders' search, for whoever
  holds the key. Both open `AvailabilityPanel`: a switch per item and per size,
  checkboxes with "select all" per category and overall, a filter (text,
  category, available / not available), and a bar that marks the selection
  available or not available in one request. Only rows still shown are sent.
- **Archived and not available stay separate.** A not-available item is still
  listed under Items (with the badge) and still counts toward `pos:items`.

## Most ordered first (issue #47)

On the sell views — the till's grid, Take orders, Cashier, search and the
variant picker — items within a category are listed by **how many orders
included them in the last 7 days**, most first, and an item's variants the same
way. The items a store sells most take the fewest taps to reach. The Items tab
and the printed price list keep sorting by name.

- **Counted once a day, not live.** A background process, `pos.rank_items`
  (below), counts each store's last 7 *complete* days in the store's own time
  zone and stores the result. Today's sales count from tomorrow. A till never
  counts order lines itself (the operator, 2026-11-03: the order does not need
  to be up to the minute).
- **Orders, not units.** An order with the same item on three lines, or a
  quantity of 50, counts **once** for it; a variant counts once per order it
  was on (`countPosOrders`). Only finalised orders count — paid, and unpaid
  (pay later). Voided and cancelled ones never do; a refund changes nothing.
- **Storage:** `pos_item_rank` and `pos_variant_rank` (the counts, one row per
  item or variant ordered in the window) and `pos_ranking` (the day each store
  was last dealt with). ⚠ A **snapshot**, replaced whole by each run in one
  transaction, never added to and never written by a sale — so it can always be
  rebuilt from `pos_order_line`, and a void is gone by the next day.
- **`posRanks`** (`pos:read`) gives `{ items: [{ id, rank }], variants: [...] }`
  — ranks (1 is the most, ties share one), ⚠ never the counts. Its own query,
  not a field of `posCatalogue`: the till re-reads the catalogue on every live
  change, and the ranking must not move with it. Each sell view reads it **as
  it opens** (`reloadRanks` — the till's state outlives the Sell tab, so coming
  back to it picks up the day's new ranking), and never on a live event, so
  tiles never move under a cashier's finger. A new ranking puts the search
  cursor back on the best match. A read that fails is logged and keeps the
  store's last ranking; with none read yet, the views keep their old order.
- **The sort** (`byPopularity`, `src/domain/popularity.ts`): by rank, then
  everything unranked; ties and the unranked keep their old order (the name for
  items, `sortOrder` for variants). Not available (#37) is applied **on top**:
  a sold-out best seller still goes after everything that can be sold. In
  search, the rank only breaks ties between equally good matches.
- **A new store**, or a store before its first run, has no ranking, and every
  sell view lists exactly as before #47.

## Setup in Excel (issue #35)

How a store gets set up and starts selling quickly: one Excel file with a tab
for each part of the Items tab — **Items**, **Variants** (the sizes),
**Categories**, **Order types** and **References** — and a **Read me**. On the
Items tab: **Import from Excel** and **Export to Excel**; an empty catalogue
offers **Set up from Excel**; Settings points there for whoever also manages
items. Built on `module-kit`'s spreadsheet engine and `web-ui`'s wizard.

- **Key:** `pos:manage_items` alone (the references moved to Items). The
  mutation is `importPosSetup(input)`; the export reads `posCatalogue` (with
  costs, which that key sees) and `posSettings`, and writes the file in the
  browser. ⚠ The server never receives a file.
- **The rules** are `src/domain/setup.ts`, ONE set for both sides:
  `readPosSetup` (the browser: tabs → typed rows, every problem on its row and
  column), `planPosSetup` (the browser for the preview, and the server again
  inside its transaction), `checkPosSetupInput` (the server's look at rows it
  never trusts) and `posSetupExportRows`.
- **Matching:** categories and order types by name; items and sizes by code,
  else by name — a size's name within its item. A size names its item by
  **Item code**, else **Item name**; the item may be new in the same file. An
  ambiguous name, one thing twice, a category nobody has, or a code on both an
  item and a size (in the file or the store) is an error on the row.
- **Values:** prices and costs in pesos (`12.50`, centavos inside); codes kept
  as text (the template formats them so Excel keeps `007`); Archived Yes/No,
  blank is No; a blank Sort order keeps the current one; an item's price may be
  blank only when it has sizes.
- **Add and update** (default) or **Replace**, which also archives what each
  tab in the file leaves out — never deletes, and never what a row with an
  error meant. ⚠ **A tab missing from the file is left alone.** References:
  Replace makes the list the file's, Add and update adds to it.
- **All or nothing:** one transaction (60 s, not Prisma's 5 s), refused whole on
  any error unless the person chose to skip those rows. The caps hold for the
  file as a whole: `pos:items` for the store as it will be (the message says
  how many the file would make), 200 categories and 20 order types (archived
  included), 100 sizes per item, 50 references, one default order type and
  one default reference. Importing a file twice changes nothing — not even the
  settings' version.
- **Not in the file:** "Not available" (#37) is today's state, not setup —
  everything imports available. Orders, customers and reports never. A store's
  stock links (`module-basic-inventory`) and its most-ordered ranking (#47)
  point at item ids, which a file does not carry: after importing into
  another store they start empty.

## Live updates (issue #50)

Every write publishes one `posEvents` change after its commit — `catalogue`,
`settings` or `order` (with the order's id), `stock` from the stock app, and
`customers` from the CRM for the whole organization (#252) — carrying ids,
never content. The subscription sends `sync` first
and filters to the workspace (`isPosEventFor`, `test/pos.realtime.test.ts`).
The till (`useTill`) and every section (`usePosData`) debounce what they hear
and re-read through the guarded queries; which reads an event calls for is
`tillRereads` in `src/react/view/live.ts`.

**The cause of #50 was the transport, not the module.** The web app's socket
address was baked into its build as `wss://192.168.1.68/...`, and the shop's
PC — which opens the app on `localhost` — could not reach its own network
address inside WSL. Its socket timed out forever, the till still said it was
live, and the console said `[object Event]`. The server delivered every
event. Fixed in the app and module-kit: the address is now a path resolved
against the page (`resolveSocketUrl`), and the PC uses `https://localhost`
(docs/HTTPS.md §4).

So that a dead socket can never again leave a screen stale without anyone
knowing:

- **"Not live" is the socket's real state** (module-kit's `useRealtimeLive`, issue #64): refused, or not
  connected for 5 s. It used to be "the app has a connection", which was true
  while it timed out.
- **This page's own writes refresh this page at once** (`pos-local-events.ts`):
  `createPosClient` announces each successful write with the kind the server
  will publish (`POS_WRITE_ECHOES`, checked complete by
  `test/local-events.test.ts`), and the screens treat it as the socket's event.
  References saved on Items reach Sell's dialog with no socket at all. The till
  ignores the echo of its own act, whose answer it already has.
- **Coming back reads again, as a `sync`:** opening Sell (`state.refresh`), and
  the window becoming visible or focused. A section reads when it opens anyway.
- **A re-read never puts an older order back on the till.** `reloadOrder`
  drops an answer when an act is running, another order is on the till, or
  its version is older than the one there — so an event cannot make the
  cashier's next act "somebody changed it".

Not done: another BROWSER TAB of the same browser hears this page's writes
only through the socket (a `BroadcastChannel` would carry them; nothing has
needed it yet).

## Changes that draw the eye, and order sounds (issue #68)

On both Cashier screens — the full screen's board and the phone's section —
a waiting order that changes says so, so a cashier serving somebody at the
window still notices it.

- **What changed** is `pendingChanges` (`view/order-changes.ts`): the
  difference between two reads of `state.pending`. A new id is **new**; a
  newer `version` of one already waiting is **updated** (every order write is
  a compare-and-set that raises it). ⚠ The first read lights nothing, so
  opening Cashier with ten orders waiting does not flash ten; and **this
  till's own changes never count** — `own` holds the latest version of each
  order this till has had on it, so a hold or an edit made here is not news.
- **How it looks** (`order-alerts.tsx`): the card lit in the theme's
  `primary` with **New** or **Updated** on it for `POS_HIGHLIGHT_MS` (4 s),
  then fading; a new one also slides in from above. On the full screen the
  till's order panel lights for 1.5 s as an order opens on it, or when the
  order on it is updated elsewhere (`Till`'s `orderLit`). On the phone the
  order rising as a sheet is that cue. For somebody who asked for less
  motion, nothing moves: the light and the word stay.
- **Sounds** (`use-order-alerts.ts`): one per read (`alertMomentFor`: a new
  order's when anything arrived, else an update's), and ⚠ only while the
  Cashier screen can be seen — the window visible and the screen drawn
  (`checkVisibility`), since the Apps page keeps a hidden app mounted. Classic,
  Take orders and every other tab never sound: the hook lives only in the two
  Cashier screens.
- **Built-in tones only**: Chime, Bell, Ding, Marimba and Pop, played by the
  browser with Web Audio (`tone-player.ts`, notes in `view/tone-notes.ts`), so
  there is no sound file. Ids are stored: ⚠ never rename one; a removed id
  reads as the default.
- **Set per store, and per person.** The store's are on `PosSettings.alertTones`
  (`savePosAlertTones`, `pos:manage_settings`, on Settings → Store). Each
  cashier may keep their own (`PosUserSettings`, one row per person per store;
  `posMyAlertTones` / `savePosMyAlertTones`, `pos:take_payment`, from the bell
  on the Cashier screen), which win whole (`effectiveAlertTones`). "Use the
  store's sounds" deletes the row. Always the viewer's own row: there is no
  user argument. Both are checked by `validateAlertTones` and read back by
  `readAlertTones` (`domain/alert-tones.ts`), which falls back field by field.
- ⚠ **Browsers block sound until the page is touched.** Right after a reload
  the Cashier screen says "Tap to turn on order sounds", and the first tap
  anywhere turns them on. Every Play button is such a tap too.
- **Not done:** no uploaded sounds; no sound for an order that left the list
  (paid elsewhere); a sound never repeats for an order nobody opened.

## Processes

| Key | What | Default schedule | Limits |
|---|---|---|---|
| `pos.rank_items` | Ranks each store's items and variants by the orders that included them in the 7 days before today (above). Serves `pos:read`. | 03:00 every day, in each store's own time | `daily` only, swept every 15 min; 300 s a run; 200 stores a run (the rest wait for the next sweep); too late after 20 h — the day is recorded `skipped_late` and the day before's ranking stays |

It replaces each store's snapshot rather than adding to it, and records the day
in `pos_ranking` in the same transaction, so a second sweep the same day does
nothing. One store's ranking reads at most `POS_RANK_ORDERS_MAX` (20,000)
orders. **Paused**, nobody sees an error: the tills keep the last ranking it
made, which simply stops moving.

## Stock (issue #10)

Stock is its own module, `module-basic-inventory` (`docs/INVENTORY-PLAN.md`).
The POS meets it through two optional ports of its own, so a store without it
works exactly as before:

| Port (option) | Told / asks | Unbound means |
|---|---|---|
| `PosStockEvents` (`stockEventsProvider`, `POS_STOCK_EVENTS`) | after the commit: each line of an order paid from open or released unpaid (`finalised`), each line of a voided order (`voided`), each refund line marked "Put back in stock" (`returned`) | the store counts no stock |
| `PosStockLevels` (`stockLevelsProvider`, `POS_STOCK_LEVELS`) | how many of each live item and variant are left | the till shows no counts |

- ⚠ **Stock never stops a sale.** The events go after the commit and a failure
  is logged, never thrown; the till's counts are a warning, never a refusal.
- **`PosStockService`** (exported) holds the POS's side: `eventsSince(scope,
  since, limit)` reads the same events back from the orders and refunds, for the
  stock app's catch-up (inclusive of `since`, a sale before its void or refund
  at one instant); `catalogue(scope)` lists items and variants, archived ones
  too, for materials lists; `tillLevels(scope)` answers `posStockLevels`.
- **`posStockLevels`** (`pos:read`) gives the till `{ counts, levels }`; the
  till shows "3 left" / "Out of stock" on tiles, search and the variant picker,
  and a warning after a line goes past what is left. A `stock` event
  (`PosChange`) makes it read again.
- **Refunds by line** take `restock` per line (`pos_refund_line.restock`,
  default false). The dialog asks "Put back in stock" for product lines when the
  store counts stock, ticked unless the item came back damaged.
