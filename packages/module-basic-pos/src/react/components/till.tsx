'use client';

import { cn, Tooltip } from '@kwtech/web-ui/react';
import {
  Ban,
  ChevronLeft,
  Hand,
  Hash,
  Keyboard,
  ListOrdered,
  Minus,
  Percent,
  Plus,
  RefreshCw,
  StickyNote,
  ToggleRight,
  Trash2,
  User,
} from 'lucide-react';
import { type CSSProperties, type RefObject, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { isPosItemAvailable, isPosVariantAvailable } from '../../domain/availability.js';
import { type PosSearchResult, parseQuantityPrefix, searchItems } from '../../domain/search.js';
import type { PosItemView, PosOrderLineView, PosOrderView } from '../pos-client.js';
import type { TillState } from '../use-till.js';
import { heldOrderOnTill } from '../view/held-order.js';
import { actsWhileTyping, keyOfPress, meaningOf, nextLine, type TillZone } from '../view/keys.js';
import { formatPercent, formatPeso } from '../view/money.js';
import { ORDER_PANEL_RULES, ORDER_PANEL_STORAGE_KEY } from '../view/order-panel.js';
import { leftOf, type PosStockMap, stockWarning, tileLeft } from '../view/stock.js';
import {
  gridCategories,
  gridItems,
  itemCount,
  lineLabel,
  nextOption,
  parseQuantity,
  priceNow,
  priceRange,
  QUANTITY_PROBLEM,
  searchCatalogue,
  sellOrder,
} from '../view/till.js';
import { AvailabilityPanel } from './availability-panel.js';
import {
  buttonClass,
  INPUT_CLASS,
  Modal,
  StockBadge,
  UNAVAILABLE_ROW_CLASS,
  UNAVAILABLE_TEXT_CLASS,
  UnavailableBadge,
} from './controls.js';
import { CustomerText } from './customer-text.js';
import {
  CustomerDialog,
  DiscountDialog,
  PendingDialog,
  ReferenceDialog,
  TextDialog,
  VariantPicker,
} from './dialogs.js';
import { HeldOrderBanner } from './held-order-banner.js';
import { OrderTypePicker } from './order-type-picker.js';
import { PanelEdgeHandle, readPanelWidth } from './panel-edge-handle.js';
import { PaymentDialog } from './payment-dialog.js';
import {
  ReceiptPrintButton,
  type ReceiptPrintState,
  ReceiptPrintStatus,
  useAutoReceipt,
  useReceiptPrint,
} from './receipt-print.js';
import { ShortcutBar, ShortcutHelp } from './shortcuts.js';

type Dialog =
  | { kind: 'none' }
  | { kind: 'variant'; item: PosItemView; quantity: number }
  | { kind: 'customer' }
  | { kind: 'pay' }
  | { kind: 'pending' }
  | { kind: 'hold' }
  | { kind: 'reference' }
  | { kind: 'cancel' }
  | { kind: 'note'; line: PosOrderLineView }
  | { kind: 'lineDiscount'; line: PosOrderLineView }
  | { kind: 'orderDiscount' }
  | { kind: 'availability' }
  | { kind: 'help' };

/**
 * Sell (D23): search and the item grid on one side, the order on the other —
 * side by side when the panel is wide, stacked when narrow (a container query,
 * because a grid cell on the Apps page is narrow on a wide screen).
 *
 * Laid out for the counter: the search box has focus, Enter adds the best
 * match (an exact code wins, D19), "100*" sets the quantity first (D20), and
 * every act's answer is the order as the server now holds it.
 */
export function Till({
  state,
  phone = false,
  orderLit = false,
}: {
  state: TillState;
  /**
   * Lights the order panel for a moment (issue #68): the Cashier board sets
   * it as an order opens here, or changes here under the cashier, so the eye
   * goes where the order now is.
   */
  orderLit?: boolean;
  /**
   * The PHONE's till (issue #22). On a phone the items and the order cannot
   * share the screen: stacked, the order took all the height and left the
   * items none. So the item grid fills the screen, the order waits in a
   * summary bar at the foot ("2 items · ₱250 · View order") and opens over the
   * items with "‹ Items" — and opens by itself to show the receipt after a
   * sale. A phone has no function keys either, so the shortcut bar and its
   * help go, and the search does not take focus on arrival, which would push
   * the keyboard over the till before anybody asked to type.
   *
   * The same till in every other respect: one order, kept as it is built.
   */
  phone?: boolean;
}) {
  /** Phone only: whether the order is open over the items. */
  const [orderShown, setOrderShown] = useState(false);
  /*
   * The order panel's width on the full screen, dragged by its left edge. Read
   * in the initialiser, not an effect, so the panel arrives at its remembered
   * width instead of opening at the default and jumping. Safe because the till
   * renders only after hydration (in the Apps page's grid); and on the phone,
   * which may be rendered on the server, the width is never put on the page.
   */
  const [orderWidth, setOrderWidth] = useState(() => readPanelWidth(ORDER_PANEL_RULES, ORDER_PANEL_STORAGE_KEY));
  const orderPanelId = useId();
  const [query, setQuery] = useState('');
  /** The match ↑ ↓ are on in the search results, and the one Enter adds. The first, until an arrow moves it. */
  const [activeResult, setActiveResult] = useState(0);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog>({ kind: 'none' });
  /**
   * Said after a line goes past what the stock app counts (INVENTORY-PLAN §6)
   * — a WARNING: the line is already on the order, and the sale goes through
   * (I5). Also what the till says when an item marked not available was
   * tapped, keyed or scanned (issue #37): nothing was added.
   */
  const [stockNotice, setStockNotice] = useState<string | null>(null);
  /** The line the cart's keys act on (D20); null while the cashier is in search. */
  const [selectedLineId, setSelectedLineId] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const cartRef = useRef<HTMLUListElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  /** The receipt's "Next order" button, while a finished order is on the till. */
  const nextRef = useRef<HTMLButtonElement>(null);
  const searchId = useId();
  const { catalogue, order, client, scope } = state;
  const open = order?.status === 'open' ? order : null;
  const finished = order && order.status !== 'open' ? order : null;
  /** The receipt (#144, R5): the button, the print shortcut, and "Always print after payment". */
  const [autoReceipt, setAutoReceipt] = useAutoReceipt(scope.workspaceId);
  const receipt = useReceiptPrint(order, { scope, timeZone: state.timeZone });

  // Opening this view (Cashier or Classic) reads the ranking again: the till's state outlives it (issue #47).
  const { reloadRanks } = state;
  useEffect(() => {
    void reloadRanks();
  }, [reloadRanks]);

  /*
   * ⚠ A new ranking reorders the results under the cursor, so the cursor goes
   * back to the best match — or Enter would add whatever moved into its place.
   * Adjusted while rendering, as React advises for state that follows a prop,
   * so the reordered list never renders with the old cursor.
   */
  const [rankedBy, setRankedBy] = useState(state.ranks);
  if (rankedBy !== state.ranks) {
    setRankedBy(state.ranks);
    setActiveResult(0);
  }

  const searchable = useMemo(
    () => (catalogue ? searchCatalogue(catalogue, state.ranks) : []),
    [catalogue, state.ranks],
  );
  const parsed = parseQuantityPrefix(query);
  const quantity = 'refused' in parsed ? null : parsed.quantity;
  const results: PosSearchResult[] = 'refused' in parsed ? [] : searchItems(searchable, parsed.text);

  // Never past the end: the list can shrink under the cursor when the catalogue changes live.
  const active = Math.min(activeResult, Math.max(0, results.length - 1));

  const lines = open?.lines ?? [];
  /** A held order on the till (issue #162): the banner says so, and Close takes it off. */
  const held = heldOrderOnTill(open, state.pending);
  const selectedLine = lines.find((line) => line.id === selectedLineId) ?? null;
  // Read by `focusHome` a frame later, when the closure that asked for it is already stale.
  const lineSelectedRef = useRef(false);
  lineSelectedRef.current = selectedLine !== null;

  /**
   * D20: focus always has a home, because THE KEYS ONLY FIRE WHILE FOCUS IS
   * INSIDE THE TILL (D18) — focus left on the page body is a till whose hot
   * keys are dead. Home is, in order: the receipt's "Next order" after a
   * sale, the cart while a line is selected, otherwise search.
   *
   * ⚠ Decided a frame later, from what is on screen THEN: the caller's own
   * `order` is the one from before its act. Sending focus to search after a
   * payment left Enter doing nothing and "P" printing instead of typing.
   */
  const focusHome = useCallback(() => {
    requestAnimationFrame(() => {
      if (nextRef.current) nextRef.current.focus();
      else if (lineSelectedRef.current && cartRef.current) cartRef.current.focus();
      else searchRef.current?.focus();
    });
  }, []);

  // ⚠ A removed line, or a new order, leaves the cart — and takes the focus
  // with it: the line's own buttons are gone, and removing the last line
  // unmounts the list. Without sending it home the keys stop until a click.
  useEffect(() => {
    if (!selectedLineId || selectedLine) return;
    setSelectedLineId(null);
    focusHome();
  }, [selectedLineId, selectedLine, focusHome]);

  const zone = tillZone(dialog, finished !== null, selectedLine !== null);

  const toSearch = () => {
    setSelectedLineId(null);
    requestAnimationFrame(() => searchRef.current?.focus());
  };

  const close = () => {
    setDialog({ kind: 'none' });
    focusHome();
  };

  const add = async (itemId: string, variantId: string | null, count: number) => {
    const done = await state.act((current) => client.addLine(scope, current, itemId, variantId, count), {
      create: true,
    });
    if (done) {
      setQuery('');
      const same = done.lines.filter((line) => line.itemId === itemId && line.variantId === variantId);
      const inCart = same.reduce((sum, line) => sum + line.quantity, 0);
      const name = same[0] ? lineLabel(same[0]) : 'This item';
      setStockNotice(stockWarning(name, leftOf(state.stock, itemId, variantId), inCart));
    }
    close();
  };

  const pick = (itemId: string, variantId: string | null, count: number) => {
    const item = catalogue?.items.find((candidate) => candidate.id === itemId);
    if (!item) return;
    /*
     * ⚠ EVERY WAY IN COMES THROUGH HERE — a tile, a match, Enter on a scanned
     * code, an item key — so this is the one place the till refuses an item
     * marked not available (issue #37). Said in the notice line, since the tile
     * or match itself may not be on screen (a key, a scan). The server refuses
     * too, for a till that has not heard of the switch yet.
     */
    const variant = variantId ? item.variants.find((candidate) => candidate.id === variantId) : null;
    if (!isPosItemAvailable(item) || (variant && !isPosVariantAvailable(item, variant))) {
      setQuery('');
      setStockNotice(`${variant ? `${item.name} — ${variant.name}` : item.name} is marked not available.`);
      focusHome();
      return;
    }
    if (!variantId && item.variants.some((variant) => variant.archivedAt === null)) {
      setDialog({ kind: 'variant', item, quantity: count });
      return;
    }
    void add(itemId, variantId, count);
  };

  const onSearchKey = (event: React.KeyboardEvent<HTMLInputElement>) => {
    // ↑ from an empty search enters the cart at the line just added (D20).
    if (event.key === 'ArrowUp' && query === '' && lines.length > 0) {
      event.preventDefault();
      setSelectedLineId(
        nextLine(
          lines.map((line) => line.id),
          null,
          'up',
        ),
      );
      requestAnimationFrame(() => cartRef.current?.focus());
      return;
    }
    // ↑ ↓ through the matches (the operator, 2026-10-02): the hands stay on the keyboard for the fifth match too.
    if ((event.key === 'ArrowUp' || event.key === 'ArrowDown') && results.length > 0) {
      event.preventDefault();
      setActiveResult(nextOption(results.length, active, event.key === 'ArrowDown' ? 'down' : 'up') ?? 0);
      return;
    }
    if (event.key !== 'Enter') return;
    event.preventDefault();
    // An exact code is alone at the top (D19), and nothing has moved the cursor: a scan still adds exactly that.
    const chosen = results[active];
    if (!chosen || quantity === null) return;
    pick(chosen.itemId, chosen.variantId, quantity);
  };

  /** Does what a hot key means here (D18). False when it meant nothing, so the key is left alone. */
  const perform = (meaning: ReturnType<typeof meaningOf>): boolean => {
    if (!meaning) return false;
    if (meaning.kind === 'item') {
      pick(meaning.itemId, meaning.variantId, 1);
      return true;
    }
    const line = selectedLine;
    switch (meaning.action) {
      case 'search':
      case 'backToSearch':
        toSearch();
        return true;
      case 'hold':
        if (lines.length > 0) setDialog({ kind: 'hold' });
        return true;
      case 'customer':
        setDialog({ kind: 'customer' });
        return true;
      case 'pending':
        setDialog({ kind: 'pending' });
        return true;
      case 'pay':
        if (lines.length > 0 && state.canTakePayment) setDialog({ kind: 'pay' });
        return true;
      case 'help':
        setDialog({ kind: 'help' });
        return true;
      case 'quantityUp':
        if (line) {
          void state.act((current) => client.updateLine(scope, current, line.id, { quantity: line.quantity + 1 }));
        }
        return true;
      case 'quantityDown':
        if (line && line.quantity > 1) {
          void state.act((current) => client.updateLine(scope, current, line.id, { quantity: line.quantity - 1 }));
        }
        return true;
      case 'removeLine':
        if (line) void state.act((current) => client.removeLine(scope, current, line.id));
        return true;
      case 'lineNote':
        if (line) setDialog({ kind: 'note', line });
        return true;
      case 'lineDiscount':
        if (line && state.canDiscount) setDialog({ kind: 'lineDiscount', line });
        return true;
      case 'orderDiscount':
        if (lines.length > 0 && state.canDiscount) setDialog({ kind: 'orderDiscount' });
        return true;
      case 'print':
        if (finished) receipt.printNow();
        return true;
      case 'payCash':
      case 'payEwallet':
      case 'payCard':
      case 'keepTip':
      case 'changeOwed':
      case 'payLater':
        // The payment dialog handles its own keys.
        return false;
    }
  };

  /**
   * ⚠ ONE HANDLER, ON THE TILL — never the page. The Apps page can show the
   * queue beside the POS, and the queue takes Space page-wide; keys that act
   * only while focus is inside this panel can never fight it (D18).
   */
  const onTillKey = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (zone === 'cart' && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
      event.preventDefault();
      const next = nextLine(
        lines.map((one) => one.id),
        selectedLineId,
        event.key === 'ArrowUp' ? 'up' : 'down',
      );
      if (next) setSelectedLineId(next);
      else toSearch();
      return;
    }
    if (zone === 'cart' && event.key === 'Escape') {
      event.preventDefault();
      toSearch();
      return;
    }
    const target = event.target as HTMLElement;
    const key = keyOfPress(event);
    // ⚠ In ANY text field — search included — only function keys act: typing types (D20).
    // Search was once exempt, and "pen" typed there after a sale printed the receipt at "p".
    const typing = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA';
    if (typing && !actsWhileTyping(key)) return;
    if (perform(meaningOf(key, zone, state.keymap))) event.preventDefault();
  };

  // The page-wide listener below is installed once; it reads this render's zone and keymap through here.
  const outsideKeyRef = useRef<(key: string | null) => boolean>(() => false);
  outsideKeyRef.current = (key) => perform(meaningOf(key, zone, state.keymap));

  /**
   * ⚠ FUNCTION KEYS ALSO WORK WHEN FOCUS IS OUTSIDE THE TILL. Clicking the
   * POS's own header, or anything that focuses nothing, left the till deaf —
   * and the BROWSER took the key: F6 went to the address bar (the operator,
   * 2026-10-02). So while Sell is on screen, a function key pressed anywhere
   * on the page is the till's, unless somebody is typing in another app's
   * field or has a dialog of its own open.
   *
   * Only function keys (`actsWhileTyping`): D18's reason for keeping keys
   * inside the panel is the queue's page-wide Space, and letters that would
   * type. No other app binds a function key. Letters, `+` `−` and Delete
   * still need the focus in the cart.
   */
  useEffect(() => {
    const onPageKey = (event: KeyboardEvent) => {
      const root = rootRef.current;
      const target = event.target;
      // Inside the till, `onTillKey` already has it. Hidden (another tab of the Apps page), the till takes nothing.
      if (!root || !(target instanceof Element) || root.contains(target) || root.offsetParent === null) return;
      if (target.closest('input, textarea, select, [contenteditable], dialog')) return;
      const key = keyOfPress(event);
      if (!actsWhileTyping(key) || !outsideKeyRef.current(key)) return;
      event.preventDefault();
      // The key came from outside: bring the focus in, so the next key is the till's too.
      focusHome();
    };
    document.addEventListener('keydown', onPageKey);
    return () => document.removeEventListener('keydown', onPageKey);
  }, [focusHome]);

  if (!state.canSell) {
    return (
      <p role="status" className="rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">
        You can see this store’s orders, but your role or your organization’s plan does not include selling.
      </p>
    );
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the till's keys (D18); every control inside is a real button or field.
    <div
      ref={rootRef}
      className={cn(
        'flex flex-1 flex-col gap-2',
        /*
         * ⚠ A FLOOR, not min-h-0 (#273). In a short grid cell the till was squeezed to whatever was left, the
         * order's Pay and Hold slid under the shortcut bar, and stacked, the items shrank to nothing under the
         * search box. Now it keeps the height it needs and the app scrolls (`PosApp`). Side by side that is the
         * order panel and the bar; stacked, the order (capped below) plus a usable strip of items. The phone
         * lays the order OVER the items, so it has no floor.
         */
        phone ? 'min-h-0' : 'min-h-[44rem] @3xl:min-h-[28rem]',
      )}
      onKeyDown={onTillKey}
      // ⚠ A click on a blank part of the till focuses nothing, and the keys die with it (D18: they act only inside the till).
      onClick={() => {
        if (dialog.kind === 'none' && document.activeElement === document.body) focusHome();
      }}
    >
      <div className={cn('flex min-h-0 flex-1 flex-col gap-3', phone ? 'relative' : '@3xl:flex-row')}>
        {/* ── search and the grid ─────────────────────────────────────────── */}
        <section aria-label="Items" className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
          <label className="sr-only" htmlFor={searchId}>
            Search items
          </label>
          <input
            id={searchId}
            ref={searchRef}
            type="search"
            autoComplete="off"
            // biome-ignore lint/a11y/noAutofocus: the till's search is where a cashier starts every sale (D20) — not on a phone, where focus raises the keyboard.
            autoFocus={!phone}
            placeholder="Search or scan · 100* for quantity"
            className={cn(INPUT_CLASS, 'h-11 text-base')}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              // New text is a new list: the cursor starts at its best match again.
              setActiveResult(0);
            }}
            // Back in search, the cart's line is let go: the bar then shows search's keys, not the cart's.
            onFocus={() => setSelectedLineId(null)}
            onKeyDown={onSearchKey}
          />
          {'refused' in parsed ? (
            <p role="alert" className="text-xs text-destructive">
              {QUANTITY_PROBLEM}
            </p>
          ) : null}
          {stockNotice ? (
            <p
              role="status"
              className="flex items-start justify-between gap-2 rounded-md bg-status-warning px-2 py-1 text-xs text-status-warning-foreground"
            >
              <span>{stockNotice}</span>
              <button type="button" className="shrink-0 underline" onClick={() => setStockNotice(null)}>
                OK
              </button>
            </p>
          ) : null}

          {query.trim() && !('refused' in parsed) && parsed.text.trim() ? (
            <SearchResults
              results={results}
              active={active}
              quantity={quantity ?? 1}
              stock={state.stock}
              onPick={pick}
            />
          ) : (
            <ItemGrid
              state={state}
              categoryId={categoryId}
              onCategory={setCategoryId}
              onPick={(id) => pick(id, null, quantity ?? 1)}
              onAvailability={state.canSetAvailability ? () => setDialog({ kind: 'availability' }) : null}
            />
          )}
        </section>

        {/* ── the order ───────────────────────────────────────────────────── */}
        {/* Phone: the order's summary at the foot, while the order itself is closed. */}
        {phone && !finished && !orderShown ? (
          <button
            type="button"
            onClick={() => setOrderShown(true)}
            className="flex min-h-14 shrink-0 items-center justify-between gap-3 rounded-2xl bg-primary px-4 text-left text-primary-foreground shadow-md transition-transform active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <span className="min-w-0">
              <span className="block text-xs opacity-80">
                {open && open.lines.length > 0
                  ? `${itemCount(open.lines)} ${itemCount(open.lines) === 1 ? 'item' : 'items'}`
                  : 'No items yet'}
              </span>
              <span className="block text-lg font-semibold tabular-nums">{formatPeso(open?.total ?? 0)}</span>
            </span>
            <span className="shrink-0 text-sm font-medium">View order ›</span>
          </button>
        ) : null}

        <section
          id={orderPanelId}
          aria-label="Order"
          // Phone: over the items, the whole till's height — and HIDDEN rather than unmounted while
          // closed, so the cart keeps its refs and its line selection.
          hidden={phone && !finished && !orderShown}
          // The dragged width, as a variable the wide layout reads: an inline `width` would also
          // size the narrow, stacked layout, where the order takes the whole width.
          style={phone ? undefined : ({ '--pos-order-width': `${orderWidth}px` } as CSSProperties)}
          className={cn(
            'flex min-h-0 flex-col gap-2 rounded-lg border border-border bg-card p-3 transition-shadow duration-700 motion-reduce:transition-none',
            orderLit ? 'ring-2 ring-primary ring-offset-2 ring-offset-background' : null,
            phone
              ? 'absolute inset-0 z-10 rounded-2xl shadow-lg'
              : // max-w keeps a width chosen on a wide monitor from swallowing the items on a laptop.
                // Stacked, shrink-0 and a cap: its own height, never squeezed by the items, and long orders scroll
                // inside it rather than pushing the items out of the floor (#273).
                'relative max-h-[26rem] shrink-0 @3xl:w-[var(--pos-order-width)] @3xl:max-h-none @3xl:max-w-[65%]',
          )}
        >
          {phone ? null : (
            <PanelEdgeHandle
              panelId={orderPanelId}
              label="Resize the order"
              width={orderWidth}
              rules={ORDER_PANEL_RULES}
              storageKey={ORDER_PANEL_STORAGE_KEY}
              shownClass="@3xl:flex"
              onResize={setOrderWidth}
            />
          )}
          {phone && !finished ? (
            <button
              type="button"
              onClick={() => setOrderShown(false)}
              className="-mt-1 -ml-1 flex min-h-10 w-fit items-center gap-0.5 rounded-full pr-3 pl-1 text-sm font-medium text-primary transition-colors active:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ChevronLeft aria-hidden="true" className="size-4" />
              Items
            </button>
          ) : null}
          {finished ? (
            <Receipt
              order={finished}
              receipt={receipt}
              autoReceipt={autoReceipt}
              onAutoReceipt={setAutoReceipt}
              nextRef={nextRef}
              onNext={() => {
                state.clear();
                close();
                // Phone: the next sale starts on the items, not on an empty order.
                setOrderShown(false);
              }}
            />
          ) : (
            <>
              {held ? (
                <HeldOrderBanner
                  held={held}
                  busy={state.busy}
                  onClose={() => {
                    // Off the till, never cancelled or changed: it stays in Pending as the last act left it.
                    state.clear();
                    setSelectedLineId(null);
                    close();
                    setOrderShown(false);
                  }}
                />
              ) : null}
              <Cart
                order={open}
                state={state}
                receipt={receipt}
                searchRef={searchRef}
                cartRef={cartRef}
                selectedLineId={selectedLineId}
                onSelect={setSelectedLineId}
                onDialog={setDialog}
                phone={phone}
              />
            </>
          )}
        </section>

        <VariantPicker
          item={dialog.kind === 'variant' ? dialog.item : null}
          stock={state.stock}
          ranks={state.ranks}
          onPick={(variantId) => {
            if (dialog.kind === 'variant') void add(dialog.item.id, variantId, dialog.quantity);
          }}
          onClose={close}
        />
        <CustomerDialog open={dialog.kind === 'customer'} state={state} onClose={close} />
        <PaymentDialog
          open={dialog.kind === 'pay'}
          order={open}
          state={state}
          keymap={state.keymap}
          onPaid={(paid) => {
            close();
            // Only the till that TOOK the payment prints by itself: another till hearing of it never does.
            if (autoReceipt) receipt.printAfterPayment(paid);
          }}
          onClose={close}
        />
        <PendingDialog
          open={dialog.kind === 'pending'}
          pending={state.pending}
          currentId={open?.id ?? null}
          onResume={(orderId) => {
            void state.resume(orderId);
            close();
          }}
          onClose={close}
        />
        <ReferenceDialog
          open={dialog.kind === 'hold'}
          title="Hold this order"
          label="Order reference (optional)"
          hint="Tells held orders apart: “table 3”, “red cap”. The same reference the order shows and prints."
          initial={open?.label ?? ''}
          options={state.referenceOptions}
          held={state.pending}
          currentId={open?.id ?? null}
          phone={phone}
          confirmLabel="Hold"
          onSave={async (label) => {
            const held = await state.act((current) => client.hold(scope, current, label || null));
            if (held) state.clear();
            close();
          }}
          onClose={close}
        />
        <ReferenceDialog
          open={dialog.kind === 'reference'}
          title="Order reference"
          label="Reference (optional)"
          hint="Letters or numbers, for whatever this store needs: “table 5”, “T12”, “pickup 3”. Printed on the receipt. Empty removes it."
          initial={open?.label ?? ''}
          options={state.referenceOptions}
          held={state.pending}
          currentId={open?.id ?? null}
          phone={phone}
          confirmLabel="Save reference"
          onSave={async (reference) => {
            const text = reference.trim();
            // Nothing typed on a clear till: no reason to start an empty order.
            if (!open && text === '') {
              close();
              return;
            }
            const done = await state.act((current) => client.setLabel(scope, current, text || null), {
              create: true,
            });
            if (done) close();
          }}
          onClose={close}
        />
        <TextDialog
          open={dialog.kind === 'cancel'}
          title="Cancel this order"
          label="Reason"
          hint="Kept on the record, with your name: “changed their mind”."
          initial=""
          required={(open?.lines.length ?? 0) > 0}
          confirmLabel="Cancel order"
          danger
          onSave={async (reason) => {
            const cancelled = await state.act((current) => client.cancel(scope, current, reason || null));
            if (cancelled) state.clear();
            close();
          }}
          onClose={close}
        />
        <TextDialog
          open={dialog.kind === 'note'}
          title="Line note"
          label="Note"
          hint="“no ice”, “rush”, “for pickup” — printed on the receipt."
          initial={dialog.kind === 'note' ? (dialog.line.note ?? '') : ''}
          confirmLabel="Save note"
          onSave={async (note) => {
            if (dialog.kind !== 'note') return;
            await state.act((current) => client.updateLine(scope, current, dialog.line.id, { note }));
            close();
          }}
          onClose={close}
        />
        <DiscountDialog
          open={dialog.kind === 'lineDiscount'}
          title={dialog.kind === 'lineDiscount' ? `Discount — ${lineLabel(dialog.line)}` : 'Discount'}
          current={dialog.kind === 'lineDiscount' ? dialog.line.discount : null}
          onSave={async (discount) => {
            if (dialog.kind !== 'lineDiscount') return;
            const done = await state.act((current) => client.setLineDiscount(scope, current, dialog.line.id, discount));
            if (done) close();
          }}
          onClose={close}
        />
        <DiscountDialog
          open={dialog.kind === 'orderDiscount'}
          title="Discount on the whole order"
          current={open?.discount ?? null}
          onSave={async (discount) => {
            const done = await state.act((current) => client.setOrderDiscount(scope, current, discount));
            if (done) close();
          }}
          onClose={close}
        />
        <ShortcutHelp open={dialog.kind === 'help'} state={state} onClose={close} />
        <Modal open={dialog.kind === 'availability'} title="Availability" wide onClose={close}>
          {catalogue ? <AvailabilityPanel state={state} catalogue={catalogue} /> : null}
        </Modal>
      </div>
      {/* No function keys on a phone: nothing for the bar to name. */}
      {phone ? null : (
        <ShortcutBar zone={zone} state={state} onPress={(key) => perform(meaningOf(key, zone, state.keymap))} />
      )}
    </div>
  );
}

