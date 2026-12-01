import {
  CONTACT_LOOKUP_EMPTY,
  CONTACT_LOOKUP_UNAVAILABLE,
  type ContactDraft,
  type ContactDuplicate,
  type ContactEntry,
  type ContactGroup,
  type ContactLookup,
  type ContactRef,
  contactLinkOf,
  contactLookupOf,
  contactRefKey,
  recentContactIds,
} from '@kwtech/module-kit';
import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { POS_RECENT_CUSTOMER_ORDERS } from '../domain/customers.js';
import type { PosContactDirectory } from './ports.js';
import { refusalError } from './pos.errors.js';
import type { InScope, PosPrismaClient } from './pos.repository.js';
import { POS_CONTACT_DIRECTORY, POS_PRISMA } from './pos.tokens.js';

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

  constructor(
    @Inject(POS_PRISMA) private readonly prisma: PosPrismaClient,
    /** Unbound: walk-ins only — see `POS_CONTACT_DIRECTORY`. */
    @Optional() @Inject(POS_CONTACT_DIRECTORY) private readonly directory?: PosContactDirectory,
  ) {}

  /** Live contacts matching the term; blank, the ones this store used most recently. */
  async search(scope: InScope, term: string): Promise<readonly ContactGroup[]> {
    const directory = this.crm();
    if (term.trim() === '') return this.recent(scope);
    return this.ask(() => directory.search(scope.organizationId, term));
  }

  /**
   * The contacts on this store's latest linked orders, newest first — the
   * regulars, one tap away before anything is typed.
   */
  async recent(scope: InScope): Promise<readonly ContactGroup[]> {
    const directory = this.crm();
    const orders = await this.prisma.posOrder.findMany({
      where: { ...scope, crmContactId: { not: null } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: POS_RECENT_CUSTOMER_ORDERS,
    });
    const ids = recentContactIds(orders.map((order) => order.crmContactId));
    if (ids.length === 0) return [];
    return this.ask(() => directory.groups(scope.organizationId, ids));
  }

  /** Possible duplicates of a quick add, as it is typed. Never a blocker (#250). */
  async duplicates(scope: InScope, draft: ContactDraft): Promise<readonly ContactDuplicate[]> {
    const directory = this.crm();
    if (draft.name.trim() === '' && !draft.phone?.trim() && !draft.email?.trim()) return [];
    return this.ask(() => directory.duplicates(scope.organizationId, draft));
  }

  /**
   * A new CRM contact from the till, in one step. The CRM's own refusals (the
   * plan's cap, the throttle, a bad phone) pass through with their sentence.
   */
  async add(scope: InScope, actorId: string, draft: ContactDraft): Promise<ContactEntry> {
    const directory = this.crm();
    return directory.add(scope, actorId, draft);
  }

  /**
   * What an order linked to this entry stores. The entry must still be
   * pickable (contact, company and link live); a detail that is not the
   * entry's falls back to its primary contact line.
   */
  async link(scope: InScope, pick: ContactRef): Promise<PosCustomerLink> {
    const directory = this.crm();
    const entry = await this.ask(() => directory.entry(scope.organizationId, pick.contactId, pick.companyId));
    if (!entry) throw refusalError('contact_archived');
    const link = contactLinkOf(entry, pick.detailId);
    return {
      crmContactId: link.contactId,
      crmCompanyId: link.companyId,
      crmDetailId: link.detailId,
      customerName: link.name,
      customerCompanyName: link.companyName,
      customerContact: link.contact,
    };
  }

  /**
   * Today's names and numbers for these orders' customers, in ONE call
   * whatever the number of orders. Never throws: a CRM that cannot answer
   * makes the list show the values at the time, not fail.
   */
  async lookup(scope: InScope, refs: readonly (ContactRef | null)[]): Promise<ContactLookup> {
    const wanted = refs.filter((ref): ref is ContactRef => ref !== null);
    if (wanted.length === 0) return CONTACT_LOOKUP_EMPTY;
    if (!this.directory) return CONTACT_LOOKUP_UNAVAILABLE;
    try {
      const unique = [...new Map(wanted.map((ref) => [contactRefKey(ref), ref])).values()];
      return contactLookupOf(await this.directory.current(scope.organizationId, unique));
    } catch (error) {
      this.logger.warn(`The CRM could not say who orders are for: ${(error as Error).message}`);
      return CONTACT_LOOKUP_UNAVAILABLE;
    }
  }

  /** The directory, or the refusal that says the CRM is not there. */
  private crm(): PosContactDirectory {
    if (!this.directory) throw refusalError('crm_unavailable');
    return this.directory;
  }

  /** A read from the CRM; a failure becomes "cannot be reached", not a stack trace on the till. */
  private async ask<T>(read: () => Promise<T>): Promise<T> {
    try {
      return await read();
    } catch (error) {
      this.logger.warn(`The CRM could not be read: ${(error as Error).message}`);
      throw refusalError('crm_unavailable');
    }
  }
}
