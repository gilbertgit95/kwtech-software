import {
  type ContactDraft,
  type ContactDuplicate,
  type ContactEntry,
  type ContactGroup,
  type ContactLink,
  type ContactLookup,
  type ContactPicking,
  type ContactRef,
  createContactPicking,
} from '@kwtech/module-kit';
import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import type { StockSupplierDirectory } from './ports.js';
import { refusalError } from './stock.errors.js';
import type { InScope, StockMoveRow, StockPrismaClient, StockWriteClient } from './stock.repository.js';
import { STOCK_PRISMA, STOCK_PRISMA_WRITE, STOCK_SUPPLIER_DIRECTORY } from './stock.tokens.js';

/** How many receipts stock reads to find its recently used suppliers. */
const RECENT_RECEIPTS = 80;

/** The CRM reference a movement holds, or null for a typed supplier or none. */
export function stockSupplierRef(
  row: Pick<StockMoveRow, 'crmContactId' | 'crmCompanyId' | 'crmDetailId'>,
): ContactRef | null {
  if (!row.crmContactId) return null;
  return { contactId: row.crmContactId, companyId: row.crmCompanyId, detailId: row.crmDetailId };
}

/**
 * Stock's suppliers, who are the CRM's contacts (#255): the picker's search,
 * recently used suppliers, duplicates and quick add; the link a receipt
 * stores; and today's names for an item's history, in one call. module-kit's
 * `createContactPicking` does the work; this is its Nest seat.
 *
 * ⚠ The CRM is never needed to receive: a supplier can always be typed.
 */
@Injectable()
export class StockSupplierService {
  private readonly logger = new Logger('StockSuppliers');
  private readonly picking: ContactPicking;

  constructor(
    @Inject(STOCK_PRISMA) private readonly prisma: StockPrismaClient,
    @Inject(STOCK_PRISMA_WRITE) private readonly writes: StockWriteClient,
    /** Unbound: suppliers are typed in — see `STOCK_SUPPLIER_DIRECTORY`. */
    @Optional() @Inject(STOCK_SUPPLIER_DIRECTORY) directory?: StockSupplierDirectory,
  ) {
    this.picking = createContactPicking(directory, {
      refuse: (reason) => refusalError(reason),
      warn: (message) => this.logger.warn(message),
    });
  }

  /** Live contacts matching the term; blank, the suppliers of stock's latest picked receipts. */
  async search(scope: InScope, term: string): Promise<readonly ContactGroup[]> {
    return this.picking.search(scope.organizationId, term, () => this.recentIds(scope));
  }

  async duplicates(scope: InScope, draft: ContactDraft): Promise<readonly ContactDuplicate[]> {
    return this.picking.duplicates(scope.organizationId, draft);
  }

  /** A new CRM contact from the receive form, under the CRM's caps and throttle. */
  async add(scope: InScope, actorId: string, draft: ContactDraft): Promise<ContactEntry> {
    return this.picking.add(scope, actorId, draft);
  }

  /** What a receipt from this entry stores. Asked before the movement's transaction. */
  async link(scope: InScope, pick: ContactRef): Promise<ContactLink> {
    return this.picking.link(scope.organizationId, pick);
  }

  /** Today's names for these movements' suppliers, in ONE call. Never throws. */
  async lookup(scope: InScope, refs: readonly (ContactRef | null)[]): Promise<ContactLookup> {
    return this.picking.lookup(scope.organizationId, refs);
  }

  /**
   * A CRM merge (#256): every row in the organization that names `from`
   * names `to` instead; the values at the time are untouched. Safe to run
   * again: a second call finds none left.
   */
  async relink(organizationId: string, from: string, to: string): Promise<number> {
    const moved = await this.writes.stockMove.updateMany({
      where: { organizationId, crmContactId: from },
      data: { crmContactId: to },
    });
    return moved.count;
  }

  private async recentIds(scope: InScope): Promise<readonly (string | null)[]> {
    const rows = await this.prisma.stockMove.findMany({
      where: { ...scope, crmContactId: { not: null } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: RECENT_RECEIPTS,
    });
    return rows.map((row) => row.crmContactId);
  }
}
