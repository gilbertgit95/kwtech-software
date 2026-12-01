import { declareScope, REQUIRED_SCOPE_METADATA } from '@kwtech/module-kit';
import { Inject, SetMetadata } from '@nestjs/common';
import { Args, Context, Int, Mutation, Query, Resolver } from '@nestjs/graphql';
import { type PosCustomerRef, posOrderCustomerRef } from '../../domain/customers.js';
import { refundState } from '../../domain/refunds.js';
import { POS_REPORT_DAYS_MAX, type PosSummary } from '../../domain/reports.js';
import type { PosContactEntry } from '../ports.js';
import { PosWriteError, refusalError } from '../pos.errors.js';
import { storedDiscount } from '../pos.lookup.js';
import type { PosModuleOptions } from '../pos.options.js';
import type { InScope, PosOrderLineRow, PosOrderRow } from '../pos.repository.js';
import { POS_OPTIONS } from '../pos.tokens.js';
import { PosAccessService } from '../pos-access.service.js';
import { PosContactService, type PosCustomerLookup } from '../pos-contact.service.js';
import { isPosOrderTab, type PosOrderDetail, type PosOrderListEntry, PosOrderService } from '../pos-order.service.js';
import { type PosOrderRef, PosOrderWriteService } from '../pos-order-write.service.js';
import { PosRefundService } from '../pos-refund.service.js';
import { type PosReport, PosReportService } from '../pos-report.service.js';
import {
  AddPosContactInputType,
  PayPosOrderInputType,
  PosContactDuplicateType,
  PosContactEntryType,
  PosContactGroupType,
  type PosCustomerNowType,
  PosDiscountInputType,
  type PosDiscountType,
  PosOrderSummaryType,
  PosOrderType,
  PosReportType,
  type PosSummaryType,
  RefundPosOrderInputType,
} from './pos.types.js';

/**
 * Orders — selling, paying, ending, refunding — and the reports.
 *
 * ## ⚠ THE SCOPE IS DECLARED ON THE CLASS (see `PosCatalogueResolver`)
 *
 * ## Where the guard is
 *
 * Every operation is guarded by its BINDING in `POS_FEATURE_REGISTRY`: taking
 * orders by `pos:sell`, settling them (pay, pay later, cancel, change owed) by
 * `pos:take_payment` (issue #23), discounts by `pos:discount`, refunds and voids by
 * `pos:refund`, the report by `pos:reports`. The services find every order BY
 * ID AND SCOPE, and every change names the VERSION the till saw.
 */
@SetMetadata(REQUIRED_SCOPE_METADATA, declareScope('workspace'))
@Resolver()
export class PosOrderResolver {
  constructor(
    private readonly orders: PosOrderService,
    private readonly writes: PosOrderWriteService,
    private readonly refunds: PosRefundService,
    private readonly reports: PosReportService,
    private readonly access: PosAccessService,
    private readonly contacts: PosContactService,
    @Inject(POS_OPTIONS) private readonly options: PosModuleOptions,
  ) {}

  // ── reading ───────────────────────────────────────────────────────────────

  /**
   * The Orders list: `tab` is the status (`all`, `paid`, `pending`, `unpaid`,
   * `change_owed` or `cancelled`), and `fromDay`..`toDay` the store's days it
   * is narrowed to — both or neither; neither is every date.
   */
  @Query(() => [PosOrderSummaryType], { name: 'posOrders' })
  async posOrders(
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('tab') tab: string,
    @Args('search', { type: () => String, nullable: true }) search?: string | null,
    @Args('crmContactId', { type: () => String, nullable: true }) crmContactId?: string | null,
    @Args('fromDay', { type: () => String, nullable: true }) fromDay?: string | null,
    @Args('toDay', { type: () => String, nullable: true }) toDay?: string | null,
  ): Promise<PosOrderSummaryType[]> {
    if (!isPosOrderTab(tab)) throw refusalError('not_found');
    // ⚠ One day without the other is refused, not read as "every date": half a period must never list everything.
    if ((fromDay == null) !== (toDay == null)) throw refusalError('invalid_period', { maxDays: POS_REPORT_DAYS_MAX });
    const scope = { organizationId, workspaceId };
    const days = fromDay != null && toDay != null ? { fromDay, toDay } : null;
    const rows = await this.orders.list(scope, tab, search ?? '', days, crmContactId ?? null);
    // Today's names for the whole page in ONE call to the CRM, never one per row.
    const lookup = await this.contacts.lookup(
      scope,
      rows.map((row) => posOrderCustomerRef(row.order)),
    );
    return rows.map((row) => renderSummary(row, lookup));
  }

