'use client';

import { cn, LIST_ITEM, LIST_KEYS } from '@kwtech/web-ui/react';
import { type CSSProperties, useEffect, useId, useRef, useState } from 'react';
import { useNow } from '../use-now.js';
import { useOrderAlerts } from '../use-order-alerts.js';
import type { TillState } from '../use-till.js';
import { posCustomerLine } from '../view/customer.js';
import { formatPeso } from '../view/money.js';
import { WAITING_COLUMN_RULES, WAITING_COLUMN_STORAGE_KEY } from '../view/order-panel.js';
import {
  canLeaveOrder,
  heldOrderDetail,
  heldOrderTitle,
  type PosWaitUrgency,
  waitMinutes,
  waitText,
  waitUrgency,
} from '../view/take-orders.js';
import { MySoundsDialog } from './alert-tones-editor.js';
import { ChangeBadge, HIGHLIGHT_CARD, HIGHLIGHT_TRANSITION, SoundsBlockedNote, SoundsButton } from './order-alerts.js';
import { PanelEdgeHandle, readPanelWidth } from './panel-edge-handle.js';
import { Till } from './till.js';
import { WaitBadge } from './wait-badge.js';

/**
 * CASHIER (issue #23): the full screen at the cashier's window. Every held
 * order waits in a column of its own, oldest first, and the till beside it is
 * where one is opened, checked, changed if need be, and paid.
 *
 * - **Live.** The column is `state.pending`, which every order write re-reads
 *   (`posEvents`), so an order a seller holds on a phone appears here at once,
 *   and one paid at another till leaves.
 * - **Oldest first, and loudest.** In a restaurant a table pays after it has
 *   eaten, so the order that has waited longest is the one to look at: each
 *   card is coloured by how long it has waited (`waitUrgency`), and its time
 *   ticks on its own (`useNow`), so "12 min" becomes "13 min" untouched.
 * - **The till is the keyboard till** (`Till`), not a copy of it: payment,
 *   change owed, discounts and the receipt are already right there, with
 *   their keys. Opening an order puts it on the till, as Pending always has.
 * - **Changes draw the eye** (issue #68): a new order slides in lit, an
 *   updated one lights up, and the order panel lights as an order opens on
 *   it — or changes there under the cashier. With a sound, while this screen
 *   is the one showing (`useOrderAlerts`).
 * - Only for somebody who may take payment; `PosApp` does not offer it to
 *   anybody else, and the bindings refuse them regardless.
 */
