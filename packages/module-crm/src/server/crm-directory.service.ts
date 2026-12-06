import { Inject, Injectable } from '@nestjs/common';
import {
  CRM_DIRECTORY_LOOKUP_MAX,
  CRM_DIRECTORY_SEARCH_MAX,
  type CrmDirectoryCurrent,
  type CrmDirectoryDetail,
  type CrmDirectoryDraft,
  type CrmDirectoryDuplicate,
  type CrmDirectoryEntry,
  type CrmDirectoryGroup,
  type CrmDirectoryRef,
  crmChosenDetail,
  crmEntryDetails,
} from '../domain/directory.js';
import { crmPickEntries } from '../domain/entries.js';
import { crmNameKey, prepareCrmName } from '../domain/names.js';
import { crmRefusal } from './crm.errors.js';
import { CRM_NAME_ORDER, type CrmDetailRow, type CrmPrismaClient } from './crm.repository.js';
import { type CrmContactDuplicate, type CrmOrg, CrmService } from './crm.service.js';
import { CRM_PRISMA } from './crm.tokens.js';
import { type CrmDetailDraft, CrmWriteService } from './crm-write.service.js';

/**
 * THE CRM AS OTHER APPS SEE IT (#252): search, the entries of some contacts,
 * what a reference reads as today, the possible duplicates of a quick add, and
 * the quick add itself.
 *
 * The app's adapters (`apps/web-server/src/crm/contact-directory.ts`, and the
 * books', booking's and stock's after it) call this, each behind its own
 * port and its own app's key: a cashier links a customer with `pos:sell`,
 * never a CRM key (#250, Permissions).
 *
 * ⚠ READ-ONLY EXCEPT `add`, which goes through `CrmWriteService` like the
 * CRM's own form — the same cap, the same throttle, the same change log.
 *
 * ⚠ EVERY CALL NAMES THE ORGANIZATION of the workspace the calling app's
 * guard checked. An id from another organization reads as nothing.
 */
@Injectable()
export class CrmDirectoryService {
  constructor(
    @Inject(CRM_PRISMA) private readonly prisma: CrmPrismaClient,
    private readonly reads: CrmService,
    private readonly writes: CrmWriteService,
  ) {}

  /**
   * Live contacts matching a name, a company, a phone or an e-mail, each with
   * every way to pick them. Archived contacts never appear: they are not
   * offered for new records (#250).
   */
  async search(org: CrmOrg, term: string): Promise<readonly CrmDirectoryGroup[]> {
    const page = await this.reads.listContacts(org, { search: term, limit: CRM_DIRECTORY_SEARCH_MAX });
    return this.groups(
      org,
      page.items.map((item) => item.id),
    );
  }

  /** These contacts, in the order given — a picker's "recently used". Archived ones are left out. */
  async groups(org: CrmOrg, contactIds: readonly string[]): Promise<readonly CrmDirectoryGroup[]> {
    const ids = [...new Set(contactIds)].slice(0, CRM_DIRECTORY_LOOKUP_MAX);
    if (ids.length === 0) return [];
    const loaded = await this.load(org, ids);
    return ids.flatMap((id) => {
      const group = loaded.get(id);
      return group && !group.archived ? [{ contactId: id, name: group.name, entries: group.entries }] : [];
    });
  }

  /**
   * What each reference reads as today, in one batch whatever the number of
   * rows. A reference to a contact of another organization is left out: the
   * caller shows its values at the time.
   */
  async current(org: CrmOrg, refs: readonly CrmDirectoryRef[]): Promise<readonly CrmDirectoryCurrent[]> {
    const asked = refs.slice(0, CRM_DIRECTORY_LOOKUP_MAX);
    if (asked.length === 0) return [];
    /*
     * ⚠ A MERGED CONTACT READS AS THE ONE IT WAS MERGED INTO (#256): a record
     * an app could not move (or has not moved yet) still shows the kept
     * contact's name and numbers. The answer keeps the reference as asked, so
     * the caller finds it again by its own key.
     */
    const into = await this.mergedInto(
      org,
      asked.map((ref) => ref.contactId),
    );
    const wanted = asked.map((ref) => ({ asked: ref, contactId: into.get(ref.contactId) ?? ref.contactId }));
    const contactIds = [...new Set(wanted.map((ref) => ref.contactId))];
    const companyIds = [...new Set(wanted.flatMap((ref) => (ref.asked.companyId ? [ref.asked.companyId] : [])))];
    const [contacts, companies, links] = await Promise.all([
      this.reads.contactsById(org, contactIds),
      this.reads.companiesById(org, companyIds),
      this.prisma.crmCompanyContact.findMany({ where: { ...org, contactId: { in: contactIds } } }),
    ]);
    // Every detail of these people — archived ones too, so a picked number archived since still reads.
    const details = await this.prisma.crmDetail.findMany({
      where: {
        ...org,
        OR: [{ contactId: { in: contactIds } }, { companyContactId: { in: links.map((link) => link.id) } }],
      },
    });
    return wanted.flatMap(({ asked: ref, contactId }): CrmDirectoryCurrent[] => {
      const contact = contacts.get(contactId);
      if (!contact) return [];
      const company = ref.companyId ? companies.get(ref.companyId) : undefined;
      const link = ref.companyId
        ? links.find((row) => row.contactId === contactId && row.companyId === ref.companyId)
        : undefined;
      const live = details.filter((detail) => detail.archivedAt === null);
      const personal = live.filter((detail) => detail.contactId === contactId).map(directoryDetail);
      const atCompany = link ? live.filter((d) => d.companyContactId === link.id).map(directoryDetail) : null;
      const chosen = crmChosenDetail(crmEntryDetails(personal, atCompany), ref.detailId);
      return [
        {
          contactId: ref.contactId,
          companyId: ref.companyId,
          detailId: ref.detailId,
          contactName: contact.name,
          contactArchived: contact.archivedAt !== null,
          companyName: company?.name ?? null,
          // A company entry whose link was undone reads as archived too: Mark no longer works there.
          companyArchived: company ? company.archivedAt !== null || !link || link.archivedAt !== null : false,
          contact: chosen?.value ?? null,
        },
      ];
    });
  }