function SearchResults({
  results,
  active,
  quantity,
  stock,
  onPick,
}: {
  results: readonly PosSearchResult[];
  /** The match the search box's ↑ ↓ are on: outlined here, and what Enter adds. */
  active: number;
  quantity: number;
  /** How many are left, from the stock app; null shows no counts. */
  stock: PosStockMap | null;
  onPick: (itemId: string, variantId: string | null, quantity: number) => void;
}) {
  const listRef = useRef<HTMLUListElement>(null);
  // ↓ can go past what the list shows: keep the match Enter would add in sight.
  useEffect(() => {
    listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [active]);
  if (results.length === 0) {
    return (
      <p className="px-1 py-3 text-sm text-muted-foreground">No item matches that. Check the spelling or the code.</p>
    );
  }
  return (
    <ul ref={listRef} aria-label="Matches" className="flex min-h-0 flex-col gap-1 overflow-y-auto">
      {results.map((result, index) => (
        <li key={`${result.itemId}:${result.variantId ?? ''}`}>
          <button
            type="button"
            // The focus stays in the search box, so the choice is marked here rather than focused.
            aria-current={index === active ? 'true' : undefined}
            // Greyed out, not hidden (issue #37): the cashier can still tell a customer it is out.
            disabled={result.unavailable}
            className={cn(
              'flex w-full items-center justify-between gap-3 rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-accent',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              index === active && 'border-primary bg-accent text-accent-foreground',
              result.unavailable && UNAVAILABLE_ROW_CLASS,
            )}
            onClick={() => onPick(result.itemId, result.variantId, quantity)}
          >
            <span className="min-w-0 truncate">
              <span className={result.unavailable ? UNAVAILABLE_TEXT_CLASS : undefined}>{result.label}</span>
              {result.opensPicker && !result.unavailable ? ' ▾' : ''}
              {result.code ? <span className="ml-2 text-xs text-muted-foreground">{result.code}</span> : null}
              {result.opensPicker || result.unavailable ? null : (
                <span className="ml-2">
                  <StockBadge left={leftOf(stock, result.itemId, result.variantId)} />
                </span>
              )}
            </span>
            {/* The tag sits with the price, at the row's end, so every one lines up whatever the name's length. */}
            <span className="flex shrink-0 items-center gap-2">
              {result.unavailable ? <UnavailableBadge /> : null}
              <span className={cn('tabular-nums text-muted-foreground', result.unavailable && UNAVAILABLE_TEXT_CLASS)}>
                {result.price.min === result.price.max
                  ? formatPeso(result.price.min)
                  : `${formatPeso(result.price.min)}–${formatPeso(result.price.max)}`}
              </span>
            </span>
          </button>
        </li>
      ))}
      {results.length > 0 ? (
        <li className="px-1 text-xs text-muted-foreground">
          ↑ ↓ choose · Enter adds the highlighted one{quantity > 1 ? ` × ${quantity}` : ''}.
        </li>
      ) : null}
    </ul>
  );
}

function ItemGrid({
  state,
  categoryId,
  onCategory,
  onPick,
  onAvailability,
}: {
  state: TillState;
  categoryId: string | null;
  onCategory: (id: string | null) => void;
  onPick: (itemId: string) => void;
  /** Opens the availability sheet; null without `pos:set_availability`. */
  onAvailability: (() => void) | null;
}) {
  const { catalogue } = state;
  if (!catalogue) return <p className="text-sm text-muted-foreground">Loading items…</p>;
  const items = sellOrder(gridItems(catalogue, categoryId), state.ranks);
  const categories = gridCategories(catalogue);
  if (catalogue.items.length === 0) {
    return (
      <p className="rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">
        This store has no items yet. Somebody who manages items adds them under Items.
      </p>
    );
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      {categories.length > 0 || onAvailability ? (
        <div className="flex items-start gap-1">
          {categories.length > 0 ? (
            <div role="tablist" aria-label="Categories" className="flex flex-1 flex-wrap gap-1">
              <button
                type="button"
                role="tab"
                aria-selected={categoryId === null}
                className={buttonClass(categoryId === null ? 'primary' : 'ghost', 'sm')}
                onClick={() => onCategory(null)}
              >
                All
              </button>
              {categories.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  role="tab"
                  aria-selected={categoryId === category.id}
                  className={buttonClass(categoryId === category.id ? 'primary' : 'ghost', 'sm')}
                  onClick={() => onCategory(category.id)}
                >
                  {category.name}
                </button>
              ))}
            </div>
          ) : (
            <span className="flex-1" />
          )}
          {onAvailability ? (
            <button type="button" className={buttonClass('secondary', 'sm')} onClick={onAvailability}>
              <ToggleRight aria-hidden="true" className="size-3.5" />
              Availability
            </button>
          ) : null}
        </div>
      ) : null}
      <ul className="grid min-h-0 grid-cols-2 content-start gap-2 overflow-y-auto @md:grid-cols-3 @5xl:grid-cols-4">
        {items.map((item) => {
          const range = priceRange(item);
          const hasVariants = item.variants.some((variant) => variant.archivedAt === null);
          const onSale = isPosItemAvailable(item);
          return (
            <li key={item.id}>
              <Tooltip text={item.description ?? null} describes={false}>
                {(tooltip) => (
                  <button
                    type="button"
                    // Keeps its tile, greyed out and not tappable (issue #37): "we're out of that" is still an answer.
                    disabled={!onSale}
                    className={cn(
                      'flex h-full w-full flex-col items-start gap-1 rounded-md border border-border bg-background p-2.5 text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      onSale ? null : UNAVAILABLE_ROW_CLASS,
                    )}
                    onClick={() => onPick(item.id)}
                    {...tooltip}
                  >
                    <span className="flex w-full items-start justify-between gap-1">
                      <span className={cn('line-clamp-2 text-sm font-medium', onSale ? null : UNAVAILABLE_TEXT_CLASS)}>
                        {item.name}
                      </span>
                      {onSale ? <StockBadge left={tileLeft(state.stock, item)} /> : null}
                    </span>
                    {item.description ? (
                      <span className="line-clamp-2 text-xs text-muted-foreground">{item.description}</span>
                    ) : null}
                    {/* The tag on the price's line, not after the name: a name's length would move it on every tile. */}
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={cn(
                          'text-xs tabular-nums text-muted-foreground',
                          onSale ? null : UNAVAILABLE_TEXT_CLASS,
                        )}
                      >
                        {range.min === range.max
                          ? formatPeso(range.min)
                          : `${formatPeso(range.min)}–${formatPeso(range.max)}`}
                        {hasVariants && onSale ? ' ▾' : ''}
                      </span>
                      {onSale ? null : <UnavailableBadge />}
                    </span>
                  </button>
                )}
              </Tooltip>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Cart({
  order,
  state,
  receipt,
  searchRef,
  cartRef,
  selectedLineId,
  onSelect,
  onDialog,
  phone,
}: {
  order: PosOrderView | null;
  state: TillState;
  /** The till's printing: for an open order, its ORDER SUMMARY (#163), for the customer before they pay. */
  receipt: ReceiptPrintState;
  searchRef: RefObject<HTMLInputElement | null>;
  cartRef: RefObject<HTMLUListElement | null>;
  selectedLineId: string | null;
  onSelect: (lineId: string | null) => void;
  onDialog: (dialog: Dialog) => void;
  /** The phone's till: no keyboard-shortcut help, there being no keyboard. */
  phone: boolean;
}) {
  const { client, scope } = state;
  const lines = order?.lines ?? [];

  return (
    <>
      <header className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">
          {order ? (order.label ?? 'Order') : 'New order'}
          {lines.length > 0 ? (
            <span className="ml-1 font-normal text-muted-foreground">· {itemCount(lines)} items</span>
          ) : null}
        </h2>
        {phone ? null : (
          <button
            type="button"
            aria-label="Keyboard shortcuts"
            className={cn(buttonClass('ghost', 'sm'), 'ml-auto')}
            onClick={() => onDialog({ kind: 'help' })}
          >
            <Keyboard aria-hidden="true" className="size-3.5" />
          </button>
        )}
        <button
          type="button"
          aria-label={
            state.pending.length > 0 ? `Pending orders: ${state.pending.length} waiting` : 'Pending orders: none'
          }
          className={cn(
            buttonClass('ghost', 'sm'),
            // Pushed right by the shortcut button on the desktop; on a phone, which has none, by itself.
            phone ? 'ml-auto' : null,
            // ⚠ LOUD ONLY WHILE ORDERS WAIT (the operator, 2026-10-29): a held order is a sale still to settle,
            // and "Pending (2)" in a ghost button was missed. Tinted, with the count as a badge — and quiet
            // again once the list is empty, so a warning colour always means something to resolve.
            state.pending.length > 0 &&
              'border border-status-warning bg-status-warning/15 font-semibold hover:bg-status-warning/25',
          )}
          onClick={() => onDialog({ kind: 'pending' })}
        >
          <ListOrdered aria-hidden="true" className="size-3.5" />
          Pending
          {state.pending.length > 0 ? (
            <span
              aria-hidden="true"
              className="inline-flex min-w-5 items-center justify-center rounded-full bg-status-warning px-1.5 py-0.5 text-xs font-bold leading-none tabular-nums text-status-warning-foreground"
            >
              {state.pending.length}
            </span>
          ) : null}
        </button>
      </header>

      <button
        type="button"
        className="flex items-center gap-2 rounded-md border border-dashed border-border px-2.5 py-1.5 text-left text-sm hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onClick={() => onDialog({ kind: 'customer' })}
      >
        <User aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        {order ? (
          <CustomerText order={order} empty="Walk-in — add a customer" tagWalkIn />
        ) : (
          <span className="text-muted-foreground">Walk-in — add a customer</span>
        )}
      </button>

      {/* How it is served ("Dine-in", "Takeout"): only when the store has order types. */}
      <OrderTypePicker state={state} order={order} labelled />

      {/*
       * The order's reference (issue #24): a table number, a pickup tag, a job
       * code — free text, so it serves any store. It is the same `label` Hold
       * asks for.
       *
       * ⚠ OPTIONAL BUT NOT QUIET: the same box as the customer's, not a small
       * muted line under it (the operator, 2026-10-29). Unset, it read as
       * unimportant and was skipped; it is what tells held orders and tables
       * apart, so it sits beside the customer as an equal.
       */}
      <button
        type="button"
        className="flex items-center gap-2 rounded-md border border-dashed border-border px-2.5 py-1.5 text-left text-sm hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onClick={() => onDialog({ kind: 'reference' })}
      >
        <Hash aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        {order?.label ? (
          <span className="min-w-0 truncate">
            <span className="text-muted-foreground">Reference:</span> {order.label}
          </span>
        ) : (
          <span className="text-muted-foreground">No reference — add one (table no., tag…)</span>
        )}
      </button>

      {lines.length === 0 ? (
        <p className="flex-1 py-6 text-center text-sm text-muted-foreground">Search or tap an item to start.</p>
      ) : (
        <ul
          ref={cartRef}
          aria-label="Lines"
          // Focusable, so the cart's keys (+ − Delete D N) reach the till's handler, not the search box.
          tabIndex={-1}
          className="flex min-h-0 flex-1 flex-col divide-y divide-border overflow-y-auto rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {lines.map((line) => {
            const now = priceNow(line, state.catalogue);
            return (
              // biome-ignore lint/a11y/useKeyWithClickEvents: a click selects the line; the keyboard selects with ↑ ↓.
              <li
                key={line.id}
                aria-current={line.id === selectedLineId ? 'true' : undefined}
                className={cn(
                  'flex flex-col gap-1 px-1 py-2',
                  line.id === selectedLineId && 'rounded-md bg-accent text-accent-foreground',
                )}
                onClick={() => onSelect(line.id)}
              >
                <div className="flex items-start justify-between gap-2 text-sm">
                  <span className="min-w-0">{lineLabel(line)}</span>
                  <span className="shrink-0 tabular-nums">{formatPeso(line.total)}</span>
                </div>
                <div className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
                  <button
                    type="button"
                    aria-label={`One fewer ${lineLabel(line)}`}
                    className={buttonClass('ghost', 'sm')}
                    disabled={state.busy}
                    onClick={() =>
                      void state.act((current) =>
                        line.quantity > 1
                          ? client.updateLine(scope, current, line.id, { quantity: line.quantity - 1 })
                          : client.removeLine(scope, current, line.id),
                      )
                    }
                  >
                    <Minus aria-hidden="true" className="size-3" />
                  </button>
                  <QuantityField
                    line={line}
                    state={state}
                    onFocus={() => onSelect(line.id)}
                    onDone={() => {
                      // Deselected too: with a line still selected, the cart's letter keys would act on what is typed in search.
                      onSelect(null);
                      searchRef.current?.focus();
                    }}
                  />
                  <button
                    type="button"
                    aria-label={`One more ${lineLabel(line)}`}
                    className={buttonClass('ghost', 'sm')}
                    disabled={state.busy}
                    onClick={() =>
                      void state.act((current) =>
                        client.updateLine(scope, current, line.id, { quantity: line.quantity + 1 }),
                      )
                    }
                  >
                    <Plus aria-hidden="true" className="size-3" />
                  </button>
                  <span className="tabular-nums">× {formatPeso(line.unitPrice)}</span>
                  <span className="ml-auto flex gap-0.5">
                    <button
                      type="button"
                      aria-label="Line note"
                      className={buttonClass('ghost', 'sm')}
                      onClick={() => onDialog({ kind: 'note', line })}
                    >
                      <StickyNote aria-hidden="true" className="size-3" />
                    </button>
                    {state.canDiscount ? (
                      <button
                        type="button"
                        aria-label="Line discount"
                        className={buttonClass('ghost', 'sm')}
                        onClick={() => onDialog({ kind: 'lineDiscount', line })}
                      >
                        <Percent aria-hidden="true" className="size-3" />
                      </button>
                    ) : null}
                    <button
                      type="button"
                      aria-label={`Remove ${lineLabel(line)}`}
                      className={buttonClass('ghost', 'sm')}
                      disabled={state.busy}
                      onClick={() => void state.act((current) => client.removeLine(scope, current, line.id))}
                    >
                      <Trash2 aria-hidden="true" className="size-3" />
                    </button>
                  </span>
                </div>
                {line.discount ? (
                  <p className="text-xs text-muted-foreground">
                    {line.discount.kind === 'percent' ? formatPercent(line.discount.value) : 'Discount'} (
                    {line.discount.reason}) −{formatPeso(line.discountAmount)}
                  </p>
                ) : null}
                {line.note ? <p className="text-xs italic text-muted-foreground">Note: {line.note}</p> : null}
                {now !== null ? (
                  <p className="flex w-fit items-center gap-1 rounded-md bg-status-warning px-1.5 text-xs text-status-warning-foreground">
                    Price is now {formatPeso(now)}
                    <button
                      type="button"
                      className={buttonClass('ghost', 'sm')}
                      onClick={() => void state.act((current) => client.refreshLine(scope, current, line.id))}
                    >
                      <RefreshCw aria-hidden="true" className="size-3" />
                      Update
                    </button>
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <dl className="grid grid-cols-2 gap-y-0.5 border-t border-border pt-2 text-sm tabular-nums">
        {order && order.lineDiscounts + order.orderDiscount > 0 ? (
          <>
            <dt className="text-muted-foreground">Subtotal</dt>
            <dd className="text-right text-muted-foreground">{formatPeso(order.gross)}</dd>
            <dt className="text-muted-foreground">Discounts</dt>
            <dd className="text-right text-muted-foreground">
              −{formatPeso(order.lineDiscounts + order.orderDiscount)}
            </dd>
          </>
        ) : null}
        <dt className="text-base font-semibold">Total</dt>
        <dd className="text-right text-xl font-semibold">{formatPeso(order?.total ?? 0)}</dd>
      </dl>

      <div className="flex flex-wrap gap-1.5">
        {state.canDiscount ? (
          <button
            type="button"
            className={buttonClass('ghost', 'sm')}
            disabled={lines.length === 0}
            onClick={() => onDialog({ kind: 'orderDiscount' })}
          >
            <Percent aria-hidden="true" className="size-3.5" />
            {order?.discount ? 'Order discount ✓' : 'Order discount'}
          </button>
        ) : null}
        {/* Cancelling settles an order as bringing no money: the cashier's call, not the order taker's (issue #23). */}
        {state.canTakePayment ? (
          <button
            type="button"
            className={buttonClass('ghost', 'sm')}
            disabled={!order}
            onClick={() => onDialog({ kind: 'cancel' })}
          >
            <Ban aria-hidden="true" className="size-3.5" />
            Cancel
          </button>
        ) : null}
      </div>
      {/*
       * The order summary (#163): what the customer is about to pay, on paper, before they pay. Never a
       * receipt: it says so, and has no payment on it. Above Hold and Pay, as the thing done before them.
       */}
      <div className="flex flex-col gap-1">
        <ReceiptPrintButton state={receipt} className="w-full" />
        <ReceiptPrintStatus state={receipt} />
      </div>
      {state.canTakePayment ? (
        <div className="grid grid-cols-[auto_1fr] gap-2">
          <button
            type="button"
            className={buttonClass('secondary')}
            disabled={lines.length === 0 || state.busy}
            onClick={() => onDialog({ kind: 'hold' })}
          >
            <Hand aria-hidden="true" className="size-4" />
            Hold
          </button>
          <button
            type="button"
            className={cn(buttonClass('primary'), 'h-11 text-base')}
            disabled={lines.length === 0 || state.busy}
            onClick={() => onDialog({ kind: 'pay' })}
          >
            Pay {formatPeso(order?.total ?? 0)}
          </button>
        </div>
      ) : (
        // An order taker's sale ends at Hold: a cashier takes the payment (issue #23). Said, so the
        // missing Pay button does not read as a fault.
        <>
          <button
            type="button"
            className={cn(buttonClass('primary'), 'h-11 text-base')}
            disabled={lines.length === 0 || state.busy}
            onClick={() => onDialog({ kind: 'hold' })}
          >
            <Hand aria-hidden="true" className="size-4" />
            Hold for the cashier
          </button>
          <p className="text-center text-xs text-muted-foreground">A cashier takes the payment.</p>
        </>
      )}
      {/* Keeps the search box reachable for a mouse user who clicked into the cart. */}
      <button type="button" className="sr-only" onClick={() => searchRef.current?.focus()}>
        Back to search
      </button>
    </>
  );
}

/**
 * A line's quantity, as a box to type in: + and − are one at a time, and an
 * order of 20 or 200 is not twenty presses (the operator, 2026-10-02). The
 * same number `100*` sets before the item (D20), for a line already there.
 *
 * Saved when the box is left or on Enter, never per keystroke: typing "20"
 * must not save 2 on the way. No optimistic UI — the box shows the draft only
 * while it is being typed, then the quantity the server answered with.
 */
function QuantityField({
  line,
  state,
  onFocus,
  onDone,
}: {
  line: PosOrderLineView;
  state: TillState;
  /** Focus selects the line, so the cart shows which line is being changed. */
  onFocus: () => void;
  /** After Enter: where focus goes home to (D20). */
  onDone: () => void;
}) {
  const { client, scope } = state;
  const [draft, setDraft] = useState(String(line.quantity));
  // The server's answer is the quantity: a + or − press, or another till's change, shows here too.
  useEffect(() => {
    setDraft(String(line.quantity));
  }, [line.quantity]);
  const typed = parseQuantity(draft);

  const save = async () => {
    if (typed === null) {
      // ⚠ Refused in words and put back, never clamped: 99999 quietly becoming 9999 is a wrong order.
      setDraft(String(line.quantity));
      state.showError(null, QUANTITY_PROBLEM);
      return;
    }
    setDraft(String(typed));
    if (typed === line.quantity) return;
    const saved = await state.act((current) => client.updateLine(scope, current, line.id, { quantity: typed }));
    if (!saved) setDraft(String(line.quantity));
  };

  return (
    <input
      type="text"
      inputMode="numeric"
      autoComplete="off"
      aria-label={`Quantity of ${lineLabel(line)}`}
      aria-invalid={typed === null}
      className={cn(
        INPUT_CLASS,
        'h-7 w-14 px-1 text-center text-xs tabular-nums text-foreground',
        typed === null && 'border-destructive',
      )}
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onFocus={(event) => {
        // Selected whole, so typing replaces the number instead of adding digits to it.
        event.target.select();
        onFocus();
      }}
      onBlur={() => void save()}
      onKeyDown={(event) => {
        // ⚠ ↑ ↓ would move the cart's selection to another line while this box keeps the focus.
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') event.stopPropagation();
        if (event.key === 'Escape') setDraft(String(line.quantity));
        if (event.key !== 'Enter') return;
        event.preventDefault();
        // Leaving the box is what saves: one path for Enter, Tab and a click elsewhere.
        onDone();
      }}
    />
  );
}

/** The finished order: paid, or released unpaid. Print, then the next customer. */
function Receipt({
  order,
  receipt,
  autoReceipt,
  onAutoReceipt,
  nextRef,
  onNext,
}: {
  order: PosOrderView;
  /** Printing its receipt: the till's, so the shortcut and the button are one. */
  receipt: ReceiptPrintState;
  /** This device's "Always print after payment". */
  autoReceipt: boolean;
  onAutoReceipt: (on: boolean) => void;
  /** Where focus goes after a sale (`focusHome`): Enter starts the next order. */
  nextRef: RefObject<HTMLButtonElement | null>;
  onNext: () => void;
}) {
  const unpaid = order.status === 'unpaid';
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <p
        role="status"
        className={cn(
          'w-fit rounded-md px-2 py-0.5 text-sm font-semibold',
          unpaid
            ? 'bg-status-warning text-status-warning-foreground'
            : 'bg-status-success text-status-success-foreground',
        )}
      >
        {unpaid ? `Order #${order.number} — unpaid` : `Order #${order.number} — paid`}
      </p>
      {order.orderTypeName ? <p className="text-sm text-muted-foreground">{order.orderTypeName}</p> : null}
      {order.label ? <p className="text-sm text-muted-foreground">Reference: {order.label}</p> : null}
      <ul className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto text-sm">
        {order.lines.map((line) => (
          <li key={line.id} className="flex justify-between gap-2">
            <span className="min-w-0 truncate">
              {line.quantity} × {lineLabel(line)}
            </span>
            <span className="tabular-nums">{formatPeso(line.total)}</span>
          </li>
        ))}
      </ul>
      <dl className="grid grid-cols-2 gap-y-0.5 border-t border-border pt-2 text-sm tabular-nums">
        <dt className="font-semibold">Total</dt>
        <dd className="text-right font-semibold">{formatPeso(order.total)}</dd>
        {order.received !== null ? (
          <>
            <dt>Received</dt>
            <dd className="text-right">{formatPeso(order.received)}</dd>
          </>
        ) : null}
        {(order.change ?? 0) > 0 ? (
          <>
            <dt className="text-base font-semibold">Change</dt>
            <dd className="text-right text-xl font-semibold">{formatPeso(order.change ?? 0)}</dd>
          </>
        ) : null}
        {order.tip > 0 ? (
          <>
            <dt>Tip</dt>
            <dd className="text-right">{formatPeso(order.tip)}</dd>
          </>
        ) : null}
        {order.changeOwed > 0 ? (
          <>
            <dt className="font-medium">Change owed</dt>
            <dd className="text-right font-medium">{formatPeso(order.changeOwed)}</dd>
          </>
        ) : null}
      </dl>
      {receipt.usesPrinters ? (
        <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
          <input
            type="checkbox"
            className="size-4"
            checked={autoReceipt}
            onChange={(event) => onAutoReceipt(event.target.checked)}
          />
          Always print after payment, on this device
        </label>
      ) : null}
      {/* Stacked, the order panel being narrow; both as tall as each other, where it prints under them (#154). */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-col gap-1">
          <ReceiptPrintButton state={receipt} height="lg" />
          <ReceiptPrintStatus state={receipt} />
        </div>
        <button
          type="button"
          ref={nextRef}
          // biome-ignore lint/a11y/noAutofocus: after a sale, Enter starts the next one (D18).
          autoFocus
          className={cn(buttonClass('primary'), 'h-11 text-base')}
          onClick={onNext}
        >
          Next order
        </button>
      </div>
    </div>
  );
}

/**
 * Saves CSV text as a file. The reports' tables and the Items price list,
 * so both download the same way.
 */
export function downloadCsv(fileName: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  // After the click has started the download: revoking first would cancel it in some browsers.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/** Where the cashier is, for the keys and the bar (`TillZone`). */
function tillZone(dialog: Dialog, finished: boolean, lineSelected: boolean): TillZone {
  if (dialog.kind === 'pay') return 'payment';
  if (dialog.kind !== 'none') return 'dialog';
  if (finished) return 'receipt';
  return lineSelected ? 'cart' : 'search';
}
