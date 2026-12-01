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
import { refusalError } from './books.errors.js';
import type { BooksCrmLink, BooksWriteClient, InScope } from './books.repository.js';
import { BOOKS_CONTACT_DIRECTORY, BOOKS_PRISMA_WRITE } from './books.tokens.js';
import type { BooksContactDirectory } from './ports.js';

/** How many investors and loans the books read to find their recently used people. */
const RECENT_ROWS = 60;

/** The CRM reference a row holds, or null for one from before #253 not moved yet. */
export function booksContactRef(row: BooksCrmLink): ContactRef | null {
  if (!row.crmContactId) return null;
  return { contactId: row.crmContactId, companyId: row.crmCompanyId, detailId: row.crmDetailId };
}

/** The pick a form sent, or null when it sent none. */
export function booksPickOf(input: {
  crmContactId?: string | null | undefined;
  crmCompanyId?: string | null | undefined;
  crmDetailId?: string | null | undefined;
}): ContactRef | null {
  if (!input.crmContactId) return null;
  return { contactId: input.crmContactId, companyId: input.crmCompanyId ?? null, detailId: input.crmDetailId ?? null };
}

/**
 * The books' people, who are the CRM's contacts (#253): searching, recently
 * used, possible duplicates and the quick add for the picker; the link an
 * investor or a loan stores; and today's names for the overview, in one call.
 *
 * ⚠ GUARDED BY THE BOOKS' OWN KEYS (the bindings): `books:record` to pick and
 * add — held by the bookkeeper who lends and the owner who adds investors.
 * Never a CRM key (#250, Permissions).
 *
 * ⚠ THE CRM IS NEVER NEEDED TO READ THE BOOKS. Unbound or failing, picking is
 * refused with `crm_unavailable`; the overview shows the names as they were
 * saved, marked.
 */
@Injectable()
export class BooksContactService {
  private readonly logger = new Logger('BooksContacts');
  private readonly picking: ContactPicking;

  constructor(
    @Inject(BOOKS_PRISMA_WRITE) private readonly prisma: BooksWriteClient,
    /** Unbound: nobody can be picked — see `BOOKS_CONTACT_DIRECTORY`. */
    @Optional() @Inject(BOOKS_CONTACT_DIRECTORY) directory?: BooksContactDirectory,
  ) {
    this.picking = createContactPicking(directory, {
      refuse: (reason) => refusalError(reason),
      warn: (message) => this.logger.warn(message),
    });
  }

  /** Live contacts matching the term; blank, the books' recently used people (issue #167). */
  async search(scope: InScope, term: string): Promise<readonly ContactGroup[]> {
    return this.picking.search(scope.organizationId, term, () => this.recentIds(scope));
  }

  async duplicates(scope: InScope, draft: ContactDraft): Promise<readonly ContactDuplicate[]> {
    return this.picking.duplicates(scope.organizationId, draft);
  }

  /** A new CRM contact from the books' picker; the CRM's own refusals pass through with their sentence. */
  async add(scope: InScope, actorId: string, draft: ContactDraft): Promise<ContactEntry> {
    return this.picking.add(scope, actorId, draft);
  }

  /**
   * What an investor or a loan linked to this entry stores. Asked BEFORE the
   * books' lock: a slow CRM never holds the books.
   */
  async link(scope: InScope, pick: ContactRef): Promise<ContactLink> {
    return this.picking.link(scope.organizationId, pick);
  }

  /** Today's names for these rows, in ONE call. Never throws: the overview shows the names as saved instead. */
  async lookup(scope: InScope, refs: readonly (ContactRef | null)[]): Promise<ContactLookup> {
    return this.picking.lookup(scope.organizationId, refs);
  }

  /**
   * A CRM merge (#256): every loan and investor in the organization that names
   * `from` names `to` instead; the values at the time are untouched.
   *
   * ⚠ ONE INVESTOR PER CONTACT AND COMPANY: an investor whose workspace
   * already has `to` as the same investor (same company) is left on `from` —
   * moving it would make two of one. `from` still reads as `to` (the CRM
   * follows `mergedIntoId`), and the books owner sees both rows. Safe to run
   * again.
   */
  async relink(organizationId: string, from: string, to: string): Promise<number> {
    const loans = await this.prisma.booksLoan.updateMany({
      where: { organizationId, crmContactId: from },
      data: { crmContactId: to },
    });
    let investors = 0;
    const theirs = await this.prisma.booksInvestor.findMany({
      where: { organizationId, crmContactId: from },
      orderBy: [{ id: 'asc' }],
      take: 500,
    });
    // One at a time: each checks its own workspace for the same investor first.
    for (const investor of theirs) {
      const taken = await this.prisma.booksInvestor.findFirst({
        where: { workspaceId: investor.workspaceId, crmContactId: to, crmCompanyKey: investor.crmCompanyKey },
      });
      if (taken) continue;
      const moved = await this.prisma.booksInvestor.updateMany({
        where: { organizationId, workspaceId: investor.workspaceId, id: investor.id },
        data: { crmContactId: to },
      });
      investors += moved.count;
    }
    return loans.count + investors;
  }

  /** The people on the latest loans and investors, newest first. */
  private async recentIds(scope: InScope): Promise<readonly (string | null)[]> {
    const [loans, investors] = await Promise.all([
      this.prisma.booksLoan.findMany({
        where: { ...scope, crmContactId: { not: null } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: RECENT_ROWS,
      }),
      this.prisma.booksInvestor.findMany({
        where: { ...scope, crmContactId: { not: null } },
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        take: RECENT_ROWS,
      }),
    ]);
    return [...loans, ...investors]
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
      .map((row) => row.crmContactId);
  }
}