  /** Null for an order that is not in this store. */
  @Query(() => PosOrderType, { name: 'posOrder', nullable: true })
  async posOrder(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('orderId') orderId: string,
  ): Promise<PosOrderType | null> {
    const scope = { organizationId, workspaceId };
    const detail = await this.orders.get(scope, orderId);
    if (!detail) return null;
    const [costsVisible, lookup] = await Promise.all([
      this.access.seesCosts(scope, this.actor(gql.req)),
      this.contacts.lookup(scope, [posOrderCustomerRef(detail.order)]),
    ]);
    return renderOrder(detail, costsVisible, lookup);
  }

  // ── selling (pos:sell) ────────────────────────────────────────────────────

  @Mutation(() => PosOrderType, { name: 'createPosOrder' })
  async createPosOrder(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('label', { type: () => String, nullable: true }) label?: string | null,
  ): Promise<PosOrderType> {
    const scope = { organizationId, workspaceId };
    const actorId = this.actor(gql.req);
    const order = await this.writes.create(scope, actorId, label ?? null);
    return this.render(scope, actorId, order.id);
  }

  /** Omit `variantId` for an item without variants. The same plain line again adds to its quantity. */
  @Mutation(() => PosOrderType, { name: 'addPosOrderLine' })
  async addPosOrderLine(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('orderId') orderId: string,
    @Args('version', { type: () => Int }) version: number,
    @Args('itemId') itemId: string,
    @Args('quantity', { type: () => Int }) quantity: number,
    @Args('variantId', { type: () => String, nullable: true }) variantId?: string | null,
  ): Promise<PosOrderType> {
    return this.write(gql, organizationId, workspaceId, { orderId, version }, (scope, actorId, ref) =>
      this.writes.addLine(scope, actorId, ref, { itemId, variantId, quantity }),
    );
  }

  /** A new quantity drops fixed discounts when you may not give discounts yourself. */
  @Mutation(() => PosOrderType, { name: 'updatePosOrderLine' })
  async updatePosOrderLine(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('orderId') orderId: string,
    @Args('version', { type: () => Int }) version: number,
    @Args('lineId') lineId: string,
    @Args('quantity', { type: () => Int, nullable: true }) quantity?: number | null,
    @Args('note', { type: () => String, nullable: true }) note?: string | null,
  ): Promise<PosOrderType> {
    return this.write(gql, organizationId, workspaceId, { orderId, version }, (scope, actorId, ref) =>
      this.writes.updateLine(scope, actorId, ref, lineId, { quantity, note }),
    );
  }

  @Mutation(() => PosOrderType, { name: 'removePosOrderLine' })
  async removePosOrderLine(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('orderId') orderId: string,
    @Args('version', { type: () => Int }) version: number,
    @Args('lineId') lineId: string,
  ): Promise<PosOrderType> {
    return this.write(gql, organizationId, workspaceId, { orderId, version }, (scope, actorId, ref) =>
      this.writes.removeLine(scope, actorId, ref, lineId),
    );
  }

