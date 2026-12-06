import { Inject, Injectable, Optional } from '@nestjs/common';
import { CRM_PHONE_KINDS, crmSearchDetailKey, prepareCrmDetail } from '../domain/details.js';
import {
  type CrmDuplicateHit,
  type CrmDuplicateReason,
  crmDuplicateNameProbes,
  crmNameLikeness,
  rankCrmDuplicates,
} from '../domain/duplicates.js';
import { type CrmEntryDetail, type CrmPickEntry, crmPickEntries, primaryOf } from '../domain/entries.js';
import { type CrmNamePeriod, crmNameHistory } from '../domain/history.js';
import { crmMemberLinkState } from '../domain/members.js';
import { prepareCrmCompanyNumber } from '../domain/profile.js';
import {
  type CrmCursor,
  crmPageSize,
  crmSearchTokens,
  decodeCrmCursor,
  encodeCrmCursor,
  escapeLikePattern,
} from '../domain/search.js';
import type { CrmDetailKind, CrmMemberLinkState } from '../types.js';
import {
  CRM_NAME_ORDER,
  type CrmChangeRow,
  type CrmCompanyCondition,
  type CrmCompanyContactRow,
  type CrmCompanyRow,
  type CrmContactCondition,
  type CrmContactRow,
  type CrmDetailRow,
  type CrmNameCondition,
  type CrmNamedListWhere,
  type CrmPrismaClient,
} from './crm.repository.js';
import { CRM_MEMBER_DIRECTORY, CRM_PEOPLE_DIRECTORY, CRM_PRISMA } from './crm.tokens.js';
import type { CrmMember, CrmMemberDirectory, CrmPeopleDirectory } from './ports.js';

/**
 * Reading the CRM: lists, search, one record with everything on its page, the
 * possible duplicates and the change log.
 *
 * ⚠ EVERY READ NAMES THE ORGANIZATION. The caller passes the organization of
 * the workspace the guard checked; an id from anywhere else reads as not found.
 */

export interface CrmOrg {
  organizationId: string;
}

export interface CrmListQuery {
  search?: string | null | undefined;
  /** True: the archive instead of the live records. */
  archived?: boolean | null | undefined;
  cursor?: string | null | undefined;
  limit?: number | null | undefined;
}

export interface CrmPage<T> {
  items: readonly T[];
  nextCursor: string | null;
}

export interface CrmContactSummary {
  id: string;
  name: string;
  /** #268: shown beside the name in the list, and found by search. */
  nickname: string;
  countryCode: string | null;
  archivedAt: Date | null;
  /** The live companies they belong to, by name. */
  companies: readonly string[];
  phone: string | null;
  email: string | null;
}

export interface CrmCompanySummary {
  id: string;
  name: string;
  countryCode: string | null;
  archivedAt: Date | null;
  contactCount: number;
  phone: string | null;
  email: string | null;
}

export interface CrmCompanyContactView {
  row: CrmCompanyContactRow;
  contactName: string;
  contactArchived: boolean;
  companyName: string;
  companyArchived: boolean;
  phone: string | null;
  email: string | null;
}

export interface CrmContactDuplicate {
  contactId: string;
  name: string;
  reasons: readonly CrmDuplicateReason[];
  archived: boolean;
  entries: readonly CrmPickEntry[];
}

export interface CrmCompanyDuplicate {
  companyId: string;
  name: string;
  /** So "Acme (Japan)" and "Acme (Philippines)" read apart in the hint. */
  countryCode: string | null;
  reasons: readonly CrmDuplicateReason[];
  archived: boolean;
  phone: string | null;
  email: string | null;
}

/**
 * The account a contact is linked to (#284), as its page shows it. `state`
 * comes from the membership port on THIS read: a member who left shows
 * `former_member`, and with the port unbound `unknown` (no name either).
 */
export interface CrmLinkedMemberView {
  userId: string;
  displayName: string | null;
  email: string | null;
  state: CrmMemberLinkState;
}

/** A member the link picker offers, and which contact already has them (#284). */
export interface CrmLinkableMember extends CrmMember {
  linkedContactId: string | null;
  linkedContactName: string | null;
}

/** How many members one picker search shows. */
export const CRM_MEMBER_SEARCH_MAX = 20;

export interface CrmContactPageView {
  contact: CrmContactRow;
  /** #284: the linked account, or null. */
  member: CrmLinkedMemberView | null;
  details: readonly CrmDetailRow[];
  companies: ReadonlyArray<{ row: CrmCompanyContactRow; company: CrmCompanyRow; details: readonly CrmDetailRow[] }>;
  entries: readonly CrmPickEntry[];
  nameHistory: readonly CrmNamePeriod[];
  duplicates: readonly CrmContactDuplicate[];
}

