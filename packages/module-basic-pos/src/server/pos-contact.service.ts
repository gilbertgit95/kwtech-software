import {
  type ContactDraft,
  type ContactDuplicate,
  type ContactEntry,
  type ContactGroup,
  type ContactLookup,
  type ContactPicking,
  type ContactRef,
  createContactPicking,
} from '@kwtech/module-kit';
import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { POS_RECENT_CUSTOMER_ORDERS } from '../domain/customers.js';
import type { PosContactDirectory } from './ports.js';
import { refusalError } from './pos.errors.js';
import type { InScope, PosPrismaClient, PosWriteClient } from './pos.repository.js';
import { POS_CONTACT_DIRECTORY, POS_PRISMA, POS_PRISMA_WRITE } from './pos.tokens.js';

/** What a linked order stores: the references, and the values at the time. */
export interface PosCustomerLink {
  crmContactId: string;
  crmCompanyId: string | null;
  crmDetailId: string | null;
  customerName: string;
  customerCompanyName: string | null;
  customerContact: string | null;
}

/**
 * The till's customers, which are the CRM's contacts (#252): searching,
 * recently used, possible duplicates and the quick add for the picker; the
 * link an order stores; and today's names for a page of orders, in one call.
 *
 * ⚠ GUARDED BY THE POS'S OWN KEYS (the bindings): a cashier picks and adds a
 * customer with `pos:sell`, never a CRM key (#250, Permissions).
 *
 * ⚠ THE CRM IS NEVER REQUIRED TO SELL. Unbound or failing, picking a customer
 * is refused with `crm_unavailable` — and a walk-in, typed or not, still
 * works; a list still shows every order, with the values it was saved with.
 */
@Injectable()
export class PosContactService {
  private readonly logger = new Logger('PosContacts');
  private readonly picking: ContactPicking;

  constructor(
    @Inject(POS_PRISMA) private readonly prisma: PosPrismaClient,
    @Inject(POS_PRISMA_WRITE) private readonly writes: PosWriteClient,
    /** Unbound: walk-ins only — see `POS_CONTACT_DIRECTORY`. */
    @Optional() @Inject(POS_CONTACT_DIRECTORY) directory?: PosContactDirectory,
  ) {
    this.picking = createContactPicking(directory, {
      refuse: (reason) => refusalError(reason),
      warn: (message) => this.logger.warn(message),
    });
  }

  /** Live contacts matching the term; blank, the ones this store used most recently. */
  async search(scope: InScope, term: string): Promise<readonly ContactGroup[]> {
    return this.picking.search(scope.organizationId, term, () => this.recentIds(scope));
  }

  /** The regulars, one tap away before anything is typed: the contacts on this store's latest linked orders. */
  async recent(scope: InScope): Promise<readonly ContactGroup[]> {
    return this.search(scope, '');
  }

  /** Possible duplicates of a quick add, as it is typed. Never a blocker (#250). */
  async duplicates(scope: InScope, draft: ContactDraft): Promise<readonly ContactDuplicate[]> {
    return this.picking.duplicates(scope.organizationId, draft);
  }

  /** A new CRM contact from the till, in one step, under the CRM's caps and throttle. */
  async add(scope: InScope, actorId: string, draft: ContactDraft): Promise<ContactEntry> {
    return this.picking.add(scope, actorId, draft);
  }

  /**
   * What an order linked to this entry stores. The entry must still be
   * pickable (contact, company and link live); a detail that is not the
   * entry's falls back to its primary contact line.
   */
  async link(scope: InScope, pick: ContactRef): Promise<PosCustomerLink> {
    const link = await this.picking.link(scope.organizationId, pick);
    return {
      crmContactId: link.contactId,
      crmCompanyId: link.companyId,
      crmDetailId: link.detailId,
      customerName: link.name,
      customerCompanyName: link.companyName,
      customerContact: link.contact,
    };
  }

  /** Today's names and numbers for these orders' customers, in ONE call. Never throws. */
  async lookup(scope: InScope, refs: readonly (ContactRef | null)[]): Promise<ContactLookup> {
    return this.picking.lookup(scope.organizationId, refs);
  }

  /**
   * A CRM merge (#256): every order in the organization that names `from`
   * names `to` instead. The values at the time on each order are untouched.
   * Safe to run again: a second call finds none left.
   */
  async relink(organizationId: string, from: string, to: string): Promise<number> {
    const moved = await this.writes.posOrder.updateMany({
      where: { organizationId, crmContactId: from },
      data: { crmContactId: to },
    });
    return moved.count;
  }

  /** The contacts on this store's latest linked orders, newest first. */
  private async recentIds(scope: InScope): Promise<readonly (string | null)[]> {
    const orders = await this.prisma.posOrder.findMany({
      where: { ...scope, crmContactId: { not: null } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: POS_RECENT_CUSTOMER_ORDERS,
    });
    return orders.map((order) => order.crmContactId);
  }
}