  /** Re-copies the line from the item as it is now: "Price is now ₱50 · Update". */
  @Mutation(() => PosOrderType, { name: 'refreshPosOrderLine' })
  async refreshPosOrderLine(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('orderId') orderId: string,
    @Args('version', { type: () => Int }) version: number,
    @Args('lineId') lineId: string,
  ): Promise<PosOrderType> {
    return this.write(gql, organizationId, workspaceId, { orderId, version }, (scope, actorId, ref) =>
      this.writes.refreshLine(scope, actorId, ref, lineId),
    );
  }

  /**
   * Who the order is for (#252): a CRM entry — `crmContactId`, with
   * `crmCompanyId` for "Mark (Company A)" and `crmDetailId` for the number
   * picked — or free text (`name`, `contact`) for a walk-in, or neither.
   */
  @Mutation(() => PosOrderType, { name: 'setPosOrderCustomer' })
  async setPosOrderCustomer(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('orderId') orderId: string,
    @Args('version', { type: () => Int }) version: number,
    @Args('crmContactId', { type: () => String, nullable: true }) crmContactId?: string | null,
    @Args('crmCompanyId', { type: () => String, nullable: true }) crmCompanyId?: string | null,
    @Args('crmDetailId', { type: () => String, nullable: true }) crmDetailId?: string | null,
    @Args('name', { type: () => String, nullable: true }) name?: string | null,
    @Args('contact', { type: () => String, nullable: true }) contact?: string | null,
  ): Promise<PosOrderType> {
    return this.write(gql, organizationId, workspaceId, { orderId, version }, async (scope, actorId, ref) => {
      // Asked of the CRM BEFORE the order's transaction: a slow CRM never holds an order's row.
      const link = crmContactId
        ? await this.contacts.link(scope, {
            contactId: crmContactId,
            companyId: crmCompanyId ?? null,
            detailId: crmDetailId ?? null,
          })
        : null;
      return this.writes.setCustomer(scope, actorId, ref, { link, name, contact });
    });
  }

  // ── customers: the CRM's contacts (pos:sell) ─────────────────────────────

  /** The customer picker: CRM contacts by name, company, phone or e-mail; blank, the ones used here lately. */
  @Query(() => [PosContactGroupType], { name: 'posContacts' })
  async posContacts(
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('search', { type: () => String, nullable: true }) search?: string | null,
  ): Promise<PosContactGroupType[]> {
    const groups = await this.contacts.search({ organizationId, workspaceId }, search ?? '');
    return groups.map((group) => ({ ...group, entries: group.entries.map(renderEntry) }));
  }

  /** Possible duplicates of a quick add, as it is typed. Never a blocker. */
  @Query(() => [PosContactDuplicateType], { name: 'posContactDuplicates' })
  async posContactDuplicates(
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('input', { type: () => AddPosContactInputType }) input: AddPosContactInputType,
  ): Promise<PosContactDuplicateType[]> {
    const found = await this.contacts.duplicates({ organizationId, workspaceId }, { ...input });
    return found.map((duplicate) => ({
      ...duplicate,
      reasons: [...duplicate.reasons],
      entries: duplicate.entries.map(renderEntry),
    }));
  }

  /** A new CRM contact from the till, picked in the same step. Counted against the CRM's caps and throttle. */
  @Mutation(() => PosContactEntryType, { name: 'addPosContact' })
  async addPosContact(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('input', { type: () => AddPosContactInputType }) input: AddPosContactInputType,
  ): Promise<PosContactEntryType> {
    const scope = { organizationId, workspaceId };
    return renderEntry(await this.contacts.add(scope, this.actor(gql.req), { ...input }));
  }

  @Mutation(() => PosOrderType, { name: 'setPosOrderLabel' })
  async setPosOrderLabel(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('orderId') orderId: string,
    @Args('version', { type: () => Int }) version: number,
    @Args('label', { type: () => String, nullable: true }) label?: string | null,
  ): Promise<PosOrderType> {
    return this.write(gql, organizationId, workspaceId, { orderId, version }, (scope, actorId, ref) =>
      this.writes.setLabel(scope, actorId, ref, label ?? null),
    );
  }

