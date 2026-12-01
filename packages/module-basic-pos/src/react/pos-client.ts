'use client';

import { POS_OPERATIONS } from '../operations.js';
import { announcePosWrite, isPosWrite } from './pos-local-events.js';
import type { PosSetupMutationInput } from './view/setup.js';

/**
 * How the POS reaches the API — through the app's same-origin route handler,
 * which attaches the session. The path is a parameter because that handler
 * belongs to `module-auth`, and this module may not name its URL (PLAN §9).
 */
export const DEFAULT_GRAPHQL_PATH = '/api/auth/graphql';

type PosOperationName = keyof typeof POS_OPERATIONS;

/*
 * The shapes the API answers with, hand-written (no codegen, frontend rules).
 * ⚠ Every amount is WHOLE CENTAVOS, as the server keeps it: ₱12.50 is 1250.
 */

export interface PosScopeView {
  organizationId: string;
  workspaceId: string;
}

export interface PosCategoryView {
  id: string;
  name: string;
  sortOrder: number;
  archivedAt: string | null;
}

/** How an order is served: "Dine-in", "Takeout". Kept on the Items tab beside categories. */
export interface PosOrderTypeOptionView {
  id: string;
  name: string;
  sortOrder: number;
  /** The type a new order starts with; at most one per store. */
  isDefault: boolean;
  archivedAt: string | null;
}

export interface PosVariantView {
  id: string;
  itemId: string;
  name: string;
  code: string | null;
  price: number;
  /** Null when not entered, and when the viewer may not see costs. */
  cost: number | null;
  sortOrder: number;
  archivedAt: string | null;
  /** When it was marked not available (issue #37); null is available. */
  unavailableAt: string | null;
}

export interface PosItemView {
  id: string;
  /** `product` or `service`. */
  kind: string;
  name: string;
  code: string | null;
  description: string | null;
  price: number;
  cost: number | null;
  categoryId: string | null;
  archivedAt: string | null;
  /** When it was marked not available (issue #37); null is available. Its variants may be off on their own. */
  unavailableAt: string | null;
  variants: PosVariantView[];
}

export interface PosCatalogueView {
  categories: PosCategoryView[];
  orderTypes: PosOrderTypeOptionView[];
  items: PosItemView[];
  costsVisible: boolean;
}

/** One way a CRM contact can be reached (#252). The same shape as web-ui's `ContactPickerDetail`. */
export interface PosContactDetailView {
  id: string;
  kind: string;
  value: string;
  label: string;
  primary: boolean;
}

/** One way to pick a CRM contact: "Mark (Personal)", "Mark (Company A)". The same shape as `ContactPickerEntry`. */
export interface PosContactEntryView {
  contactId: string;
  contactName: string;
  companyId: string | null;
  companyName: string | null;
  title: string;
  label: string;
  phone: string | null;
  email: string | null;
  details: PosContactDetailView[];
}

export interface PosContactGroupView {
  contactId: string;
  name: string;
  entries: PosContactEntryView[];
}

export interface PosContactDuplicateView extends PosContactGroupView {
  reasons: string[];
}

export interface PosContactDraftView {
  name: string;
  phone?: string | null;
  email?: string | null;
  companyName?: string | null;
}

/** What a linked order's customer reads as TODAY in the CRM. */
export interface PosCustomerNowView {
  name: string;
  companyName: string | null;
  contact: string | null;
  archived: boolean;
}

/** Who an order is for: the values at the time, and today's when it is linked (#252). */
export interface PosCustomerFieldsView {
  customerName: string | null;
  customerCompanyName: string | null;
  customerNow: PosCustomerNowView | null;
  customerNowUnavailable: boolean;
}

export interface PosSettingsView {
  timeZone: string;
  /** `PosKeymap` as JSON text. */
  keymap: string;
  /** The order reference options the Reference and Hold dialogs offer (issue #30); empty for none. */
  referenceOptions: string[];
  /** The reference a new order starts with, one of `referenceOptions`; null for none. */
  defaultReference: string | null;
  /** The store's order sounds (issue #68), `PosAlertTones` as JSON text. Read with `readAlertTones`. */
  alertTones: string;
  version: number;
}