  /**
   * The one entry a reference picks, if it can still be picked: the contact
   * live, and — for a company entry — the company and the link live too. What
   * a record about to be saved checks, so nobody links an archived contact.
   */
  async entry(org: CrmOrg, ref: Pick<CrmDirectoryRef, 'contactId' | 'companyId'>): Promise<CrmDirectoryEntry | null> {
    const loaded = await this.load(org, [ref.contactId]);
    const group = loaded.get(ref.contactId);
    if (!group || group.archived) return null;
    return group.entries.find((entry) => entry.companyId === ref.companyId) ?? null;
  }

  /** Possible duplicates of what a quick add has typed so far (#250): never a blocker, always a hint. */
  async duplicates(org: CrmOrg, draft: CrmDirectoryDraft): Promise<readonly CrmDirectoryDuplicate[]> {
    const probes = [
      ...(draft.phone ? [{ kind: 'mobile', value: draft.phone }] : []),
      ...(draft.email ? [{ kind: 'email', value: draft.email }] : []),
    ];
    // An archived contact is not offered from another app: it cannot be linked.
    const found = (await this.reads.contactDuplicates(org, draft.name, probes)).filter((one) => !one.archived);
    // Each with its details, so "Use this one" picks an entry as complete as a search result.
    const groups = new Map(
      (
        await this.groups(
          org,
          found.map((one) => one.contactId),
        )
      ).map((group) => [group.contactId, group]),
    );
    return found.flatMap((one: CrmContactDuplicate) => {
      const group = groups.get(one.contactId);
      return group ? [{ ...group, reasons: [...one.reasons] }] : [];
    });
  }

  /**
   * A new contact from another app's picker, picked in the same step: "Mark",
   * or "Mark (Company A)" when a company is named — an existing live company
   * of exactly that name, else a new one. Counted against the plan's caps and
   * the per-person throttle like any other add.
   */
  async add(
    org: CrmOrg & { workspaceId: string },
    actorId: string,
    draft: CrmDirectoryDraft,
  ): Promise<CrmDirectoryEntry> {
    const details: CrmDetailDraft[] = [
      ...(draft.phone?.trim() ? [{ kind: 'mobile', value: draft.phone, primary: true }] : []),
      ...(draft.email?.trim() ? [{ kind: 'email', value: draft.email, primary: true }] : []),
    ];
    const companyName = draft.companyName?.trim() ?? '';
    // ⚠ CRM rows have no workspace: reads take the ORGANIZATION alone; only the writes take the workspace (its plan's caps).
    const only = { organizationId: org.organizationId };
    const companyId = companyName === '' ? null : await this.companyNamed(org, actorId, companyName);
    const contactId = await this.writes.createContact(org, actorId, { name: draft.name, details, companyId });
    const entry = await this.entry(only, { contactId, companyId });
    if (!entry) throw crmRefusal('not_found');
    return entry;
  }

  // ── the account link (#284) ───────────────────────────────────────────────

  /**
   * The CURRENT member each of these contacts is linked to, keyed by the id
   * as asked — what payroll records on a payslip when it is finalized (#283).
   * A contact with no link, a link to someone who left, or any link while the
   * membership port is unbound is LEFT OUT: fail closed, so nobody is shown
   * as their own what belongs to somebody else.
   *
   * ⚠ A merged contact answers with the link of the one it was merged into
   * (#256), as `current` does.
   */
  async linkedMembers(org: CrmOrg, contactIds: readonly string[]): Promise<ReadonlyMap<string, string>> {
    const asked = [...new Set(contactIds)].slice(0, CRM_DIRECTORY_LOOKUP_MAX);
    if (asked.length === 0) return new Map();
    const merged = await this.mergedInto(org, asked);
    const ids = [...new Set(asked.map((id) => merged.get(id) ?? id))];
    const rows = await this.reads.contactsById(org, ids);
    const userOf = new Map<string, string>();
    for (const row of rows.values()) if (row.userId !== null) userOf.set(row.id, row.userId);
    const current = await this.reads.currentMembers(org, [...userOf.values()]);
    const answer = new Map<string, string>();
    for (const id of asked) {
      const userId = userOf.get(merged.get(id) ?? id);
      if (userId && current.has(userId)) answer.set(id, userId);
    }
    return answer;
  }