  /** How the order is served ("Dine-in"); `null` clears it. Optional, like the reference. */
  @Mutation(() => PosOrderType, { name: 'setPosOrderType' })
  async setPosOrderType(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('orderId') orderId: string,
    @Args('version', { type: () => Int }) version: number,
    @Args('orderTypeId', { type: () => String, nullable: true }) orderTypeId?: string | null,
  ): Promise<PosOrderType> {
    return this.write(gql, organizationId, workspaceId, { orderId, version }, (scope, actorId, ref) =>
      this.writes.setOrderType(scope, actorId, ref, orderTypeId ?? null),
    );
  }

  /** Hold: the order becomes a pending one, under an optional label. */
  @Mutation(() => PosOrderType, { name: 'holdPosOrder' })
  async holdPosOrder(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('orderId') orderId: string,
    @Args('version', { type: () => Int }) version: number,
    @Args('label', { type: () => String, nullable: true }) label?: string | null,
  ): Promise<PosOrderType> {
    return this.write(gql, organizationId, workspaceId, { orderId, version }, (scope, actorId, ref) =>
      this.writes.hold(scope, actorId, ref, label ?? null, new Date()),
    );
  }

  // ── settling (pos:take_payment, issue #23) ──────────────────────────────────

  /** Idempotent on `input.clientId`: a retry answers with the order it already paid. */
  @Mutation(() => PosOrderType, { name: 'payPosOrder' })
  async payPosOrder(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('orderId') orderId: string,
    @Args('version', { type: () => Int }) version: number,
    @Args('input', { type: () => PayPosOrderInputType }) input: PayPosOrderInputType,
  ): Promise<PosOrderType> {
    return this.write(gql, organizationId, workspaceId, { orderId, version }, (scope, actorId, ref) =>
      this.writes.pay(scope, actorId, ref, { ...input }),
    );
  }

  /** Needs the customer's name and contact on the order. */
  @Mutation(() => PosOrderType, { name: 'payLaterPosOrder' })
  async payLaterPosOrder(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('orderId') orderId: string,
    @Args('version', { type: () => Int }) version: number,
  ): Promise<PosOrderType> {
    return this.write(gql, organizationId, workspaceId, { orderId, version }, (scope, actorId, ref) =>
      this.writes.payLater(scope, actorId, ref),
    );
  }

  /** A reason is required once the order has lines. */
  @Mutation(() => PosOrderType, { name: 'cancelPosOrder' })
  async cancelPosOrder(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('orderId') orderId: string,
    @Args('version', { type: () => Int }) version: number,
    @Args('reason', { type: () => String, nullable: true }) reason?: string | null,
  ): Promise<PosOrderType> {
    return this.write(gql, organizationId, workspaceId, { orderId, version }, (scope, actorId, ref) =>
      this.writes.cancel(scope, actorId, ref, reason ?? null),
    );
  }

  /** `given` (handed over) or `tip` (the customer said keep it). */
  @Mutation(() => PosOrderType, { name: 'settlePosChangeOwed' })
  async settlePosChangeOwed(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('orderId') orderId: string,
    @Args('version', { type: () => Int }) version: number,
    @Args('settlement') settlement: string,
  ): Promise<PosOrderType> {
    return this.write(gql, organizationId, workspaceId, { orderId, version }, (scope, actorId, ref) =>
      this.writes.settleChangeOwed(scope, actorId, ref, settlement),
    );
  }

  // ── discounts (pos:discount) ──────────────────────────────────────────────