/** One person's order sounds (issue #68), each `PosAlertTones` as JSON text. */
export interface PosMyAlertTonesView {
  store: string;
  /** Null: this person follows the store's. */
  mine: string | null;
}

export interface PosDiscountView {
  /** `amount` (centavos) or `percent` (basis points). */
  kind: string;
  value: number;
  reason: string;
  givenById: string | null;
  givenAt: string | null;
}

export interface PosOrderLineView {
  id: string;
  itemId: string;
  variantId: string | null;
  name: string;
  kind: string;
  variantName: string | null;
  code: string | null;
  categoryName: string | null;
  unitPrice: number;
  unitCost: number | null;
  quantity: number;
  note: string | null;
  discount: PosDiscountView | null;
  discountAmount: number;
  gross: number;
  total: number;
  net: number;
  refundedQuantity: number;
}

export interface PosRefundView {
  id: string;
  amount: number;
  method: string;
  reason: string;
  refundedById: string;
  refundedAt: string;
}

export interface PosOrderView {
  id: string;
  /** `open`, `unpaid`, `paid`, `cancelled` or `voided`. */
  status: string;
  version: number;
  number: number | null;
  label: string | null;
  /** How it is served: the type's id, and its name as copied when set. */
  orderTypeId: string | null;
  orderTypeName: string | null;
  /** ⚠ Legacy (before #252). */
  customerId: string | null;
  crmContactId: string | null;
  crmCompanyId: string | null;
  crmDetailId: string | null;
  /** At the time: the contact's name when linked, or a walk-in's typed name. */
  customerName: string | null;
  customerCompanyName: string | null;
  customerContact: string | null;
  /** Today, from the CRM; null for a walk-in or when it cannot be reached. */
  customerNow: PosCustomerNowView | null;
  customerNowUnavailable: boolean;
  lines: PosOrderLineView[];
  gross: number;
  lineDiscounts: number;
  subtotal: number;
  discount: PosDiscountView | null;
  orderDiscount: number;
  total: number;
  paymentMethod: string | null;
  received: number | null;
  change: number | null;
  tip: number;
  paymentReference: string | null;
  changeOwed: number;
  changeSettlement: string | null;
  changeSettledAt: string | null;
  refunds: PosRefundView[];
  refunded: number;
  /** `none`, `partly` or `full`. */
  refundState: string;
  createdById: string;
  createdAt: string;
  finalisedAt: string | null;
  finalisedById: string | null;
  releasedUnpaid: boolean;
  paidAt: string | null;
  paidById: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  voidedAt: string | null;
  voidReason: string | null;
}

export interface PosOrderSummaryView {
  id: string;
  status: string;
  version: number;
  number: number | null;
  label: string | null;
  orderTypeName: string | null;
  crmContactId: string | null;
  customerName: string | null;
  customerCompanyName: string | null;
  customerNow: PosCustomerNowView | null;
  customerNowUnavailable: boolean;
  itemCount: number;
  total: number;
  changeOwed: number;
  refunded: number;
  createdAt: string;
  finalisedAt: string | null;
  finalisedById: string | null;
  paidAt: string | null;
  cancelReason: string | null;
}

export interface PosCountAmountView {
  count: number;
  amount: number;
}

export interface PosSummaryView {
  orders: number;
  gross: number;
  discounts: number;
  refunds: number;
  netSales: number;
  averageOrder: number;
  tips: number;
  cash: number;
  ewallet: number;
  card: number;
  cashExpected: number;
  profit: number | null;
  costCoverage: number;
  unpaidReleased: PosCountAmountView;
  unpaidCollected: PosCountAmountView;
  changeOwedOutstanding: PosCountAmountView;
  cancelled: PosCountAmountView;
}

export interface PosBreakdownRowView {
  key: string;
  label: string;
  quantity: number;
  net: number;
  cost: number | null;
  profit: number | null;
}

export interface PosOwedView {
  orderId: string;
  number: number | null;
  customerName: string | null;
  customerNow: PosCustomerNowView | null;
  customerNowUnavailable: boolean;
  amount: number;
  since: string;
}

export interface PosSeriesPointView {
  /** `YYYY-MM-DD` or `YYYY-MM`, by the report's granularity. */
  key: string;
  orders: number;
  sales: number;
  refunds: number;
}