export interface CrmCompanyPageView {
  company: CrmCompanyRow;
  details: readonly CrmDetailRow[];
  contacts: ReadonlyArray<{ row: CrmCompanyContactRow; contact: CrmContactRow; details: readonly CrmDetailRow[] }>;
  nameHistory: readonly CrmNamePeriod[];
  duplicates: readonly CrmCompanyDuplicate[];
}

/**
 * A company as the adding form has it so far (#268): its country tells two
 * same-named companies apart, and its org number and TIN find the same one
 * under another name.
 */
export interface CrmCompanyProbe {
  name: string;
  countryCode?: string | null | undefined;
  registrationNumber?: string | null | undefined;
  taxId?: string | null | undefined;
}

/** A detail the adding form has typed so far, to look for the same phone or e-mail. */
export interface CrmDetailProbe {
  kind: string;
  value: string;
}

/** How many links a Company contacts list sorts in memory before paging. */
export const CRM_LINK_LIST_MAX = 2000;
/** How many search hits by detail or company feed one name search. */
const SEARCH_HITS_MAX = 200;
/** How many changes one record's log shows. */
export const CRM_CHANGES_MAX = 200;

@Injectable()
export class CrmService {
  constructor(
    @Inject(CRM_PRISMA) private readonly prisma: CrmPrismaClient,
    /** Unbound: no names in the change log — see `CRM_PEOPLE_DIRECTORY`. */
    @Optional() @Inject(CRM_PEOPLE_DIRECTORY) private readonly people?: CrmPeopleDirectory,
    /** Unbound: links read as "unknown", and the picker offers nobody — see `CRM_MEMBER_DIRECTORY`. */
    @Optional() @Inject(CRM_MEMBER_DIRECTORY) private readonly members?: CrmMemberDirectory,
  ) {}

  // ── the account link (#284) ───────────────────────────────────────────────

  /**
   * The account behind a contact's link, as of now. Null for no link. Asked
   * of the membership port every time: a link is only ever as good as the
   * membership behind it.
   */
  async linkedMember(org: CrmOrg, userId: string | null): Promise<CrmLinkedMemberView | null> {
    if (userId === null) return null;
    if (!this.members) return { userId, displayName: null, email: null, state: 'unknown' };
    const [found] = await this.members.describe(org.organizationId, [userId]);
    if (!found || found.userId !== userId) return { userId, displayName: null, email: null, state: 'former_member' };
    return {
      userId,
      displayName: found.displayName,
      email: found.email,
      state: crmMemberLinkState(found.isMember),
    };
  }

  /**
   * Which of these accounts are CURRENT members. Empty when the port is
   * unbound: an unknown answer links nobody, in every app (fail closed).
   */
  async currentMembers(org: CrmOrg, userIds: readonly string[]): Promise<ReadonlySet<string>> {
    const asked = [...new Set(userIds)];
    if (!this.members || asked.length === 0) return new Set();
    const found = await this.members.describe(org.organizationId, asked);
    return new Set(found.filter((one) => one.isMember && asked.includes(one.userId)).map((one) => one.userId));
  }

  /**
   * Current members for the link picker, each with the contact that already
   * has them, so the picker shows "linked to Ana Cruz" instead of offering a
   * link the database would refuse. Empty when the port is unbound.
   */
  async linkableMembers(org: CrmOrg, term: string): Promise<readonly CrmLinkableMember[]> {
    if (!this.members) return [];
    const found = await this.members.search(org.organizationId, term.trim(), CRM_MEMBER_SEARCH_MAX);
    // One read per member: at most CRM_MEMBER_SEARCH_MAX, each an indexed unique lookup.
    const linked = await Promise.all(
      found.map((member) => this.prisma.crmContact.findFirst({ where: { ...org, userId: member.userId } })),
    );
    return found.map((member, index) => ({
      ...member,
      linkedContactId: linked[index]?.id ?? null,
      linkedContactName: linked[index]?.name ?? null,
    }));
  }

  // ── contacts ──────────────────────────────────────────────────────────────

  async listContacts(org: CrmOrg, query: CrmListQuery): Promise<CrmPage<CrmContactSummary>> {
    const term = query.search?.trim() ?? '';
    const conditions: CrmContactCondition[] = [];
    if (term !== '') {
      const ids = await this.contactIdsByDetailOrCompany(org, term);
      const tokens = crmSearchTokens(term);
      // A nickname is found as a name is (#268): "gigi" finds Virginia.
      conditions.push({ OR: [nameContains(tokens), nicknameContains(tokens), { id: { in: ids } }] });
    }
    const page = await this.namedPage(this.prisma.crmContact, org, query, conditions);
    return { items: await this.contactSummaries(org, page.rows), nextCursor: page.nextCursor };
  }