  /** Omit `discount` to remove the line's discount. */
  @Mutation(() => PosOrderType, { name: 'setPosLineDiscount' })
  async setPosLineDiscount(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('orderId') orderId: string,
    @Args('version', { type: () => Int }) version: number,
    @Args('lineId') lineId: string,
    @Args('discount', { type: () => PosDiscountInputType, nullable: true }) discount?: PosDiscountInputType | null,
  ): Promise<PosOrderType> {
    return this.write(gql, organizationId, workspaceId, { orderId, version }, (scope, actorId, ref) =>
      this.writes.setLineDiscount(scope, actorId, ref, lineId, discount ? { ...discount } : null),
    );
  }

  /** Omit `discount` to remove the order's discount. */
  @Mutation(() => PosOrderType, { name: 'setPosOrderDiscount' })
  async setPosOrderDiscount(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('orderId') orderId: string,
    @Args('version', { type: () => Int }) version: number,
    @Args('discount', { type: () => PosDiscountInputType, nullable: true }) discount?: PosDiscountInputType | null,
  ): Promise<PosOrderType> {
    return this.write(gql, organizationId, workspaceId, { orderId, version }, (scope, actorId, ref) =>
      this.writes.setOrderDiscount(scope, actorId, ref, discount ? { ...discount } : null),
    );
  }

  // ── refunds and voids (pos:refund) ────────────────────────────────────────

  /** Idempotent on `input.clientId`. The order never changes: the refund is its own record. */
  @Mutation(() => PosOrderType, { name: 'refundPosOrder' })
  async refundPosOrder(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('orderId') orderId: string,
    @Args('input', { type: () => RefundPosOrderInputType }) input: RefundPosOrderInputType,
  ): Promise<PosOrderType> {
    const scope = { organizationId, workspaceId };
    const actorId = this.actor(gql.req);
    await this.refunds.refund(scope, actorId, orderId, { ...input });
    return this.render(scope, actorId, orderId);
  }

  @Mutation(() => PosOrderType, { name: 'voidPosOrder' })
  async voidPosOrder(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('orderId') orderId: string,
    @Args('version', { type: () => Int }) version: number,
    @Args('reason') reason: string,
  ): Promise<PosOrderType> {
    return this.write(gql, organizationId, workspaceId, { orderId, version }, (scope, actorId, ref) =>
      this.writes.void(scope, actorId, ref, reason),
    );
  }

  // ── reports (pos:reports) ─────────────────────────────────────────────────

  /** Store days, inclusive, `YYYY-MM-DD`: the dashboard and every report table. */
  @Query(() => PosReportType, { name: 'posReport' })
  async posReport(
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('fromDay') fromDay: string,
    @Args('toDay') toDay: string,
  ): Promise<PosReportType> {
    const scope = { organizationId, workspaceId };
    const report = await this.reports.report(scope, fromDay, toDay);
    const owed = [...report.outstanding.unpaid, ...report.outstanding.changeOwed];
    return renderReport(
      report,
      await this.contacts.lookup(
        scope,
        owed.map((row) => row.customer),
      ),
    );
  }

  // ── plumbing ──────────────────────────────────────────────────────────────

  private async write(
    gql: { req?: unknown },
    organizationId: string,
    workspaceId: string,
    ref: PosOrderRef,
    act: (scope: InScope, actorId: string, ref: PosOrderRef) => Promise<PosOrderRow>,
  ): Promise<PosOrderType> {
    const scope = { organizationId, workspaceId };
    const actorId = this.actor(gql.req);
    const order = await act(scope, actorId, ref);
    return this.render(scope, actorId, order.id);
  }

  private async render(scope: InScope, viewerId: string, orderId: string): Promise<PosOrderType> {
    const [detail, costsVisible] = await Promise.all([
      this.orders.get(scope, orderId),
      this.access.seesCosts(scope, viewerId),
    ]);
    if (!detail) throw refusalError('not_found');
    return renderOrder(detail, costsVisible, await this.contacts.lookup(scope, [posOrderCustomerRef(detail.order)]));
  }