/** Days with no sale, counted from the store's first sale up to today; `countedDays` 0 when none could be. */
export interface PosZeroDaysView {
  zeroDays: number;
  countedDays: number;
  /** `YYYY-MM-DD`; null when the store has never sold. */
  firstSaleDay: string | null;
}

export interface PosReportView {
  fromDay: string;
  toDay: string;
  timeZone: string;
  summary: PosSummaryView;
  previous: PosSummaryView;
  previousFromDay: string;
  previousToDay: string;
  granularity: string;
  zeroDays: PosZeroDaysView;
  previousZeroDays: PosZeroDaysView;
  series: PosSeriesPointView[];
  /** The comparison period's, bucketed the same way; lined up with `series` by position. */
  previousSeries: PosSeriesPointView[];
  byItem: PosBreakdownRowView[];
  byCategory: PosBreakdownRowView[];
  byStaff: PosBreakdownRowView[];
  byHour: { hour: number; orders: number; sales: number }[];
  unpaid: PosOwedView[];
  changeOwed: PosOwedView[];
  truncated: boolean;
}

/** How many of each item and variant the stock app says are left (INVENTORY-PLAN §6). */
export interface PosStockLevelsView {
  /** False when no stock app is connected: the till shows no counts. */
  counts: boolean;
  levels: { itemId: string; variantId: string | null; left: number | null }[];
}

/** The store's "most ordered" ranking (issue #47): 1 is the most; what is not listed has no rank. */
export interface PosRanksView {
  items: { id: string; rank: number }[];
  variants: { id: string; rank: number }[];
}

/** What a setup import did, per tab. */
export interface PosSetupOutcomeView {
  sheets: { name: string; created: number; updated: number; archived: number }[];
}

export interface PosEventView {
  /** `sync`, `catalogue`, `customers`, `settings`, `order` or `stock`. */
  kind: string;
  orderId: string | null;
  actorId: string | null;
}

/** Which order, at which version: every change names both, and an older version is refused. */
export interface PosOrderRefView {
  id: string;
  version: number;
}

export interface PosItemInput {
  id?: string | null;
  kind: string;
  name: string;
  code?: string | null;
  /** Null or empty clears it; omitted leaves it as it is. */
  description?: string | null;
  price: number;
  cost?: number | null;
  categoryId?: string | null;
  variants?: { id?: string | null; name: string; code?: string | null; price: number; cost?: number | null }[] | null;
}

export interface PosPaymentInput {
  method: string;
  received: number;
  tip?: number | null;
  changeOwed?: number | null;
  reference?: string | null;
  clientId: string;
}

export interface PosDiscountInput {
  kind: string;
  value: number;
  reason: string;
}

export interface PosRefundInput {
  /** `restock`: the units went back on the shelf ("Put back in stock?"). */
  lines?: { lineId: string; quantity: number; restock?: boolean }[] | null;
  amount?: number | null;
  method: string;
  reason: string;
  clientId: string;
}