export function Cashier({ state }: { state: TillState }) {
  const open = state.order?.status === 'open' ? state.order : null;
  const now = useNow();
  const oldest = state.pending[0];
  const columnId = useId();
  /*
   * The column's width, dragged by its RIGHT edge like the order panel's left
   * (the operator, 2026-10-29). Read in the initialiser so it arrives at its
   * remembered width; the Apps page renders the POS only after hydration.
   */
  const [columnWidth, setColumnWidth] = useState(() =>
    readPanelWidth(WAITING_COLUMN_RULES, WAITING_COLUMN_STORAGE_KEY),
  );
  const root = useRef<HTMLDivElement>(null);
  const { highlights, soundBlocked } = useOrderAlerts(state, root);
  const [soundsOpen, setSoundsOpen] = useState(false);
  /** The order panel lit for a moment: an order just opened on it, or changed there under the cashier. */
  const [panelLit, setPanelLit] = useState(false);
  const lightPanel = () => setPanelLit(true);
  useEffect(() => {
    if (!panelLit) return;
    const timer = setTimeout(() => setPanelLit(false), PANEL_LIGHT_MS);
    return () => clearTimeout(timer);
  }, [panelLit]);
  // The open order changed elsewhere (a seller added to it): the panel lights, as its card does.
  const openChanged = open ? highlights.get(open.id) === 'updated' : false;
  useEffect(() => {
    if (openChanged) setPanelLit(true);
  }, [openChanged]);

  const openOrder = (orderId: string) => {
    if (open?.id === orderId) return;
    // ⚠ An order never held is listed nowhere: putting another one on the till would strand it.
    if (!canLeaveOrder(open, state.pending)) {
      state.showError(
        new Error('The till has an order that is not held yet. Pay it or hold it first, so it is not lost.'),
        '',
      );
      return;
    }
    // Lit only once the order is there: on a failure the panel still shows the last one, and must not look new.
    void state.resume(orderId).then((opened) => {
      if (opened) lightPanel();
    });
  };

  return (
    // A floor, not min-h-0 (#273): squeezed below it the panels overlapped; now the app scrolls. Stacked, it is
    // the waiting list (max-h-64) and the gap above the till's own stacked floor (44rem); side by side, the till's.
    <div ref={root} className="flex min-h-[61rem] flex-1 flex-col gap-3 @4xl:min-h-[28rem] @4xl:flex-row">
      <section
        id={columnId}
        aria-label="Waiting for payment"
        // A variable the side-by-side layout reads: an inline `width` would also size the stacked one.
        style={{ '--pos-waiting-width': `${columnWidth}px` } as CSSProperties}
        className="relative flex max-h-64 min-h-0 shrink-0 flex-col gap-2 rounded-lg border border-border bg-card p-3 @4xl:max-h-none @4xl:w-[var(--pos-waiting-width)] @4xl:max-w-[40%]"
      >
        <PanelEdgeHandle
          panelId={columnId}
          label="Resize the orders waiting for payment"
          width={columnWidth}
          rules={WAITING_COLUMN_RULES}
          storageKey={WAITING_COLUMN_STORAGE_KEY}
          shownClass="@4xl:flex"
          onResize={setColumnWidth}
        />
        <div>
          <h2 className="flex items-center justify-between gap-2 text-sm font-semibold">
            <span className="flex items-baseline gap-2">
              Waiting for payment
              <span className="text-xs font-normal text-muted-foreground tabular-nums">{state.pending.length}</span>
            </span>
            <SoundsButton state={state} onOpen={() => setSoundsOpen(true)} />
          </h2>
          <p className="text-xs text-muted-foreground">
            {oldest && now
              ? `Oldest first · the oldest has waited ${waitText(waitMinutes(oldest.createdAt, now))}`
              : 'Oldest first'}
          </p>
        </div>
        {soundBlocked ? <SoundsBlockedNote /> : null}
        {state.pending.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nothing is waiting. Orders held on the phones and at the counter show here at once.
          </p>
        ) : (
          <ul className="flex min-h-0 flex-col gap-2 overflow-y-auto p-0.5" {...LIST_KEYS}>
            {state.pending.map((held) => {
              const current = held.id === open?.id;
              const minutes = now ? waitMinutes(held.createdAt, now) : null;
              const urgency = minutes === null ? 'new' : waitUrgency(minutes);
              const change = highlights.get(held.id);
              return (
                <li key={held.id}>
                  <button
                    type="button"
                    {...LIST_ITEM}
                    aria-current={current ? 'true' : undefined}
                    onClick={() => openOrder(held.id)}
                    className={cn(
                      'flex w-full flex-col gap-1 rounded-md border border-l-4 px-3 py-2 text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      HIGHLIGHT_TRANSITION,
                      URGENCY_CARD[urgency],
                      current ? 'ring-2 ring-ring ring-offset-1 ring-offset-card' : null,
                      change ? HIGHLIGHT_CARD[change] : null,
                    )}
                  >
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate font-semibold">{heldOrderTitle(held)}</span>
                        {change ? <ChangeBadge change={change} /> : null}
                      </span>
                      <span className="shrink-0 font-semibold tabular-nums">{formatPeso(held.total)}</span>
                    </span>
                    <span className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate text-muted-foreground">
                        {held.label && posCustomerLine(held) ? `${posCustomerLine(held)} · ` : ''}
                        {heldOrderDetail(held)}
                        {current ? ' · on the till' : ''}
                      </span>
                      {minutes === null ? null : <WaitBadge minutes={minutes} />}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      {/* The order panel's light (issue #68): a ring that fades, the same primary as the cards. */}
      <Till state={state} orderLit={panelLit} />
      <MySoundsDialog open={soundsOpen} state={state} onClose={() => setSoundsOpen(false)} />
    </div>
  );
}

/** How long the order panel stays lit after an order opens on it: a glance, not a distraction. */
const PANEL_LIGHT_MS = 1_500;

/*
 * ── urgency colours ───────────────────────────────────────────────────────
 *
 * ⚠ FROM THE THEME'S PRIMARY, in rising strength — never the status colours.
 * Those are fixed across every palette on purpose (web-ui `base.css`: "error"
 * stays red on the forest theme), so they would ignore the theme picker; and
 * an order waiting is not an error. A tint of `primary` follows whichever
 * palette, light or dark, the person picked (the operator, 2026-10-29).
 */

/**
 * The card's edge and wash, by urgency: calm, then stronger, then solid. Exported for the phone's Cashier
 * (issue #69): one set of colours for both screens.
 */
export const URGENCY_CARD: Record<PosWaitUrgency, string> = {
  new: 'border-border border-l-primary/25',
  waiting: 'border-border border-l-primary/60',
  long: 'border-primary/50 border-l-primary bg-primary/5',
  overdue: 'border-primary border-l-primary bg-primary/10',
};