  private actor(request: unknown): string {
    const actorId = this.options.resolveActorId?.(request);
    if (!actorId) throw new PosWriteError('not_permitted', 'Not signed in');
    return actorId;
  }
}

const iso = (date: Date | null) => (date ? date.toISOString() : null);

function renderDiscount(row: {
  discountKind: 'amount' | 'percent' | null;
  discountValue: number | null;
  discountReason: string | null;
  discountById: string | null;
  discountAt: Date | null;
}): PosDiscountType | null {
  const discount = storedDiscount(row);
  if (!discount) return null;
  return {
    kind: discount.kind,
    value: discount.value,
    reason: row.discountReason ?? '',
    givenById: row.discountById,
    givenAt: iso(row.discountAt),
  };
}

/**
 * Who a linked order is for TODAY, from a batch lookup — null for a walk-in,
 * and `unavailable` when the CRM could not be asked (the screen then shows
 * the values at the time, saying so).
 */
function renderCustomerNow(
  ref: PosCustomerRef | null,
  lookup: PosCustomerLookup,
): { customerNow: PosCustomerNowType | null; customerNowUnavailable: boolean } {
  if (!ref) return { customerNow: null, customerNowUnavailable: false };
  const current = lookup.get(ref);
  if (!current) return { customerNow: null, customerNowUnavailable: true };
  return {
    customerNow: {
      name: current.contactName,
      companyName: current.companyName,
      contact: current.contact,
      archived: current.contactArchived || current.companyArchived,
    },
    customerNowUnavailable: false,
  };
}

function renderEntry(entry: PosContactEntry): PosContactEntryType {
  return { ...entry, details: entry.details.map((detail) => ({ ...detail })) };
}

/** ⚠ `costsVisible` false strips every line's unit cost (guard rules). */
export function renderOrder(detail: PosOrderDetail, costsVisible: boolean, lookup: PosCustomerLookup): PosOrderType {
  const { order } = detail;
  const refunded = detail.refunds.reduce((sum, refund) => sum + refund.amount, 0);
  const refundedUnits = new Map<string, number>();
  for (const line of detail.refundLines) {
    refundedUnits.set(line.orderLineId, (refundedUnits.get(line.orderLineId) ?? 0) + line.quantity);
  }
  return {
    id: order.id,
    status: order.status,
    version: order.version,
    number: order.number,
    label: order.label,
    orderTypeId: order.orderTypeId,
    orderTypeName: order.orderTypeName,
    customerId: order.customerId,
    crmContactId: order.crmContactId,
    crmCompanyId: order.crmCompanyId,
    crmDetailId: order.crmDetailId,
    customerName: order.customerName,
    customerCompanyName: order.customerCompanyName,
    customerContact: order.customerContact,
    ...renderCustomerNow(posOrderCustomerRef(order), lookup),
    lines: detail.lines.map((line) => renderLine(line, costsVisible, refundedUnits.get(line.id) ?? 0)),
    gross: order.gross,
    lineDiscounts: order.lineDiscounts,
    subtotal: order.subtotal,
    discount: renderDiscount(order),
    orderDiscount: order.orderDiscount,
    total: order.total,
    paymentMethod: order.paymentMethod,
    received: order.received,
    change: order.change,
    tip: order.tip,
    paymentReference: order.paymentReference,
    changeOwed: order.changeOwed,
    changeSettlement: order.changeSettlement,
    changeSettledAt: iso(order.changeSettledAt),
    refunds: detail.refunds.map((refund) => ({
      id: refund.id,
      amount: refund.amount,
      method: refund.method,
      reason: refund.reason,
      refundedById: refund.refundedById,
      refundedAt: refund.refundedAt.toISOString(),
    })),
    refunded,
    refundState: refundState(order.total, refunded),
    createdById: order.createdById,
    createdAt: order.createdAt.toISOString(),
    finalisedAt: iso(order.finalisedAt),
    finalisedById: order.finalisedById,
    releasedUnpaid: order.releasedUnpaid,
    paidAt: iso(order.paidAt),
    paidById: order.paidById,
    cancelledAt: iso(order.cancelledAt),
    cancelReason: order.cancelReason,
    voidedAt: iso(order.voidedAt),
    voidReason: order.voidReason,
  };
}