/** One method per operation. Every error is a sentence for a person. */
export interface PosClient {
  catalogue(scope: PosScopeView, includeArchived?: boolean): Promise<PosCatalogueView>;
  stockLevels(scope: PosScopeView): Promise<PosStockLevelsView>;
  /** "Most ordered first" (issue #47). Read once per sell view, never on a live event. */
  ranks(scope: PosScopeView): Promise<PosRanksView>;
  saveItem(scope: PosScopeView, input: PosItemInput): Promise<PosItemView>;
  setItemArchived(scope: PosScopeView, itemId: string, archived: boolean): Promise<PosItemView>;
  /** "Not available" (false) or back on sale (true), for items and variants at once: all or nothing (issue #37). */
  setAvailability(
    scope: PosScopeView,
    target: { itemIds: readonly string[]; variantIds: readonly string[] },
    available: boolean,
  ): Promise<{ items: number; variants: number }>;
  saveCategory(
    scope: PosScopeView,
    name: string,
    categoryId?: string | null,
    sortOrder?: number | null,
  ): Promise<PosCategoryView>;
  setCategoryArchived(scope: PosScopeView, categoryId: string, archived: boolean): Promise<PosCategoryView>;
  saveOrderTypeOption(
    scope: PosScopeView,
    name: string,
    orderTypeId?: string | null,
    sortOrder?: number | null,
  ): Promise<PosOrderTypeOptionView>;
  setOrderTypeOptionArchived(
    scope: PosScopeView,
    orderTypeId: string,
    archived: boolean,
  ): Promise<PosOrderTypeOptionView>;
  setDefaultOrderType(scope: PosScopeView, orderTypeId: string | null): Promise<PosOrderTypeOptionView | null>;
  /** CRM contacts for the picker (#252); '' answers the ones used here lately. */
  contacts(scope: PosScopeView, search: string): Promise<PosContactGroupView[]>;
  contactDuplicates(scope: PosScopeView, draft: PosContactDraftView): Promise<PosContactDuplicateView[]>;
  addContact(scope: PosScopeView, draft: PosContactDraftView): Promise<PosContactEntryView>;
  settings(scope: PosScopeView): Promise<PosSettingsView>;
  saveSettings(scope: PosScopeView, keymap: string | null): Promise<PosSettingsView>;
  /** The store's setup from Excel (issue #35): typed rows, planned again and written in one transaction. */
  importSetup(scope: PosScopeView, input: PosSetupMutationInput): Promise<PosSetupOutcomeView>;
  /** The whole list, in order; empty removes them. The keymap is left alone. */
  saveReferenceOptions(
    scope: PosScopeView,
    options: readonly string[],
    defaultReference?: string | null,
  ): Promise<PosSettingsView>;
  /** The store's order sounds (issue #68), `PosAlertTones` as JSON text. */
  saveAlertTones(scope: PosScopeView, tones: string): Promise<PosSettingsView>;
  /** The viewer's own order sounds and the store's. */
  myAlertTones(scope: PosScopeView): Promise<PosMyAlertTonesView>;
  /** The viewer's own order sounds as JSON text; null follows the store's again. */
  saveMyAlertTones(scope: PosScopeView, tones: string | null): Promise<PosMyAlertTonesView>;

  /** `tab` is the status; `days` the store's days it is narrowed to, or null for every date. */
  orders(
    scope: PosScopeView,
    tab: string,
    search?: string | null,
    crmContactId?: string | null,
    days?: { fromDay: string; toDay: string } | null,
  ): Promise<PosOrderSummaryView[]>;
  order(scope: PosScopeView, orderId: string): Promise<PosOrderView | null>;
  createOrder(scope: PosScopeView, label?: string | null): Promise<PosOrderView>;
  addLine(
    scope: PosScopeView,
    order: PosOrderRefView,
    itemId: string,
    variantId: string | null,
    quantity: number,
  ): Promise<PosOrderView>;
  updateLine(
    scope: PosScopeView,
    order: PosOrderRefView,
    lineId: string,
    input: { quantity?: number | null; note?: string | null },
  ): Promise<PosOrderView>;
  removeLine(scope: PosScopeView, order: PosOrderRefView, lineId: string): Promise<PosOrderView>;
  refreshLine(scope: PosScopeView, order: PosOrderRefView, lineId: string): Promise<PosOrderView>;
  setCustomer(scope: PosScopeView, order: PosOrderRefView, input: PosCustomerInput): Promise<PosOrderView>;
  setLabel(scope: PosScopeView, order: PosOrderRefView, label: string | null): Promise<PosOrderView>;
  /** How the order is served; `null` clears it. */
  setOrderType(scope: PosScopeView, order: PosOrderRefView, orderTypeId: string | null): Promise<PosOrderView>;
  /** Hold: sets the order aside as a pending one. The only way a pending order is made. */
  hold(scope: PosScopeView, order: PosOrderRefView, label: string | null): Promise<PosOrderView>;
  pay(scope: PosScopeView, order: PosOrderRefView, input: PosPaymentInput): Promise<PosOrderView>;
  payLater(scope: PosScopeView, order: PosOrderRefView): Promise<PosOrderView>;
  cancel(scope: PosScopeView, order: PosOrderRefView, reason: string | null): Promise<PosOrderView>;
  settleChangeOwed(scope: PosScopeView, order: PosOrderRefView, settlement: 'given' | 'tip'): Promise<PosOrderView>;
  setLineDiscount(
    scope: PosScopeView,
    order: PosOrderRefView,
    lineId: string,
    discount: PosDiscountInput | null,
  ): Promise<PosOrderView>;
  setOrderDiscount(
    scope: PosScopeView,
    order: PosOrderRefView,
    discount: PosDiscountInput | null,
  ): Promise<PosOrderView>;
  refund(scope: PosScopeView, orderId: string, input: PosRefundInput): Promise<PosOrderView>;
  void(scope: PosScopeView, order: PosOrderRefView, reason: string): Promise<PosOrderView>;
  report(scope: PosScopeView, fromDay: string, toDay: string): Promise<PosReportView>;
}