  /**
   * The contact a signed-in member IS in this organization, or null: no
   * link, they are no longer a member, or the membership port is unbound.
   * An archived contact still answers, marked — it is still who they are.
   */
  async contactForMember(
    org: CrmOrg,
    userId: string,
  ): Promise<{ contactId: string; name: string; archived: boolean } | null> {
    const row = await this.prisma.crmContact.findFirst({ where: { ...org, userId } });
    if (!row) return null;
    const current = await this.reads.currentMembers(org, [userId]);
    if (!current.has(userId)) return null;
    return { contactId: row.id, name: row.name, archived: row.archivedAt !== null };
  }

  // ── internals ─────────────────────────────────────────────────────────────

  /** Merged contacts among these, to the contact each was merged into — followed to the end of a chain. */
  private async mergedInto(org: CrmOrg, ids: readonly string[]): Promise<Map<string, string>> {
    const into = new Map<string, string>();
    let ask = [...new Set(ids)];
    // A few hops at most: A merged into B, later B into C. Bounded, so a bad row can never loop.
    for (let hop = 0; hop < 5 && ask.length > 0; hop += 1) {
      const rows = await this.reads.contactsById(org, ask);
      const next: string[] = [];
      for (const row of rows.values()) {
        if (!row.mergedIntoId) continue;
        for (const [from, to] of into) if (to === row.id) into.set(from, row.mergedIntoId);
        if (!into.has(row.id)) into.set(row.id, row.mergedIntoId);
        next.push(row.mergedIntoId);
      }
      ask = next;
    }
    return into;
  }

  /** A live company of exactly this name (case and spacing aside), or a new one. */
  private async companyNamed(org: CrmOrg & { workspaceId: string }, actorId: string, name: string): Promise<string> {
    const prepared = prepareCrmName(name);
    if ('refused' in prepared) throw crmRefusal('invalid_name');
    const key = crmNameKey(prepared.name);
    const rows = await this.prisma.crmCompany.findMany({
      where: { organizationId: org.organizationId, archivedAt: null, AND: [{ nameKey: { startsWith: key } }] },
      orderBy: CRM_NAME_ORDER,
      take: 20,
    });
    const same = rows.find((row) => row.nameKey === key);
    if (same) return same.id;
    return this.writes.createCompany(org, actorId, { name: prepared.name });
  }

  /** Each contact's name, whether archived, and every live entry with its details — four reads. */
  private async load(
    org: CrmOrg,
    ids: readonly string[],
  ): Promise<Map<string, { name: string; archived: boolean; entries: readonly CrmDirectoryEntry[] }>> {
    const [contacts, links] = await Promise.all([
      this.reads.contactsById(org, ids),
      this.prisma.crmCompanyContact.findMany({ where: { ...org, contactId: { in: [...ids] }, archivedAt: null } }),
    ]);
    const [companies, details] = await Promise.all([
      this.reads.companiesById(
        org,
        links.map((link) => link.companyId),
      ),
      this.prisma.crmDetail.findMany({
        where: {
          ...org,
          archivedAt: null,
          OR: [{ contactId: { in: [...ids] } }, { companyContactId: { in: links.map((link) => link.id) } }],
        },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      }),
    ]);
    const result = new Map<string, { name: string; archived: boolean; entries: readonly CrmDirectoryEntry[] }>();
    for (const id of ids) {
      const contact = contacts.get(id);
      if (!contact) continue;
      const personal = details.filter((detail) => detail.contactId === id).map(directoryDetail);
      const relationships = links
        .filter((link) => link.contactId === id)
        .flatMap((link) => {
          const company = companies.get(link.companyId);
          if (!company || company.archivedAt !== null) return [];
          const own = details.filter((detail) => detail.companyContactId === link.id).map(directoryDetail);
          return [
            {
              companyContactId: link.id,
              companyId: company.id,
              companyName: company.name,
              title: link.title,
              details: own,
            },
          ];
        });
      const entries = crmPickEntries(contact, personal, relationships).map((entry): CrmDirectoryEntry => {
        const own = entry.companyContactId
          ? (relationships.find((r) => r.companyContactId === entry.companyContactId)?.details ?? [])
          : null;
        return { ...entry, details: crmEntryDetails(personal, own) };
      });
      result.set(id, { name: contact.name, archived: contact.archivedAt !== null, entries });
    }
    return result;
  }
}

function directoryDetail(row: CrmDetailRow): CrmDirectoryDetail {
  return { id: row.id, kind: row.kind, value: row.value, label: row.label, primary: row.primary };
}