function renderLine(line: PosOrderLineRow, costsVisible: boolean, refundedQuantity: number) {
  return {
    id: line.id,
    itemId: line.itemId,
    variantId: line.variantId,
    name: line.name,
    kind: line.kind,
    variantName: line.variantName,
    code: line.code,
    categoryName: line.categoryName,
    unitPrice: line.unitPrice,
    unitCost: costsVisible ? line.unitCost : null,
    quantity: line.quantity,
    note: line.note,
    discount: renderDiscount(line),
    discountAmount: line.discountAmount,
    gross: line.gross,
    total: line.total,
    net: line.net,
    refundedQuantity,
  };
}

function renderSummary(entry: PosOrderListEntry, lookup: PosCustomerLookup): PosOrderSummaryType {
  const { order } = entry;
  return {
    id: order.id,
    status: order.status,
    version: order.version,
    number: order.number,
    label: order.label,
    orderTypeName: order.orderTypeName,
    crmContactId: order.crmContactId,
    customerName: order.customerName,
    customerCompanyName: order.customerCompanyName,
    ...renderCustomerNow(posOrderCustomerRef(order), lookup),
    itemCount: entry.lines.reduce((sum, line) => sum + line.quantity, 0),
    total: order.total,
    changeOwed: order.changeSettledAt ? 0 : order.changeOwed,
    refunded: entry.refunded,
    createdAt: order.createdAt.toISOString(),
    finalisedAt: iso(order.finalisedAt),
    finalisedById: order.finalisedById,
    paidAt: iso(order.paidAt),
    cancelReason: order.cancelReason,
  };
}

function renderSummaryFigures(summary: PosSummary): PosSummaryType {
  return {
    orders: summary.orders,
    gross: summary.gross,
    discounts: summary.discounts,
    refunds: summary.refunds,
    netSales: summary.netSales,
    averageOrder: summary.averageOrder,
    tips: summary.tips,
    cash: summary.byMethod.cash,
    ewallet: summary.byMethod.ewallet,
    card: summary.byMethod.card,
    cashExpected: summary.cashExpected,
    profit: summary.profit,
    costCoverage: summary.costCoverage,
    unpaidReleased: summary.unpaidReleased,
    unpaidCollected: summary.unpaidCollected,
    changeOwedOutstanding: summary.changeOwedOutstanding,
    cancelled: summary.cancelled,
  };
}

function renderReport(report: PosReport, lookup: PosCustomerLookup): PosReportType {
  const owed = (rows: PosReport['outstanding']['unpaid']) =>
    rows.map(({ customer, ...row }) => ({
      ...row,
      ...renderCustomerNow(customer, lookup),
      since: row.since.toISOString(),
    }));
  return {
    fromDay: report.fromDay,
    toDay: report.toDay,
    timeZone: report.timeZone,
    summary: renderSummaryFigures(report.summary),
    previous: renderSummaryFigures(report.previous),
    previousFromDay: report.previousFromDay,
    previousToDay: report.previousToDay,
    granularity: report.granularity,
    zeroDays: { ...report.zeroDays },
    previousZeroDays: { ...report.previousZeroDays },
    series: [...report.series],
    previousSeries: [...report.previousSeries],
    byItem: [...report.byItem],
    byCategory: [...report.byCategory],
    byStaff: report.byStaff.map((row) => ({ ...row, label: row.name ?? '' })),
    byHour: [...report.byHour],
    unpaid: owed(report.outstanding.unpaid),
    changeOwed: owed(report.outstanding.changeOwed),
    truncated: report.truncated,
  };
}