export function createPosClient(options: { graphqlPath?: string } = {}): PosClient {
  const path = options.graphqlPath ?? DEFAULT_GRAPHQL_PATH;

  /**
   * One request shape for every call, answering the operation's own field.
   * Throws the API's FIRST error message: the refusals are written for a
   * reader, and one — the conflict — is what the till compares against.
   */
  async function call<T>(
    operation: Exclude<PosOperationName, 'posEvents'>,
    scope: PosScopeView,
    variables: Record<string, unknown> = {},
  ): Promise<T> {
    let response: Response;
    try {
      response = await fetch(path, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          query: POS_OPERATIONS[operation],
          variables: { organizationId: scope.organizationId, workspaceId: scope.workspaceId, ...variables },
        }),
        cache: 'no-store',
      });
    } catch {
      // ⚠ The till is ONLINE ONLY (POS-PLAN §1): say so, never pretend it saved.
      throw new Error('Cannot reach the server — nothing was saved. Check the connection and try again.');
    }
    if (!response.ok) {
      throw new Error(response.status === 401 ? 'Your session has ended. Sign in again.' : 'Cannot reach the server.');
    }
    const body = (await response.json()) as { data?: Record<string, unknown>; errors?: { message: string }[] };
    if (body.errors?.length) throw new Error(body.errors[0]?.message ?? 'The request was refused.');
    if (!body.data || !(operation in body.data)) throw new Error('The server returned no data.');
    const answer = body.data[operation];
    /*
     * Saved: this page's other screens hear it NOW, not when (or if) the
     * socket brings the server's copy back (issue #50, `pos-local-events.ts`).
     * An order write answers with the order, which names it.
     */
    if (isPosWrite(operation)) {
      const id = typeof answer === 'object' && answer !== null ? (answer as { id?: unknown }).id : null;
      announcePosWrite(scope, operation, typeof id === 'string' ? id : null);
    }
    return answer as T;
  }

  const ref = (order: PosOrderRefView) => ({ orderId: order.id, version: order.version });

  return {
    catalogue: (scope, includeArchived = false) => call('posCatalogue', scope, { includeArchived }),
    stockLevels: (scope) => call('posStockLevels', scope, {}),
    ranks: (scope) => call('posRanks', scope, {}),
    saveItem: (scope, input) => call('savePosItem', scope, { input }),
    setItemArchived: (scope, itemId, archived) => call('setPosItemArchived', scope, { itemId, archived }),
    setAvailability: (scope, target, available) =>
      call('setPosAvailability', scope, { itemIds: target.itemIds, variantIds: target.variantIds, available }),
    saveCategory: (scope, name, categoryId = null, sortOrder = null) =>
      call('savePosCategory', scope, { name, categoryId, sortOrder }),
    setCategoryArchived: (scope, categoryId, archived) =>
      call('setPosCategoryArchived', scope, { categoryId, archived }),
    saveOrderTypeOption: (scope, name, orderTypeId = null, sortOrder = null) =>
      call('savePosOrderTypeOption', scope, { name, orderTypeId, sortOrder }),
    setOrderTypeOptionArchived: (scope, orderTypeId, archived) =>
      call('setPosOrderTypeOptionArchived', scope, { orderTypeId, archived }),
    setDefaultOrderType: (scope, orderTypeId) => call('setPosDefaultOrderType', scope, { orderTypeId }),
    contacts: (scope, search) => call('posContacts', scope, { search }),
    contactDuplicates: (scope, draft) => call('posContactDuplicates', scope, { input: contactInput(draft) }),
    addContact: (scope, draft) => call('addPosContact', scope, { input: contactInput(draft) }),
    settings: (scope) => call('posSettings', scope),
    saveSettings: (scope, keymap) => call('savePosSettings', scope, { keymap }),
    importSetup: (scope, input) => call('importPosSetup', scope, { input }),
    saveReferenceOptions: (scope, options, defaultReference = null) =>
      call('savePosReferenceOptions', scope, { options, defaultReference }),
    saveAlertTones: (scope, tones) => call('savePosAlertTones', scope, { tones }),
    myAlertTones: (scope) => call('posMyAlertTones', scope),
    saveMyAlertTones: (scope, tones) => call('savePosMyAlertTones', scope, { tones }),

    orders: (scope, tab, search = null, crmContactId = null, days = null) =>
      call('posOrders', scope, {
        tab,
        search,
        crmContactId,
        fromDay: days?.fromDay ?? null,
        toDay: days?.toDay ?? null,
      }),
    order: (scope, orderId) => call('posOrder', scope, { orderId }),
    createOrder: (scope, label = null) => call('createPosOrder', scope, { label }),
    addLine: (scope, order, itemId, variantId, quantity) =>
      call('addPosOrderLine', scope, { ...ref(order), itemId, variantId, quantity }),
    updateLine: (scope, order, lineId, input) =>
      call('updatePosOrderLine', scope, {
        ...ref(order),
        lineId,
        quantity: input.quantity ?? null,
        note: input.note ?? null,
      }),
    removeLine: (scope, order, lineId) => call('removePosOrderLine', scope, { ...ref(order), lineId }),
    refreshLine: (scope, order, lineId) => call('refreshPosOrderLine', scope, { ...ref(order), lineId }),
    setCustomer: (scope, order, input) =>
      call('setPosOrderCustomer', scope, {
        ...ref(order),
        crmContactId: input.crmContactId ?? null,
        crmCompanyId: input.crmCompanyId ?? null,
        crmDetailId: input.crmDetailId ?? null,
        name: input.name ?? null,
        contact: input.contact ?? null,
      }),
    setLabel: (scope, order, label) => call('setPosOrderLabel', scope, { ...ref(order), label }),
    setOrderType: (scope, order, orderTypeId) => call('setPosOrderType', scope, { ...ref(order), orderTypeId }),
    hold: (scope, order, label) => call('holdPosOrder', scope, { ...ref(order), label }),
    pay: (scope, order, input) => call('payPosOrder', scope, { ...ref(order), input }),
    payLater: (scope, order) => call('payLaterPosOrder', scope, ref(order)),
    cancel: (scope, order, reason) => call('cancelPosOrder', scope, { ...ref(order), reason }),
    settleChangeOwed: (scope, order, settlement) => call('settlePosChangeOwed', scope, { ...ref(order), settlement }),
    setLineDiscount: (scope, order, lineId, discount) =>
      call('setPosLineDiscount', scope, { ...ref(order), lineId, discount }),
    setOrderDiscount: (scope, order, discount) => call('setPosOrderDiscount', scope, { ...ref(order), discount }),
    refund: (scope, orderId, input) => call('refundPosOrder', scope, { orderId, input }),
    void: (scope, order, reason) => call('voidPosOrder', scope, { ...ref(order), reason }),
    report: (scope, fromDay, toDay) => call('posReport', scope, { fromDay, toDay }),
  };
}

/**
 * Who an order is for: a CRM entry (`crmContactId`, with `crmCompanyId` for
 * "Mark (Company A)" and `crmDetailId` for the number picked), or a walk-in's
 * typed `name` and `contact`, or nothing.
 */
export interface PosCustomerInput {
  crmContactId?: string | null;
  crmCompanyId?: string | null;
  crmDetailId?: string | null;
  name?: string | null;
  contact?: string | null;
}

/** A draft as the server's input takes it: every field present. */
function contactInput(draft: PosContactDraftView) {
  return {
    name: draft.name,
    phone: draft.phone ?? null,
    email: draft.email ?? null,
    companyName: draft.companyName ?? null,
  };
}
