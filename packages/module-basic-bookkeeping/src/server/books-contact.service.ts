import {
  CONTACT_LOOKUP_EMPTY,
  CONTACT_LOOKUP_UNAVAILABLE,
  type ContactDraft,
  type ContactDuplicate,
  type ContactEntry,
  type ContactGroup,
  type ContactLink,
  type ContactLookup,
  type ContactRef,
  contactLinkOf,
  contactLookupOf,
  contactRefKey,
  recentContactIds,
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

  constructor(
    @Inject(BOOKS_PRISMA_WRITE) private readonly prisma: BooksWriteClient,
    /** Unbound: nobody can be picked — see `BOOKS_CONTACT_DIRECTORY`. */
    @Optional() @Inject(BOOKS_CONTACT_DIRECTORY) private readonly directory?: BooksContactDirectory,
  ) {}

  /** Live contacts matching the term; blank, the books' recently used people. */
  async search(scope: InScope, term: string): Promise<readonly ContactGroup[]> {
    const directory = this.crm();
    if (term.trim() === '') return this.recent(scope);
    return this.ask(() => directory.search(scope.organizationId, term));
  }

  /** The people on the latest loans and investors, newest first: lending again is one tap (issue #167). */
  async recent(scope: InScope): Promise<readonly ContactGroup[]> {
    const directory = this.crm();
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
    const newestFirst = [...loans, ...investors].sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
    const ids = recentContactIds(newestFirst.map((row) => row.crmContactId));
    if (ids.length === 0) return [];
    return this.ask(() => directory.groups(scope.organizationId, ids));
  }

  async duplicates(scope: InScope, draft: ContactDraft): Promise<readonly ContactDuplicate[]> {
    const directory = this.crm();
    if (draft.name.trim() === '' && !draft.phone?.trim() && !draft.email?.trim()) return [];
    return this.ask(() => directory.duplicates(scope.organizationId, draft));
  }

  /** A new CRM contact from the books' picker; the CRM's own refusals pass through with their sentence. */
  async add(scope: InScope, actorId: string, draft: ContactDraft): Promise<ContactEntry> {
    return this.crm().add(scope, actorId, draft);
  }

  /**
   * What an investor or a loan linked to this entry stores. The entry must
   * still be pickable; a detail that is not the entry's falls back to its
   * primary contact line. Asked BEFORE the books' lock: a slow CRM never
   * holds the books.
   */
  async link(scope: InScope, pick: ContactRef): Promise<ContactLink> {
    const directory = this.crm();
    const entry = await this.ask(() => directory.entry(scope.organizationId, pick.contactId, pick.companyId));
    if (!entry) throw refusalError('contact_archived');
    return contactLinkOf(entry, pick.detailId);
  }

  /** Today's names for these rows, in ONE call. Never throws: the overview shows the names as saved instead. */
  async lookup(scope: InScope, refs: readonly (ContactRef | null)[]): Promise<ContactLookup> {
    const wanted = refs.filter((ref): ref is ContactRef => ref !== null);
    if (wanted.length === 0) return CONTACT_LOOKUP_EMPTY;
    if (!this.directory) return CONTACT_LOOKUP_UNAVAILABLE;
    try {
      const unique = [...new Map(wanted.map((ref) => [contactRefKey(ref), ref])).values()];
      return contactLookupOf(await this.directory.current(scope.organizationId, unique));
    } catch (error) {
      this.logger.warn(`The CRM could not say who investors and borrowers are: ${(error as Error).message}`);
      return CONTACT_LOOKUP_UNAVAILABLE;
    }
  }

  private crm(): BooksContactDirectory {
    if (!this.directory) throw refusalError('crm_unavailable');
    return this.directory;
  }

  private async ask<T>(read: () => Promise<T>): Promise<T> {
    try {
      return await read();
    } catch (error) {
      this.logger.warn(`The CRM could not be read: ${(error as Error).message}`);
      throw refusalError('crm_unavailable');
    }
  }
}
