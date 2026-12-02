'use client';

import type { AppProps } from '@kwtech/module-kit';
import { useHoldsFeature } from '@kwtech/module-kit/react';
import { BarChart3, type LucideIcon, Package, ReceiptText, Settings, ShoppingCart, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { POS_FEATURE } from '../feature-keys.js';
import { Cashier } from './components/cashier.js';
import { buttonClass } from './components/controls.js';
import { CustomersSection } from './components/customers-section.js';
import { ItemsSection } from './components/items-section.js';
import { SectionBar } from './components/layout.js';
import { OrdersSection } from './components/orders-section.js';
import { ReportsSection } from './components/reports-section.js';
import { SettingsSection } from './components/settings-section.js';
import { Till } from './components/till.js';
import type { PosClient } from './pos-client.js';
import { usePosData } from './use-pos-data.js';
import { useTill } from './use-till.js';
import { type PosSellMode, sellModeFor } from './view/take-orders.js';

type Section = 'sell' | 'orders' | 'items' | 'customers' | 'reports' | 'settings';

/**
 * Which Sell this device showed last (issue #23), per device like the order
 * panel's width: Cashier or Classic. Take orders is the phone's alone.
 */
const SELL_MODE_STORAGE_KEY = 'kwtech:pos-sell-mode';

/**
 * The Sell tabs on the full screen, in order. "Classic" is the keyboard till
 * from before issue #23. NO TAKE ORDERS here (the operator, 2026-10-29): it
 * is built for a phone, and Cashier does all it does on a big screen.
 */
const SELL_MODES: readonly { mode: PosSellMode; label: string }[] = [
  { mode: 'cashier', label: 'Cashier' },
  { mode: 'classic', label: 'Classic' },
];

function readSellMode(): string | null {
  try {
    return window.localStorage.getItem(SELL_MODE_STORAGE_KEY);
  } catch {
    // Storage is blocked: Sell opens on the default half every time, nothing worse.
    return null;
  }
}

function writeSellMode(mode: PosSellMode): void {
  try {
    window.localStorage.setItem(SELL_MODE_STORAGE_KEY, mode);
  } catch {
    // As above: remembering is a convenience.
  }
}

/**
 * The point of sale as a SUB-APP on the workspace's Apps page (docs/POS-PLAN.md).
 *
 * - Laid out by the BOX's width, never the viewport's (`@container`), because a
 *   grid cell is narrow on a wide screen: the order sits beside the items when
 *   there is room and under them when there is not.
 * - Which section is open is this component's own state, never a URL (D23): a
 *   link would leave the Apps page and close every other app running on it.
 * - A section shows only to somebody holding its key (D23): a workspace user
 *   sees Sell, Orders and Customers. Hiding is cosmetic — the API refuses too.
 * - Leaving Sell loses nothing: the till's state lives here, above the
 *   sections, and an open order is saved as it is built (D8).
 * - Says WHY when something is missing — no key to sell, no items yet, not live.
 */
export function PosApp({ organizationId, workspaceId, client }: AppProps & { client?: PosClient }) {
  const state = useTill(organizationId, workspaceId, client ? { client } : {});
  const canManageItems = useHoldsFeature(POS_FEATURE.manageItems);
  const canManageSettings = useHoldsFeature(POS_FEATURE.manageSettings);
  const canSeeReports = useHoldsFeature(POS_FEATURE.reports);
  const [section, setSection] = useState<Section>('sell');
  /** Null until read from this device, after hydration: the Apps page may render on the server first. */
  const [savedMode, setSavedMode] = useState<string | null>(null);
  useEffect(() => setSavedMode(readSellMode()), []);
  const sellMode = sellModeFor(savedMode, state.canTakePayment);
  const sellTabs = SELL_MODES.filter((one) => one.mode !== 'cashier' || state.canTakePayment);
  const chooseSellMode = (mode: PosSellMode) => {
    setSavedMode(mode);
    writeSellMode(mode);
  };
  /** An order to open in Orders, from a customer's history. */
  const [openOrderId, setOpenOrderId] = useState<string | null>(null);

  // The Orders badge (D23): pending + unpaid + change owed — what still needs somebody.
  const loadOwed = useCallback(async () => {
    const [unpaid, changeOwed] = await Promise.all([
      state.client.orders(state.scope, 'unpaid'),
      state.client.orders(state.scope, 'change_owed'),
    ]);
    return unpaid.length + changeOwed.length;
  }, [state.client, state.scope]);
  const owed = usePosData(state.scope, loadOwed, ['order'], 'Could not count the unpaid orders.');
  const badge = state.pending.length + (owed.data ?? 0);

  const sections: { key: Section; label: string; icon: LucideIcon; badge?: number }[] = [
    { key: 'sell', label: 'Sell', icon: ShoppingCart },
    { key: 'orders', label: 'Orders', icon: ReceiptText, badge },
    ...(canManageItems ? [{ key: 'items' as const, label: 'Items', icon: Package }] : []),
    { key: 'customers', label: 'Customers', icon: Users },
    ...(canSeeReports ? [{ key: 'reports' as const, label: 'Reports', icon: BarChart3 }] : []),
    ...(canManageSettings ? [{ key: 'settings' as const, label: 'Settings', icon: Settings }] : []),
  ];
  /** An order opened from somewhere else (a customer's history, the Outstanding report) shows in Orders. */
  const openOrder = (orderId: string) => {
    setOpenOrderId(orderId);
    setSection('orders');
  };
  const go = (next: Section) => {
    // ⚠ The till outlives its tab, so coming BACK to Sell reads it again: whatever an event missed is current (#50).
    if (next === 'sell' && section !== 'sell') state.refresh();
    setSection(next);
    if (next !== 'orders') setOpenOrderId(null);
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the handler only catches Esc bubbling up from a section (D23: Esc at a section's top level returns to Sell); every control inside has its own keys.
    <div
      // overflow-y-auto: below the height a section needs (its floor, see `Till` and `Cashier`), the app scrolls
      // inside its cell instead of the section's panels being drawn over each other (#273).
      className="@container flex h-full min-h-0 w-full flex-col gap-3 overflow-y-auto p-3 text-foreground"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || section === 'sell' || event.defaultPrevented) return;
        // ⚠ Esc inside a dialog closes the dialog, never the section under it.
        if (event.target instanceof Element && event.target.closest('dialog')) return;
        go('sell');
      }}
    >
      <SectionBar label="Point of sale" sections={sections} current={section} onChange={go}>
        {!state.live ? 'Not live — other tills’ changes show when you switch tabs or come back to this window.' : null}
      </SectionBar>

      {section === 'sell' ? (
        <>
          {state.error ? (
            <div
              role="alert"
              className="flex items-center justify-between gap-2 rounded-md bg-destructive/10 px-3 py-1.5 text-sm text-destructive"
            >
              {state.error}
              <button type="button" className={buttonClass('ghost', 'sm')} onClick={state.dismissError}>
                Dismiss
              </button>
            </div>
          ) : null}
          {/*
           * Cashier (issue #23: the held orders beside the till) and the keyboard till as it was, kept as an
           * option. Cashier only for somebody who may take payment; with one option left, no tabs at all.
           */}
          {sellTabs.length > 1 ? (
            <div role="tablist" aria-label="Sell" className="flex shrink-0 gap-1 self-start rounded-lg bg-muted p-1">
              {sellTabs.map(({ mode, label }) => (
                <button
                  key={mode}
                  type="button"
                  role="tab"
                  aria-selected={sellMode === mode}
                  className={buttonClass(sellMode === mode ? 'primary' : 'ghost', 'sm')}
                  onClick={() => chooseSellMode(mode)}
                >
                  {label}
                  {mode === 'cashier' && state.pending.length > 0 ? ` (${state.pending.length})` : ''}
                </button>
              ))}
            </div>
          ) : null}
          {sellMode === 'cashier' ? <Cashier state={state} /> : null}
          {sellMode === 'classic' ? <Till state={state} /> : null}
        </>
      ) : null}
      {section === 'orders' ? (
        <OrdersSection state={state} openOrderId={openOrderId} onToSell={() => go('sell')} />
      ) : null}
      {section === 'items' && canManageItems ? <ItemsSection state={state} /> : null}
      {section === 'customers' ? <CustomersSection state={state} onOpenOrder={openOrder} /> : null}
      {section === 'reports' && canSeeReports ? <ReportsSection state={state} onOpenOrder={openOrder} /> : null}
      {section === 'settings' && canManageSettings ? (
        // The Excel setup lives on Items; Settings points there for whoever may use it (issue #35).
        <SettingsSection state={state} onOpenItems={canManageItems ? () => setSection('items') : undefined} />
      ) : null}
    </div>
  );
}