  /** Null for a contact that is not this organization's — one answer, whatever the reason. */
  async contactPage(org: CrmOrg, contactId: string): Promise<CrmContactPageView | null> {
    const contact = await this.prisma.crmContact.findFirst({ where: { ...org, id: contactId } });
    if (!contact) return null;

    const links = await this.prisma.crmCompanyContact.findMany({
      where: { ...org, contactId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    const [companies, details, changes] = await Promise.all([
      this.companiesById(
        org,
        links.map((link) => link.companyId),
      ),
      this.prisma.crmDetail.findMany({
        where: {
          ...org,
          OR: [{ contactId: { in: [contactId] } }, { companyContactId: { in: links.map((l) => l.id) } }],
        },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      }),
      this.prisma.crmChange.findMany({
        where: { ...org, contactId, field: 'name' },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        take: CRM_CHANGES_MAX,
      }),
    ]);

    const personal = details.filter((detail) => detail.contactId === contactId);
    const atCompanies = links
      .map((row) => {
        const company = companies.get(row.companyId);
        return company
          ? { row, company, details: details.filter((detail) => detail.companyContactId === row.id) }
          : null;
      })
      .filter((link) => link !== null)
      .sort((a, b) => a.company.nameKey.localeCompare(b.company.nameKey));

    const entries = crmPickEntries(
      contact,
      personal.filter(isLive).map(entryDetail),
      atCompanies
        .filter((link) => isLive(link.row) && isLive(link.company))
        .map((link) => ({
          companyContactId: link.row.id,
          companyId: link.company.id,
          companyName: link.company.name,
          title: link.row.title,
          details: link.details.filter(isLive).map(entryDetail),
        })),
    );
    const duplicates = await this.contactDuplicates(
      org,
      contact.name,
      details.filter(isLive).map((detail) => ({ kind: detail.kind, value: detail.value })),
      contactId,
    );
    return {
      contact,
      member: await this.linkedMember(org, contact.userId),
      details: personal,
      companies: atCompanies,
      entries,
      nameHistory: crmNameHistory(changes, contact.name, contact.createdAt),
      duplicates,
    };
  }

  // ── companies ─────────────────────────────────────────────────────────────

  async listCompanies(org: CrmOrg, query: CrmListQuery): Promise<CrmPage<CrmCompanySummary>> {
    const term = query.search?.trim() ?? '';
    const conditions: CrmCompanyCondition[] = [];
    if (term !== '') {
      const ids = await this.companyIdsByDetail(org, term);
      const either: CrmCompanyCondition[] = [nameContains(crmSearchTokens(term)), { id: { in: ids } }];
      // Its org number or TIN, typed with or without the dashes (#268).
      const number = prepareCrmCompanyNumber(term);
      if (!('refused' in number) && number.key && number.key.length >= 3) {
        const key = escapeLikePattern(number.key);
        either.push({ registrationKey: { contains: key } }, { taxIdKey: { contains: key } });
      }
      conditions.push({ OR: either });
    }
    const page = await this.namedPage(this.prisma.crmCompany, org, query, conditions);
    return { items: await this.companySummaries(org, page.rows), nextCursor: page.nextCursor };
  }

  async companyPage(org: CrmOrg, companyId: string): Promise<CrmCompanyPageView | null> {
    const company = await this.prisma.crmCompany.findFirst({ where: { ...org, id: companyId } });
    if (!company) return null;

    const links = await this.prisma.crmCompanyContact.findMany({
      where: { ...org, companyId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    const [contacts, details, changes] = await Promise.all([
      this.contactsById(
        org,
        links.map((link) => link.contactId),
      ),
      this.prisma.crmDetail.findMany({
        where: {
          ...org,
          OR: [{ companyId: { in: [companyId] } }, { companyContactId: { in: links.map((l) => l.id) } }],
        },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      }),
      this.prisma.crmChange.findMany({
        where: { ...org, companyId, field: 'name' },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        take: CRM_CHANGES_MAX,
      }),
    ]);
    const own = details.filter((detail) => detail.companyId === companyId);
    const people = links
      .map((row) => {
        const contact = contacts.get(row.contactId);
        return contact ? { row, contact, details: details.filter((d) => d.companyContactId === row.id) } : null;
      })
      .filter((link) => link !== null)
      .sort((a, b) => a.contact.nameKey.localeCompare(b.contact.nameKey));
    // A company's own rename only: a contact renamed inside it logs its own row.
    const renames = changes.filter((change) => change.contactId === null);
    return {
      company,
      details: own,
      contacts: people,
      nameHistory: crmNameHistory(renames, company.name, company.createdAt),
      duplicates: await this.companyDuplicates(
        org,
        company,
        own.filter(isLive).map((detail) => ({ kind: detail.kind, value: detail.value })),
        companyId,
      ),
    };
  }

  // ── company contacts ──────────────────────────────────────────────────────

  /**
   * The links, by company and then by person. Sorted in memory: the order
   * needs both names, which live in two tables, and an organization's links
   * are a few thousand at most (`CRM_LINK_LIST_MAX`).
   */
  async listCompanyContacts(org: CrmOrg, query: CrmListQuery): Promise<CrmPage<CrmCompanyContactView>> {
    const term = query.search?.trim() ?? '';
    const archived = query.archived ? { not: null as null } : null;
    let either: { contactIds: Set<string>; companyIds: Set<string> } | null = null;
    if (term !== '') {
      const tokens = crmSearchTokens(term);
      const [byName, companies] = await Promise.all([
        this.prisma.crmContact.findMany({
          where: { ...org, archivedAt: null, AND: [nameContains(tokens)] },
          orderBy: CRM_NAME_ORDER,
          take: SEARCH_HITS_MAX,
        }),
        this.prisma.crmCompany.findMany({
          where: { ...org, archivedAt: null, AND: [nameContains(tokens)] },
          orderBy: CRM_NAME_ORDER,
          take: SEARCH_HITS_MAX,
        }),
      ]);
      either = {
        contactIds: new Set(byName.map((row) => row.id)),
        companyIds: new Set(companies.map((row) => row.id)),
      };
      if (either.contactIds.size === 0 && either.companyIds.size === 0) return { items: [], nextCursor: null };
    }

    const links = (
      await this.prisma.crmCompanyContact.findMany({
        where: { ...org, archivedAt: archived ?? null },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        take: CRM_LINK_LIST_MAX,
      })
    ).filter((link) => !either || either.contactIds.has(link.contactId) || either.companyIds.has(link.companyId));

    const [contacts, companies] = await Promise.all([
      this.contactsById(
        org,
        links.map((link) => link.contactId),
      ),
      this.companiesById(
        org,
        links.map((link) => link.companyId),
      ),
    ]);
    const keyed = links
      .map((row) => {
        const contact = contacts.get(row.contactId);
        const company = companies.get(row.companyId);
        if (!contact || !company) return null;
        return { row, contact, company, key: `${company.nameKey}\u0000${contact.nameKey}` };
      })
      .filter((link) => link !== null)
      .sort((a, b) => a.key.localeCompare(b.key) || a.row.id.localeCompare(b.row.id));

    const after = decodeCrmCursor(query.cursor);
    const start = after
      ? keyed.findIndex((link) => link.key > after.nameKey || (link.key === after.nameKey && link.row.id > after.id))
      : 0;
    const size = crmPageSize(query.limit);
    const slice = start < 0 ? [] : keyed.slice(start, start + size);
    const last = slice[slice.length - 1];
    const more = start >= 0 && start + size < keyed.length;

    const details = await this.prisma.crmDetail.findMany({
      where: {
        ...org,
        archivedAt: null,
        OR: [
          { companyContactId: { in: slice.map((link) => link.row.id) } },
          { contactId: { in: slice.map((link) => link.contact.id) } },
        ],
      },
    });
    return {
      items: slice.map((link) => {
        const own = details.filter((detail) => detail.companyContactId === link.row.id).map(entryDetail);
        const personal = details.filter((detail) => detail.contactId === link.contact.id).map(entryDetail);
        return {
          row: link.row,
          contactName: link.contact.name,
          contactArchived: link.contact.archivedAt !== null,
          companyName: link.company.name,
          companyArchived: link.company.archivedAt !== null,
          phone: primaryOf(own, CRM_PHONE_KINDS) ?? primaryOf(personal, CRM_PHONE_KINDS),
          email: primaryOf(own, ['email']) ?? primaryOf(personal, ['email']),
        };
      }),
      nextCursor: more && last ? encodeCrmCursor({ nameKey: last.key, id: last.row.id }) : null,
    };
  }

  /** One link with the names it shows — what a link mutation answers with. */
  async companyContactView(org: CrmOrg, id: string): Promise<CrmCompanyContactView | null> {
    const row = await this.prisma.crmCompanyContact.findFirst({ where: { ...org, id } });
    if (!row) return null;
    const [contact, company, details] = await Promise.all([
      this.prisma.crmContact.findFirst({ where: { ...org, id: row.contactId } }),
      this.prisma.crmCompany.findFirst({ where: { ...org, id: row.companyId } }),
      this.prisma.crmDetail.findMany({
        where: {
          ...org,
          archivedAt: null,
          OR: [{ companyContactId: { in: [row.id] } }, { contactId: { in: [row.contactId] } }],
        },
      }),
    ]);
    if (!contact || !company) return null;
    const own = details.filter((detail) => detail.companyContactId === row.id).map(entryDetail);
    const personal = details.filter((detail) => detail.contactId === row.contactId).map(entryDetail);
    return {
      row,
      contactName: contact.name,
      contactArchived: contact.archivedAt !== null,
      companyName: company.name,
      companyArchived: company.archivedAt !== null,
      phone: primaryOf(own, CRM_PHONE_KINDS) ?? primaryOf(personal, CRM_PHONE_KINDS),
      email: primaryOf(own, ['email']) ?? primaryOf(personal, ['email']),
    };
  }

  /** One detail of this organization, or null. */
  async detail(org: CrmOrg, id: string): Promise<CrmDetailRow | null> {
    return this.prisma.crmDetail.findFirst({ where: { ...org, id } });
  }

  // ── possible duplicates ───────────────────────────────────────────────────

  /**
   * Contacts that may be the same person as the one being typed or viewed:
   * the same or a similar name, or a shared phone or e-mail. Archived ones are
   * included and marked — a person typed in again after being archived is the
   * most likely duplicate of all.
   */
  async contactDuplicates(
    org: CrmOrg,
    name: string,
    probes: readonly CrmDetailProbe[],
    excludeId: string | null = null,
  ): Promise<readonly CrmContactDuplicate[]> {
    const hits = new Map<string, { name: string; reasons: Set<CrmDuplicateReason>; archived: boolean }>();
    const add = (row: CrmContactRow, reason: CrmDuplicateReason) => {
      if (row.id === excludeId) return;
      const hit = hits.get(row.id) ?? { name: row.name, reasons: new Set(), archived: row.archivedAt !== null };
      hit.reasons.add(reason);
      hits.set(row.id, hit);
    };

    const nameProbes = crmDuplicateNameProbes(name);
    if (nameProbes.length > 0) {
      const byName = await this.prisma.crmContact.findMany({
        where: { ...org, OR: nameProbes.map((probe) => ({ nameKey: { startsWith: probe } })) },
        orderBy: CRM_NAME_ORDER,
        take: 40,
      });
      for (const row of byName) {
        const likeness = crmNameLikeness(name, row.name);
        if (likeness) add(row, likeness);
      }
    }

    const byDetail = await this.detailMatches(org, probes);
    if (byDetail.length > 0) {
      const linkIds = byDetail.flatMap((detail) => (detail.companyContactId ? [detail.companyContactId] : []));
      const links = linkIds.length
        ? await this.prisma.crmCompanyContact.findMany({ where: { ...org, id: { in: linkIds } } })
        : [];
      const contactOf = new Map(links.map((link) => [link.id, link.contactId]));
      const owners = byDetail.flatMap((detail) => {
        const contactId = detail.contactId ?? (detail.companyContactId ? contactOf.get(detail.companyContactId) : null);
        return contactId ? [{ contactId, reason: detailReason(detail.kind) }] : [];
      });
      const contacts = await this.contactsById(
        org,
        owners.map((owner) => owner.contactId),
      );
      for (const owner of owners) {
        const row = contacts.get(owner.contactId);
        if (row) add(row, owner.reason);
      }
    }

    const ranked = rankCrmDuplicates(
      [...hits].map(([id, hit]): CrmDuplicateHit => ({ id, name: hit.name, reasons: [...hit.reasons] })),
    );
    const entries = await this.entriesFor(
      org,
      ranked.map((hit) => hit.id),
    );
    return ranked.map((hit) => ({
      contactId: hit.id,
      name: hit.name,
      reasons: hit.reasons,
      archived: hits.get(hit.id)?.archived ?? false,
      entries: entries.get(hit.id) ?? [],
    }));
  }

  /**
   * Companies that may be the same: the same or a similar name, a shared
   * telephone, e-mail or address, or the same org number or TIN (#268).
   *
   * ⚠ A COUNTRY TELLS TWO COMPANIES APART (#268): the same name, or the same
   * number, in two different countries is two companies, and is not offered.
   * When either one has no country, it still is — that is the case to judge.
   */
  async companyDuplicates(
    org: CrmOrg,
    probe: CrmCompanyProbe,
    probes: readonly CrmDetailProbe[],
    excludeId: string | null = null,
  ): Promise<readonly CrmCompanyDuplicate[]> {
    const country = probe.countryCode?.trim() || null;
    const elsewhere = (row: CrmCompanyRow) =>
      country !== null && row.countryCode !== null && row.countryCode !== country;
    const hits = new Map<string, { row: CrmCompanyRow; reasons: Set<CrmDuplicateReason> }>();
    const add = (row: CrmCompanyRow, reason: CrmDuplicateReason) => {
      if (row.id === excludeId) return;
      const hit = hits.get(row.id) ?? { row, reasons: new Set() };
      hit.reasons.add(reason);
      hits.set(row.id, hit);
    };
    const nameProbes = crmDuplicateNameProbes(probe.name);
    if (nameProbes.length > 0) {
      const byName = await this.prisma.crmCompany.findMany({
        where: { ...org, OR: nameProbes.map((key) => ({ nameKey: { startsWith: key } })) },
        orderBy: CRM_NAME_ORDER,
        take: 40,
      });
      for (const row of byName) {
        const likeness = crmNameLikeness(probe.name, row.name);
        if (likeness && !elsewhere(row)) add(row, likeness);
      }
    }
    const registration = numberKey(probe.registrationNumber);
    const taxId = numberKey(probe.taxId);
    const byNumber: CrmCompanyCondition[] = [
      ...(registration ? [{ registrationKey: registration }] : []),
      ...(taxId ? [{ taxIdKey: taxId }] : []),
    ];
    if (byNumber.length > 0) {
      const rows = await this.prisma.crmCompany.findMany({
        where: { ...org, OR: byNumber },
        orderBy: CRM_NAME_ORDER,
        take: 20,
      });
      for (const row of rows) {
        if (elsewhere(row)) continue;
        if (registration && row.registrationKey === registration) add(row, 'same_registration');
        if (taxId && row.taxIdKey === taxId) add(row, 'same_tax_id');
      }
    }
    const byDetail = (await this.detailMatches(org, probes)).filter((detail) => detail.companyId !== null);
    const companies = await this.companiesById(
      org,
      byDetail.flatMap((detail) => (detail.companyId ? [detail.companyId] : [])),
    );
    for (const detail of byDetail) {
      const row = detail.companyId ? companies.get(detail.companyId) : undefined;
      if (row && !elsewhere(row)) add(row, detailReason(detail.kind));
    }

    const ranked = rankCrmDuplicates(
      [...hits].map(([id, hit]): CrmDuplicateHit => ({ id, name: hit.row.name, reasons: [...hit.reasons] })),
    );
    const details = ranked.length
      ? await this.prisma.crmDetail.findMany({
          where: { ...org, archivedAt: null, companyId: { in: ranked.map((hit) => hit.id) } },
        })
      : [];
    return ranked.map((hit) => {
      const own = details.filter((detail) => detail.companyId === hit.id).map(entryDetail);
      return {
        companyId: hit.id,
        name: hit.name,
        countryCode: hits.get(hit.id)?.row.countryCode ?? null,
        reasons: hit.reasons,
        archived: hits.get(hit.id)?.row.archivedAt !== null,
        phone: primaryOf(own, CRM_PHONE_KINDS),
        email: primaryOf(own, ['email']),
      };
    });
  }

  // ── pick entries ──────────────────────────────────────────────────────────

  /**
   * Every live way to pick each of these contacts — "Mark (Personal)",
   * "Mark (Company A)" — in three reads, whatever the number of contacts.
   */
  async entriesFor(org: CrmOrg, contactIds: readonly string[]): Promise<ReadonlyMap<string, readonly CrmPickEntry[]>> {
    const result = new Map<string, readonly CrmPickEntry[]>();
    if (contactIds.length === 0) return result;
    const ids = [...new Set(contactIds)];
    const [contacts, links] = await Promise.all([
      this.contactsById(org, ids),
      this.prisma.crmCompanyContact.findMany({ where: { ...org, contactId: { in: ids }, archivedAt: null } }),
    ]);
    const [companies, details] = await Promise.all([
      this.companiesById(
        org,
        links.map((link) => link.companyId),
      ),
      this.prisma.crmDetail.findMany({
        where: {
          ...org,
          archivedAt: null,
          OR: [{ contactId: { in: ids } }, { companyContactId: { in: links.map((link) => link.id) } }],
        },
      }),
    ]);
    for (const id of ids) {
      const contact = contacts.get(id);
      if (!contact) continue;
      const personal = details.filter((detail) => detail.contactId === id).map(entryDetail);
      const relationships = links
        .filter((link) => link.contactId === id)
        .flatMap((link) => {
          const company = companies.get(link.companyId);
          if (!company || company.archivedAt !== null) return [];
          return [
            {
              companyContactId: link.id,
              companyId: company.id,
              companyName: company.name,
              title: link.title,
              details: details.filter((detail) => detail.companyContactId === link.id).map(entryDetail),
            },
          ];
        });
      result.set(id, crmPickEntries(contact, personal, relationships));
    }
    return result;
  }

  // ── the change log ────────────────────────────────────────────────────────

  /** The full log of one contact or company, newest first, with names. `crm:manage` only (bound). */
  async changes(
    org: CrmOrg,
    target: { contactId?: string | null | undefined; companyId?: string | null | undefined },
  ): Promise<{ rows: readonly CrmChangeRow[]; names: ReadonlyMap<string, string> }> {
    if (!target.contactId && !target.companyId) return { rows: [], names: new Map() };
    const where = target.contactId
      ? { ...org, contactId: target.contactId }
      : { ...org, companyId: target.companyId ?? '' };
    const rows = await this.prisma.crmChange.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: CRM_CHANGES_MAX,
    });
    return { rows, names: await this.names(rows.map((row) => row.actorId)) };
  }

  /** Account names, or an empty map when nobody answers. */
  async names(userIds: readonly string[]): Promise<ReadonlyMap<string, string>> {
    const unique = [...new Set(userIds)];
    if (!this.people || unique.length === 0) return new Map();
    const found = await this.people.describe(unique);
    return new Map(found.map((person) => [person.userId, person.displayName]));
  }

  // ── internals ─────────────────────────────────────────────────────────────

  /** One page of contacts or companies, by name, resumed after the cursor. */
  private async namedPage<Row extends { id: string; nameKey: string }, Condition>(
    delegate: {
      findMany(args: {
        where: CrmNamedListWhere<Condition | CrmNameCondition>;
        orderBy: typeof CRM_NAME_ORDER;
        take: number;
      }): Promise<Row[]>;
    },
    org: CrmOrg,
    query: CrmListQuery,
    conditions: Condition[],
  ): Promise<{ rows: readonly Row[]; nextCursor: string | null }> {
    const size = crmPageSize(query.limit);
    const after = decodeCrmCursor(query.cursor);
    const and: Array<Condition | CrmNameCondition> = after ? [...conditions, afterCursor(after)] : conditions;
    const rows = await delegate.findMany({
      where: { ...org, archivedAt: query.archived ? { not: null } : null, AND: and },
      orderBy: CRM_NAME_ORDER,
      // One more than the page: whether there is a next page, without a count.
      take: size + 1,
    });
    const page = rows.slice(0, size);
    const last = page[page.length - 1];
    return {
      rows: page,
      nextCursor: rows.length > size && last ? encodeCrmCursor({ nameKey: last.nameKey, id: last.id }) : null,
    };
  }

  /** Contacts found by a phone, an e-mail or a company name — what the name search alone would miss. */
  private async contactIdsByDetailOrCompany(org: CrmOrg, term: string): Promise<string[]> {
    const key = crmSearchDetailKey(term);
    const tokens = crmSearchTokens(term);
    const [details, companies] = await Promise.all([
      key.length >= 3
        ? this.prisma.crmDetail.findMany({
            where: { ...org, archivedAt: null, valueKey: { contains: escapeLikePattern(key) } },
            take: SEARCH_HITS_MAX,
          })
        : Promise.resolve([]),
      tokens.length > 0
        ? this.prisma.crmCompany.findMany({
            where: { ...org, archivedAt: null, AND: [nameContains(tokens)] },
            orderBy: CRM_NAME_ORDER,
            take: SEARCH_HITS_MAX,
          })
        : Promise.resolve([]),
    ]);
    const linkIds = details.flatMap((detail) => (detail.companyContactId ? [detail.companyContactId] : []));
    const companyIds = companies.map((company) => company.id);
    const [viaDetails, viaCompanies] = await Promise.all([
      linkIds.length > 0
        ? this.prisma.crmCompanyContact.findMany({ where: { ...org, archivedAt: null, id: { in: linkIds } } })
        : Promise.resolve([]),
      companyIds.length > 0
        ? this.prisma.crmCompanyContact.findMany({
            where: { ...org, archivedAt: null, companyId: { in: companyIds } },
            take: CRM_LINK_LIST_MAX,
          })
        : Promise.resolve([]),
    ]);
    const links = [...viaDetails, ...viaCompanies];
    const linkContact = new Map(links.map((link) => [link.id, link.contactId]));
    const ids = new Set<string>();
    for (const detail of details) {
      if (detail.contactId) ids.add(detail.contactId);
      const viaLink = detail.companyContactId ? linkContact.get(detail.companyContactId) : undefined;
      if (viaLink) ids.add(viaLink);
    }
    const companySet = new Set(companyIds);
    for (const link of links) if (companySet.has(link.companyId)) ids.add(link.contactId);
    return [...ids];
  }

  private async companyIdsByDetail(org: CrmOrg, term: string): Promise<string[]> {
    const key = crmSearchDetailKey(term);
    if (key.length < 3) return [];
    const details = await this.prisma.crmDetail.findMany({
      where: { ...org, archivedAt: null, valueKey: { contains: escapeLikePattern(key) } },
      take: SEARCH_HITS_MAX,
    });
    return [...new Set(details.flatMap((detail) => (detail.companyId ? [detail.companyId] : [])))];
  }

  /** Live details with exactly the keys of the probes that make sense. */
  private async detailMatches(org: CrmOrg, probes: readonly CrmDetailProbe[]): Promise<readonly CrmDetailRow[]> {
    const keys = [
      ...new Set(
        probes.flatMap((probe) => {
          const prepared = prepareCrmDetail(probe.kind, probe.value);
          return 'refused' in prepared || prepared.valueKey.length < 4 ? [] : [prepared.valueKey];
        }),
      ),
    ];
    if (keys.length === 0) return [];
    return this.prisma.crmDetail.findMany({ where: { ...org, archivedAt: null, valueKey: { in: keys } }, take: 60 });
  }

  private async contactSummaries(org: CrmOrg, rows: readonly CrmContactRow[]): Promise<CrmContactSummary[]> {
    if (rows.length === 0) return [];
    const ids = rows.map((row) => row.id);
    const [links, details] = await Promise.all([
      this.prisma.crmCompanyContact.findMany({ where: { ...org, contactId: { in: ids }, archivedAt: null } }),
      this.prisma.crmDetail.findMany({ where: { ...org, archivedAt: null, contactId: { in: ids } } }),
    ]);
    const companies = await this.companiesById(
      org,
      links.map((link) => link.companyId),
    );
    return rows.map((row) => {
      const personal = details.filter((detail) => detail.contactId === row.id).map(entryDetail);
      return {
        id: row.id,
        name: row.name,
        nickname: row.nickname,
        countryCode: row.countryCode,
        archivedAt: row.archivedAt,
        companies: links
          .filter((link) => link.contactId === row.id)
          .flatMap((link) => {
            const company = companies.get(link.companyId);
            return company && company.archivedAt === null ? [company.name] : [];
          })
          .sort((a, b) => a.localeCompare(b)),
        phone: primaryOf(personal, CRM_PHONE_KINDS),
        email: primaryOf(personal, ['email']),
      };
    });
  }

  private async companySummaries(org: CrmOrg, rows: readonly CrmCompanyRow[]): Promise<CrmCompanySummary[]> {
    if (rows.length === 0) return [];
    const ids = rows.map((row) => row.id);
    const [links, details] = await Promise.all([
      this.prisma.crmCompanyContact.findMany({ where: { ...org, companyId: { in: ids }, archivedAt: null } }),
      this.prisma.crmDetail.findMany({ where: { ...org, archivedAt: null, companyId: { in: ids } } }),
    ]);
    return rows.map((row) => {
      const own = details.filter((detail) => detail.companyId === row.id).map(entryDetail);
      return {
        id: row.id,
        name: row.name,
        countryCode: row.countryCode,
        archivedAt: row.archivedAt,
        contactCount: links.filter((link) => link.companyId === row.id).length,
        phone: primaryOf(own, CRM_PHONE_KINDS),
        email: primaryOf(own, ['email']),
      };
    });
  }

  async contactsById(org: CrmOrg, ids: readonly string[]): Promise<Map<string, CrmContactRow>> {
    const unique = [...new Set(ids)];
    if (unique.length === 0) return new Map();
    const rows = await this.prisma.crmContact.findMany({
      where: { ...org, id: { in: unique } },
      orderBy: CRM_NAME_ORDER,
      take: unique.length,
    });
    return new Map(rows.map((row) => [row.id, row]));
  }

  async companiesById(org: CrmOrg, ids: readonly string[]): Promise<Map<string, CrmCompanyRow>> {
    const unique = [...new Set(ids)];
    if (unique.length === 0) return new Map();
    const rows = await this.prisma.crmCompany.findMany({
      where: { ...org, id: { in: unique } },
      orderBy: CRM_NAME_ORDER,
      take: unique.length,
    });
    return new Map(rows.map((row) => [row.id, row]));
  }
}

/** Every word of the term inside the name key. Escaped: the words are typed by people. */
function nameContains(tokens: readonly string[]): CrmNameCondition {
  return { AND: tokens.map((token) => ({ nameKey: { contains: escapeLikePattern(token) } })) };
}

/** Every word of the term inside the nickname key (#268), as `nameContains`. */
function nicknameContains(tokens: readonly string[]): CrmContactCondition {
  return { AND: tokens.map((token) => ({ nicknameKey: { contains: escapeLikePattern(token) } })) };
}

/** An org number's or TIN's key, or null when none or not one. */
function numberKey(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const prepared = prepareCrmCompanyNumber(raw);
  return 'refused' in prepared ? null : prepared.key;
}

/** After the last row of the previous page, in (nameKey, id) order. */
function afterCursor(after: CrmCursor): CrmNameCondition {
  return { OR: [{ nameKey: { gt: after.nameKey } }, { nameKey: after.nameKey, id: { gt: after.id } }] };
}

function isLive(row: { archivedAt: Date | null }): boolean {
  return row.archivedAt === null;
}

function entryDetail(row: CrmDetailRow): CrmEntryDetail {
  return { kind: row.kind, value: row.value, primary: row.primary };
}

function detailReason(kind: CrmDetailKind): CrmDuplicateReason {
  if (CRM_PHONE_KINDS.includes(kind)) return 'same_phone';
  if (kind === 'email') return 'same_email';
  return 'same_detail';
}
