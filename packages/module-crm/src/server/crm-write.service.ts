import { type LimitChecker, type LimitDecision, limitReachedText } from '@kwtech/module-kit';
import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import {
  CRM_DETAIL_KIND_LABELS,
  CRM_DETAIL_REFUSAL_MESSAGES,
  CRM_DETAILS_PER_OWNER_MAX,
  isCrmDetailKind,
  type PreparedCrmDetail,
  planPrimary,
  prepareCrmDetail,
} from '../domain/details.js';
import { crmFieldChanges } from '../domain/history.js';
import { checkCrmMemberLink } from '../domain/members.js';
import { prepareCrmName, prepareCrmNote, prepareCrmTitle } from '../domain/names.js';
import {
  prepareCrmBirthday,
  prepareCrmCompanyNumber,
  prepareCrmCountry,
  prepareCrmNickname,
} from '../domain/profile.js';
import { CRM_ADDS_PER_MINUTE } from '../domain/refusals.js';
import { CRM_LIMIT, CRM_LIMIT_REGISTRY } from '../feature-keys.js';
import type { CrmChangeField, CrmDetailOwner, CrmSubject } from '../types.js';
import { CrmWriteError, crmRefusal, isUniqueViolation } from './crm.errors.js';
import { CrmEventPublisher } from './crm.events.js';
import type {
  CrmCompanyContactRow,
  CrmCompanyFields,
  CrmCompanyRow,
  CrmContactFields,
  CrmContactRow,
  CrmDetailRow,
  CrmTransaction,
  CrmWriteClient,
} from './crm.repository.js';
import type { CrmOrg } from './crm.service.js';
import { CRM_LIMIT_CHECKER, CRM_MEMBER_DIRECTORY, CRM_NOTIFIER, CRM_PRISMA_WRITE } from './crm.tokens.js';
import type { CrmMemberDirectory, CrmNotifier } from './ports.js';

/**
 * Writing the CRM. Adding is open to every `crm:use` holder; editing and
 * archiving are `crm:manage` (the bindings decide which operation reaches
 * which method — this service re-checks the RECORD: that it is this
 * organization's, live, and unchanged since the edit was made).
 *
 * ⚠ EVERY CHANGE IS LOGGED in the same transaction (`CrmChange`), and the
 * event is published AFTER it commits.
 */

/** A detail as a form sends it. */
export interface CrmDetailDraft {
  kind: string;
  value: string;
  label?: string | null | undefined;
  primary?: boolean | null | undefined;
}

export interface CreateCrmContactDraft {
  name: string;
  note?: string | null | undefined;
  details?: readonly CrmDetailDraft[] | null | undefined;
  /** Add them AT this company straight away, with their details there. */
  companyId?: string | null | undefined;
  title?: string | null | undefined;
  /** #268: an ISO code, a nickname, a birthday (`YYYY-MM-DD` or `--MM-DD`). Absent or '' is none. */
  countryCode?: string | null | undefined;
  nickname?: string | null | undefined;
  birthday?: string | null | undefined;
}

export interface CreateCrmCompanyDraft {
  name: string;
  note?: string | null | undefined;
  details?: readonly CrmDetailDraft[] | null | undefined;
  /** #268. Absent or '' is none. */
  countryCode?: string | null | undefined;
  registrationNumber?: string | null | undefined;
  taxId?: string | null | undefined;
}

/**
 * An edit. Absent or null: unchanged. For the #268 fields an EMPTY string
 * clears the value, so a form takes one away in the same save.
 */
export interface UpdateCrmRecordDraft {
  name?: string | null | undefined;
  note?: string | null | undefined;
  countryCode?: string | null | undefined;
}

export interface UpdateCrmContactDraft extends UpdateCrmRecordDraft {
  nickname?: string | null | undefined;
  birthday?: string | null | undefined;
}

export interface UpdateCrmCompanyDraft extends UpdateCrmRecordDraft {
  registrationNumber?: string | null | undefined;
  taxId?: string | null | undefined;
}

export interface UpdateCrmDetailDraft {
  value?: string | null | undefined;
  label?: string | null | undefined;
  primary?: boolean | null | undefined;
}

/** The thing a write touched, for the event and for the caller to read back. */
interface Touched {
  subject: CrmSubject;
  id: string;
  contactId: string | null;
  companyId: string | null;
}

const ORDER = [{ createdAt: 'asc' as const }, { id: 'asc' as const }];
const THROTTLE_WINDOW_MS = 60_000;

/** Where a link is made from: the organization, and the workspace whose CRM screen did it (for the notice's button). */
export interface CrmLinkScope extends CrmOrg {
  workspaceId: string;
}

@Injectable()
export class CrmWriteService {
  private readonly logger = new Logger('CrmWrite');

  constructor(
    @Inject(CRM_PRISMA_WRITE) private readonly prisma: CrmWriteClient,
    private readonly events: CrmEventPublisher,
    /** Unbound: the declared default caps — see `CRM_LIMIT_CHECKER`. */
    @Optional() @Inject(CRM_LIMIT_CHECKER) private readonly limits?: LimitChecker,
    /** Unbound: nobody can be linked to an account — see `CRM_MEMBER_DIRECTORY`. */
    @Optional() @Inject(CRM_MEMBER_DIRECTORY) private readonly members?: CrmMemberDirectory,
    /** Unbound: a member is not told about a link — see `CRM_NOTIFIER`. */
    @Optional() @Inject(CRM_NOTIFIER) private readonly notifier?: CrmNotifier,
  ) {}

  // ── adding (crm:use) ──────────────────────────────────────────────────────

  /**
   * A new contact, with their personal details — or, given a company, their
   * details AT that company. Returns the new contact's id.
   *
   * ⚠ THE CAP IS COUNTED IN THE TRANSACTION THAT INSERTS, archived contacts
   * included; two people adding at the same instant may both pass, which a
   * cap on hoarding can afford.
   */
  async createContact(
    org: CrmOrg & { workspaceId: string },
    actorId: string,
    draft: CreateCrmContactDraft,
  ): Promise<string> {
    const { name, nameKey } = unwrapName(draft.name);
    const { note } = unwrapNote(draft.note ?? '');
    const { title } = unwrapTitle(draft.title ?? '');
    const details = prepareDetails(draft.details ?? []);
    const companyId = draft.companyId ?? null;
    const own = contactFieldsPatch(draft, new Date());

    const touched = await this.prisma.$transaction(async (tx) => {
      await this.checkThrottle(tx, org, actorId);
      await this.checkCap(tx, org, actorId, 'contacts');
      if (companyId) await liveCompany(tx, org, companyId);

      const contact = await tx.crmContact.create({
        data: { ...org0(org), name, nameKey, note, ...own.data, createdById: actorId, updatedById: actorId },
      });
      const changes: LogEntry[] = [{ field: 'created', fromValue: null, toValue: name }];
      let link: CrmCompanyContactRow | null = null;
      if (companyId) {
        link = await tx.crmCompanyContact.create({
          data: { ...org0(org), contactId: contact.id, companyId, title, createdById: actorId, updatedById: actorId },
        });
      }
      const owner: CrmDetailOwner = link
        ? { kind: 'company_contact', companyContactId: link.id }
        : { kind: 'contact', contactId: contact.id };
      await this.insertDetails(tx, org, actorId, owner, details, []);
      await log(
        tx,
        org,
        actorId,
        { subject: 'contact', id: contact.id, contactId: contact.id, companyId: null },
        changes,
      );
      if (link) {
        await log(tx, org, actorId, { subject: 'company_contact', id: link.id, contactId: contact.id, companyId }, [
          { field: 'created', fromValue: null, toValue: title },
        ]);
      }
      return { subject: 'contact' as const, id: contact.id, contactId: contact.id, companyId };
    });
    await this.announce(org, actorId, touched);
    return touched.id;
  }

  /** A new company with its own details. Returns its id. */
  async createCompany(
    org: CrmOrg & { workspaceId: string },
    actorId: string,
    draft: CreateCrmCompanyDraft,
  ): Promise<string> {
    const { name, nameKey } = unwrapName(draft.name);
    const { note } = unwrapNote(draft.note ?? '');
    const details = prepareDetails(draft.details ?? []);
    const own = companyFieldsPatch(draft);

    const touched = await this.prisma.$transaction(async (tx) => {
      await this.checkThrottle(tx, org, actorId);
      await this.checkCap(tx, org, actorId, 'companies');
      const company = await tx.crmCompany.create({
        data: { ...org0(org), name, nameKey, note, ...own.data, createdById: actorId, updatedById: actorId },
      });
      await this.insertDetails(tx, org, actorId, { kind: 'company', companyId: company.id }, details, []);
      const target = { subject: 'company' as const, id: company.id, contactId: null, companyId: company.id };
      await log(tx, org, actorId, target, [{ field: 'created', fromValue: null, toValue: name }]);
      return target;
    });
    await this.announce(org, actorId, touched);
    return touched.id;
  }

  /**
   * "Mark works at Company A". Linking a pair that was unlinked brings the old
   * link back, with its details — never a second "Mark (Company A)". A pair
   * already linked is refused, saying so.
   */
  async linkCompanyContact(
    org: CrmOrg,
    actorId: string,
    contactId: string,
    companyId: string,
    rawTitle: string | null | undefined,
  ): Promise<string> {
    const { title } = unwrapTitle(rawTitle ?? '');
    const touched = await this.prisma.$transaction(async (tx) => {
      await liveContact(tx, org, contactId);
      await liveCompany(tx, org, companyId);
      const existing = await tx.crmCompanyContact.findFirst({ where: { ...org, contactId, companyId } });
      const target = { subject: 'company_contact' as const, contactId, companyId };
      if (existing) {
        if (existing.archivedAt === null) throw crmRefusal('already_linked');
        const restored = await tx.crmCompanyContact.updateMany({
          where: { ...org, id: existing.id, version: existing.version },
          data: {
            archivedAt: null,
            ...(title !== '' ? { title } : {}),
            updatedById: actorId,
            version: { increment: 1 },
          },
        });
        if (restored.count === 0) throw crmRefusal('conflict');
        await log(tx, org, actorId, { ...target, id: existing.id }, [
          { field: 'restored', fromValue: null, toValue: null },
        ]);
        return { ...target, id: existing.id };
      }
      try {
        const link = await tx.crmCompanyContact.create({
          data: { ...org0(org), contactId, companyId, title, createdById: actorId, updatedById: actorId },
        });
        await log(tx, org, actorId, { ...target, id: link.id }, [
          { field: 'created', fromValue: null, toValue: title },
        ]);
        return { ...target, id: link.id };
      } catch (error) {
        // Two people linking the same pair at once: one link, and the second hears why.
        if (isUniqueViolation(error)) throw crmRefusal('already_linked');
        throw error;
      }
    });
    await this.announce(org, actorId, touched);
    return touched.id;
  }

  /** One more phone, e-mail, address or account for a contact, a contact at a company, or a company. */
  async addDetail(org: CrmOrg, actorId: string, owner: CrmDetailOwner, draft: CrmDetailDraft): Promise<string> {
    const [prepared] = prepareDetails([draft]);
    if (!prepared) throw crmRefusal('invalid_detail');
    const touched = await this.prisma.$transaction(async (tx) => {
      const target = await liveOwner(tx, org, owner);
      const existing = await ownerDetails(tx, org, owner);
      if (existing.length >= CRM_DETAILS_PER_OWNER_MAX) {
        throw new CrmWriteError(
          'invalid_detail',
          `A record can carry at most ${CRM_DETAILS_PER_OWNER_MAX} details. Archive one you no longer need first.`,
        );
      }
      const [created] = await this.insertDetails(tx, org, actorId, owner, [prepared], existing);
      if (!created) throw crmRefusal('invalid_detail');
      await log(tx, org, actorId, { ...target, subject: 'detail', id: created.id }, [
        { field: 'created', fromValue: null, toValue: describeDetail(created) },
      ]);
      return { ...target, subject: 'detail' as const, id: created.id };
    });
    await this.announce(org, actorId, touched);
    return touched.id;
  }

  // ── editing and archiving (crm:manage) ────────────────────────────────────

  /** Rename, or change the note. ⚠ From `expectedVersion`; the rename shows everywhere at once (#250). */
  async updateContact(
    org: CrmOrg,
    actorId: string,
    contactId: string,
    expectedVersion: number,
    draft: UpdateCrmContactDraft,
  ): Promise<void> {
    const patch = recordPatch(draft);
    const own = contactFieldsPatch(draft, new Date());
    const touched = await this.prisma.$transaction(async (tx) => {
      const row = await tx.crmContact.findFirst({ where: { ...org, id: contactId } });
      if (!row) throw crmRefusal('not_found');
      if (row.archivedAt !== null) throw crmRefusal('archived');
      const changes = crmFieldChanges(
        {
          name: row.name,
          note: row.note,
          country: row.countryCode ?? '',
          nickname: row.nickname,
          birthday: row.birthday ?? '',
        },
        { name: patch.name, note: patch.note, ...own.after },
      );
      const target = { subject: 'contact' as const, id: row.id, contactId: row.id, companyId: null };
      if (changes.length === 0) return target;
      const updated = await tx.crmContact.updateMany({
        where: { ...org, id: row.id, version: expectedVersion },
        data: { ...patch.data, ...own.data, updatedById: actorId, version: { increment: 1 } },
      });
      if (updated.count === 0) throw crmRefusal('conflict');
      await log(tx, org, actorId, target, changes);
      return target;
    });
    await this.announce(org, actorId, touched);
  }

  async updateCompany(
    org: CrmOrg,
    actorId: string,
    companyId: string,
    expectedVersion: number,
    draft: UpdateCrmCompanyDraft,
  ): Promise<void> {
    const patch = recordPatch(draft);
    const own = companyFieldsPatch(draft);
    const touched = await this.prisma.$transaction(async (tx) => {
      const row = await tx.crmCompany.findFirst({ where: { ...org, id: companyId } });
      if (!row) throw crmRefusal('not_found');
      if (row.archivedAt !== null) throw crmRefusal('archived');
      const changes = crmFieldChanges(
        {
          name: row.name,
          note: row.note,
          country: row.countryCode ?? '',
          registration_number: row.registrationNumber ?? '',
          tax_id: row.taxId ?? '',
        },
        { name: patch.name, note: patch.note, ...own.after },
      );
      const target = { subject: 'company' as const, id: row.id, contactId: null, companyId: row.id };
      if (changes.length === 0) return target;
      const updated = await tx.crmCompany.updateMany({
        where: { ...org, id: row.id, version: expectedVersion },
        data: { ...patch.data, ...own.data, updatedById: actorId, version: { increment: 1 } },
      });
      if (updated.count === 0) throw crmRefusal('conflict');
      await log(tx, org, actorId, target, changes);
      return target;
    });
    await this.announce(org, actorId, touched);
  }

  /** A contact's title at a company. */
  async updateCompanyContact(
    org: CrmOrg,
    actorId: string,
    companyContactId: string,
    expectedVersion: number,
    rawTitle: string,
  ): Promise<void> {
    const { title } = unwrapTitle(rawTitle);
    const touched = await this.prisma.$transaction(async (tx) => {
      const row = await tx.crmCompanyContact.findFirst({ where: { ...org, id: companyContactId } });
      if (!row) throw crmRefusal('not_found');
      if (row.archivedAt !== null) throw crmRefusal('archived');
      const target = {
        subject: 'company_contact' as const,
        id: row.id,
        contactId: row.contactId,
        companyId: row.companyId,
      };
      const changes = crmFieldChanges({ title: row.title }, { title });
      if (changes.length === 0) return target;
      const updated = await tx.crmCompanyContact.updateMany({
        where: { ...org, id: row.id, version: expectedVersion },
        data: { title, updatedById: actorId, version: { increment: 1 } },
      });
      if (updated.count === 0) throw crmRefusal('conflict');
      await log(tx, org, actorId, target, changes);
      return target;
    });
    await this.announce(org, actorId, touched);
  }

  /** A detail's value, label, or primary. Its kind and owner never change: archive it and add another. */
  async updateDetail(
    org: CrmOrg,
    actorId: string,
    detailId: string,
    expectedVersion: number,
    draft: UpdateCrmDetailDraft,
  ): Promise<void> {
    const touched = await this.prisma.$transaction(async (tx) => {
      const row = await tx.crmDetail.findFirst({ where: { ...org, id: detailId } });
      if (!row) throw crmRefusal('not_found');
      if (row.archivedAt !== null) throw crmRefusal('archived');
      const owner = ownerOf(row);
      const target = await liveOwner(tx, org, owner);
      const prepared = prepareCrmDetail(row.kind, draft.value ?? row.value, draft.label ?? row.label);
      if ('refused' in prepared) {
        throw new CrmWriteError('invalid_detail', CRM_DETAIL_REFUSAL_MESSAGES[prepared.refused], {
          reason: prepared.refused,
        });
      }
      const siblings = await ownerDetails(tx, org, owner);
      const plan = planPrimary(siblings, row.kind, draft.primary ?? row.primary, row.id);
      // Unsetting the only primary of its kind is not offered: there is always one to show.
      const primary = draft.primary === false && plan.primary ? row.primary : plan.primary;
      const changes = crmFieldChanges(
        { value: row.value, label: row.label, primary: String(row.primary) },
        { value: prepared.value, label: prepared.label, primary: String(primary) },
      );
      const done = { ...target, subject: 'detail' as const, id: row.id };
      if (changes.length === 0) return done;
      const updated = await tx.crmDetail.updateMany({
        where: { ...org, id: row.id, version: expectedVersion },
        data: {
          value: prepared.value,
          valueKey: prepared.valueKey,
          label: prepared.label,
          primary,
          updatedById: actorId,
          version: { increment: 1 },
        },
      });
      if (updated.count === 0) throw crmRefusal('conflict');
      if (primary && plan.unset.length > 0) await unsetPrimary(tx, org, actorId, plan.unset);
      await log(tx, org, actorId, done, changes);
      return done;
    });
    await this.announce(org, actorId, touched);
  }

  /**
   * Archive or restore a contact. Never deleted: every app holding its id
   * keeps showing it, marked archived (#250).
   */
  async setContactArchived(
    org: CrmOrg,
    actorId: string,
    contactId: string,
    expectedVersion: number,
    archived: boolean,
  ): Promise<void> {
    const touched = await this.prisma.$transaction(async (tx) => {
      const row = await tx.crmContact.findFirst({ where: { ...org, id: contactId } });
      if (!row) throw crmRefusal('not_found');
      const target = { subject: 'contact' as const, id: row.id, contactId: row.id, companyId: null };
      if ((row.archivedAt !== null) === archived) return target;
      const updated = await tx.crmContact.updateMany({
        where: { ...org, id: row.id, version: expectedVersion },
        data: { archivedAt: archived ? new Date() : null, updatedById: actorId, version: { increment: 1 } },
      });
      if (updated.count === 0) throw crmRefusal('conflict');
      await log(tx, org, actorId, target, [archiveEntry(archived)]);
      return target;
    });
    await this.announce(org, actorId, touched);
  }

  async setCompanyArchived(
    org: CrmOrg,
    actorId: string,
    companyId: string,
    expectedVersion: number,
    archived: boolean,
  ): Promise<void> {
    const touched = await this.prisma.$transaction(async (tx) => {
      const row = await tx.crmCompany.findFirst({ where: { ...org, id: companyId } });
      if (!row) throw crmRefusal('not_found');
      const target = { subject: 'company' as const, id: row.id, contactId: null, companyId: row.id };
      if ((row.archivedAt !== null) === archived) return target;
      const updated = await tx.crmCompany.updateMany({
        where: { ...org, id: row.id, version: expectedVersion },
        data: { archivedAt: archived ? new Date() : null, updatedById: actorId, version: { increment: 1 } },
      });
      if (updated.count === 0) throw crmRefusal('conflict');
      await log(tx, org, actorId, target, [archiveEntry(archived)]);
      return target;
    });
    await this.announce(org, actorId, touched);
  }

  /** Unlink (archive) or bring back a contact's link to a company, with its details. */
  async setCompanyContactArchived(
    org: CrmOrg,
    actorId: string,
    companyContactId: string,
    expectedVersion: number,
    archived: boolean,
  ): Promise<void> {
    const touched = await this.prisma.$transaction(async (tx) => {
      const row = await tx.crmCompanyContact.findFirst({ where: { ...org, id: companyContactId } });
      if (!row) throw crmRefusal('not_found');
      const target = {
        subject: 'company_contact' as const,
        id: row.id,
        contactId: row.contactId,
        companyId: row.companyId,
      };
      if ((row.archivedAt !== null) === archived) return target;
      if (!archived) {
        // Bringing a link back needs both ends alive: "Mark (Archived Co.)" is no entry to pick.
        await liveContact(tx, org, row.contactId);
        await liveCompany(tx, org, row.companyId);
      }
      const updated = await tx.crmCompanyContact.updateMany({
        where: { ...org, id: row.id, version: expectedVersion },
        data: { archivedAt: archived ? new Date() : null, updatedById: actorId, version: { increment: 1 } },
      });
      if (updated.count === 0) throw crmRefusal('conflict');
      await log(tx, org, actorId, target, [archiveEntry(archived)]);
      return target;
    });
    await this.announce(org, actorId, touched);
  }

  /**
   * Archive or restore one detail. Archiving the primary of its kind hands
   * "primary" to the oldest one left, so there is still one to show.
   */
  async setDetailArchived(
    org: CrmOrg,
    actorId: string,
    detailId: string,
    expectedVersion: number,
    archived: boolean,
  ): Promise<void> {
    const touched = await this.prisma.$transaction(async (tx) => {
      const row = await tx.crmDetail.findFirst({ where: { ...org, id: detailId } });
      if (!row) throw crmRefusal('not_found');
      const owner = ownerOf(row);
      const target = { ...(await ownerTarget(tx, org, owner)), subject: 'detail' as const, id: row.id };
      if ((row.archivedAt !== null) === archived) return target;
      const siblings = (await ownerDetails(tx, org, owner)).filter((detail) => detail.id !== row.id);
      // Restored: primary again only when its kind has none left.
      const primary = archived ? false : !siblings.some((detail) => detail.kind === row.kind && detail.primary);
      const updated = await tx.crmDetail.updateMany({
        where: { ...org, id: row.id, version: expectedVersion },
        data: { archivedAt: archived ? new Date() : null, primary, updatedById: actorId, version: { increment: 1 } },
      });
      if (updated.count === 0) throw crmRefusal('conflict');
      if (archived && row.primary) {
        const heir = siblings.find((detail) => detail.kind === row.kind);
        if (heir) {
          await tx.crmDetail.updateMany({
            where: { ...org, id: heir.id, version: heir.version },
            data: { primary: true, updatedById: actorId, version: { increment: 1 } },
          });
        }
      }
      await log(tx, org, actorId, target, [{ ...archiveEntry(archived), toValue: describeDetail(row) }]);
      return target;
    });
    await this.announce(org, actorId, touched);
  }

  // ── internals ─────────────────────────────────────────────────────────────

  /**
   * Inserts prepared details for one owner, keeping ONE PRIMARY PER KIND: the
   * first of a kind is primary, and a later one asked to be primary takes it.
   */
  // ── the account link (crm:link_members, #284) ─────────────────────────────

  /**
   * Link this contact to an organization member: "this person IS that
   * account", for every app (#283). Refused unless the account is a CURRENT
   * member, the contact is live, has no other account, and the member is no
   * other contact's (`checkCrmMemberLink`).
   *
   * ⚠ MEMBERSHIP IS ASKED BEFORE THE TRANSACTION (it is another module's
   * table, behind a port) and the one-to-one rule is the database's
   * `@@unique`, so two admins linking one member to two contacts at once
   * end with one link and one refusal, never two links.
   */
  async linkMember(
    scope: CrmLinkScope,
    actorId: string,
    contactId: string,
    expectedVersion: number,
    userId: string,
  ): Promise<void> {
    const org = org0(scope);
    const isMember = await this.isMember(org.organizationId, userId);
    let outcome: { target: Touched; name: string; changed: boolean };
    try {
      outcome = await this.prisma.$transaction(async (tx) => {
        const row = await tx.crmContact.findFirst({ where: { ...org, id: contactId } });
        if (!row) throw crmRefusal('not_found');
        const target = { subject: 'contact' as const, id: row.id, contactId: row.id, companyId: null };
        // The same account again: nothing to do, and nobody to tell twice.
        if (row.userId === userId) return { target, name: row.name, changed: false };
        const other = await tx.crmContact.findFirst({ where: { ...org, userId } });
        const refusal = checkCrmMemberLink(row, userId, isMember, other !== null && other.id !== row.id);
        if (refusal === 'member_already_linked' && other) throw alreadyLinkedTo(other);
        if (refusal) throw crmRefusal(refusal);
        const updated = await tx.crmContact.updateMany({
          where: { ...org, id: row.id, version: expectedVersion },
          data: { userId, updatedById: actorId, version: { increment: 1 } },
        });
        if (updated.count === 0) throw crmRefusal('conflict');
        await log(tx, org, actorId, target, [{ field: 'member', fromValue: null, toValue: userId }]);
        return { target, name: row.name, changed: true };
      });
    } catch (error) {
      // Linked to another contact in between: the database's unique says so.
      if (isUniqueViolation(error)) throw crmRefusal('member_already_linked');
      throw error;
    }
    if (!outcome.changed) return;
    await this.announce(org, actorId, outcome.target);
    await this.tell({ ...scope, userId, contactId, contactName: outcome.name, linked: true, actorId });
  }

  /**
   * Take the account link away. Always allowed to `crm:link_members`, on an
   * archived contact too: removing what an account sees as its own is never
   * the dangerous direction. Unlinking an unlinked contact does nothing.
   */
  async unlinkMember(scope: CrmLinkScope, actorId: string, contactId: string, expectedVersion: number): Promise<void> {
    const org = org0(scope);
    const outcome = await this.prisma.$transaction(async (tx) => {
      const row = await tx.crmContact.findFirst({ where: { ...org, id: contactId } });
      if (!row) throw crmRefusal('not_found');
      if (row.userId === null) return null;
      const target = { subject: 'contact' as const, id: row.id, contactId: row.id, companyId: null };
      const updated = await tx.crmContact.updateMany({
        where: { ...org, id: row.id, version: expectedVersion },
        data: { userId: null, updatedById: actorId, version: { increment: 1 } },
      });
      if (updated.count === 0) throw crmRefusal('conflict');
      await log(tx, org, actorId, target, [{ field: 'member', fromValue: row.userId, toValue: null }]);
      return { target, name: row.name, userId: row.userId };
    });
    if (!outcome) return;
    await this.announce(org, actorId, outcome.target);
    await this.tell({
      ...scope,
      userId: outcome.userId,
      contactId,
      contactName: outcome.name,
      linked: false,
      actorId,
    });
  }

  /** True / false from the membership port; null when it is unbound — which links nobody. */
  private async isMember(organizationId: string, userId: string): Promise<boolean | null> {
    if (!this.members) return null;
    const [answer] = await this.members.describe(organizationId, [userId]);
    return answer?.userId === userId && answer.isMember;
  }

  /** After the commit. ⚠ A failed notice is logged and never undoes, or fails, the link. */
  private async tell(notice: Parameters<CrmNotifier['memberLinkChanged']>[0]): Promise<void> {
    if (!this.notifier) return;
    try {
      await this.notifier.memberLinkChanged(notice);
    } catch (error) {
      this.logger.warn(`A link notice was not sent: ${(error as Error).message}`);
    }
  }

  private async insertDetails(
    tx: CrmTransaction,
    org: CrmOrg,
    actorId: string,
    owner: CrmDetailOwner,
    details: readonly (PreparedCrmDetail & { primary: boolean })[],
    existing: readonly CrmDetailRow[],
  ): Promise<CrmDetailRow[]> {
    const created: CrmDetailRow[] = [];
    const known = [...existing];
    // In order: the order of a form's lines is the order people meant.
    for (const detail of details) {
      const plan = planPrimary(known, detail.kind, detail.primary);
      if (plan.unset.length > 0) {
        await unsetPrimary(tx, org, actorId, plan.unset);
        for (const row of known) if (plan.unset.includes(row.id)) row.primary = false;
      }
      const row = await tx.crmDetail.create({
        data: {
          ...org0(org),
          kind: detail.kind,
          value: detail.value,
          valueKey: detail.valueKey,
          label: detail.label,
          primary: plan.primary,
          contactId: owner.kind === 'contact' ? owner.contactId : null,
          companyContactId: owner.kind === 'company_contact' ? owner.companyContactId : null,
          companyId: owner.kind === 'company' ? owner.companyId : null,
          createdById: actorId,
          updatedById: actorId,
        },
      });
      known.push({ ...row });
      created.push(row);
    }
    return created;
  }

  /**
   * At most `CRM_ADDS_PER_MINUTE` contacts and companies per person per
   * minute (#250): every member may add, so a script or a stuck button cannot
   * fill the organization's CRM.
   */
  private async checkThrottle(tx: CrmTransaction, org: CrmOrg, actorId: string): Promise<void> {
    const since = new Date(Date.now() - THROTTLE_WINDOW_MS);
    const where = { organizationId: org.organizationId, createdById: actorId, createdAt: { gte: since } };
    const [contacts, companies] = await Promise.all([tx.crmContact.count({ where }), tx.crmCompany.count({ where })]);
    if (contacts + companies >= CRM_ADDS_PER_MINUTE) throw crmRefusal('throttled');
  }

  /**
   * The plan's cap on contacts or companies, archived ones counted.
   * ⚠ Unbound checker: the DECLARED DEFAULT, never unlimited.
   */
  private async checkCap(
    tx: CrmTransaction,
    org: CrmOrg & { workspaceId: string },
    actorId: string,
    which: 'contacts' | 'companies',
  ): Promise<void> {
    const where = { organizationId: org.organizationId };
    const current = which === 'contacts' ? await tx.crmContact.count({ where }) : await tx.crmCompany.count({ where });
    const key = CRM_LIMIT[which];
    let decision: LimitDecision;
    if (this.limits) {
      decision = await this.limits.check({
        actorId,
        key,
        current,
        organizationId: org.organizationId,
        workspaceId: org.workspaceId,
      });
    } else {
      const cap = CRM_LIMIT_REGISTRY.find((spec) => spec.key === key)?.defaultValue ?? 0;
      decision = { allowed: current < cap, limit: cap, current, remaining: Math.max(cap - current, 0) };
    }
    if (decision.allowed) return;
    const noun = which === 'contacts' ? { one: 'contact', many: 'contacts' } : { one: 'company', many: 'companies' };
    throw new CrmWriteError(
      'limit_reached',
      `${limitReachedText(decision, noun)} Archived ones count too. Picking an existing one still works.`,
      { limit: decision.limit, raise: decision.raise },
    );
  }

  private async announce(org: CrmOrg, actorId: string, touched: Touched): Promise<void> {
    await this.events.changed({
      organizationId: org.organizationId,
      subject: touched.subject,
      id: touched.id,
      contactId: touched.contactId,
      companyId: touched.companyId,
      actorId,
    });
  }
}

// ── helpers ─────────────────────────────────────────────────────────────────

interface LogEntry {
  field: CrmChangeField;
  fromValue: string | null;
  toValue: string | null;
}

/** Only `organizationId`: the rows are the organization's, whichever workspace added them. */
function org0(org: CrmOrg): { organizationId: string } {
  return { organizationId: org.organizationId };
}

async function log(
  tx: CrmTransaction,
  org: CrmOrg,
  actorId: string,
  target: Touched,
  entries: readonly LogEntry[],
): Promise<void> {
  if (entries.length === 0) return;
  await tx.crmChange.createMany({
    data: entries.map((entry) => ({
      organizationId: org.organizationId,
      subject: target.subject,
      subjectId: target.id,
      contactId: target.contactId,
      companyId: target.companyId,
      field: entry.field,
      fromValue: entry.fromValue,
      toValue: entry.toValue,
      actorId,
    })),
  });
}

/** The refusal naming the contact a member is already linked to, so the screen says where to unlink. */
function alreadyLinkedTo(other: Pick<CrmContactRow, 'id' | 'name'>): CrmWriteError {
  return new CrmWriteError(
    'member_already_linked',
    `That member is already linked to “${other.name}”. Unlink them there first.`,
    { contactId: other.id },
  );
}

function archiveEntry(archived: boolean): LogEntry {
  return { field: archived ? 'archived' : 'restored', fromValue: null, toValue: null };
}

/** "Mobile: 0917 123 4567" — how a detail reads in the log. */
function describeDetail(detail: Pick<CrmDetailRow, 'kind' | 'value'>): string {
  return `${CRM_DETAIL_KIND_LABELS[detail.kind]}: ${detail.value}`;
}

function unwrapName(raw: string): { name: string; nameKey: string } {
  const prepared = prepareCrmName(raw);
  if ('refused' in prepared) throw crmRefusal('invalid_name');
  return prepared;
}

function unwrapNote(raw: string): { note: string } {
  const prepared = prepareCrmNote(raw);
  if ('refused' in prepared) throw crmRefusal('invalid_note');
  return prepared;
}

function unwrapTitle(raw: string): { title: string } {
  const prepared = prepareCrmTitle(raw);
  if ('refused' in prepared) throw crmRefusal('invalid_title');
  return prepared;
}

/**
 * Every line of a form's details, checked. A refusal names the LINE and why,
 * so the person can find it: "Line 2 (Mobile): A phone number needs …".
 */
function prepareDetails(drafts: readonly CrmDetailDraft[]): (PreparedCrmDetail & { primary: boolean })[] {
  if (drafts.length > CRM_DETAILS_PER_OWNER_MAX) {
    throw new CrmWriteError('invalid_detail', `A record can carry at most ${CRM_DETAILS_PER_OWNER_MAX} details.`);
  }
  return drafts.map((draft, index) => {
    const prepared = prepareCrmDetail(draft.kind, draft.value, draft.label ?? '');
    if ('refused' in prepared) {
      const kind = isCrmDetailKind(draft.kind) ? ` (${CRM_DETAIL_KIND_LABELS[draft.kind]})` : '';
      throw new CrmWriteError(
        'invalid_detail',
        `Line ${index + 1}${kind}: ${CRM_DETAIL_REFUSAL_MESSAGES[prepared.refused]}`,
        { index, reason: prepared.refused },
      );
    }
    return { ...prepared, primary: draft.primary ?? false };
  });
}

/** What an edit changes. A field left out stays as it is. */
function recordPatch(draft: UpdateCrmRecordDraft): {
  name: string | undefined;
  note: string | undefined;
  data: { name?: string; nameKey?: string; note?: string };
} {
  const data: { name?: string; nameKey?: string; note?: string } = {};
  let name: string | undefined;
  let note: string | undefined;
  if (draft.name !== undefined && draft.name !== null) {
    const prepared = unwrapName(draft.name);
    name = prepared.name;
    data.name = prepared.name;
    data.nameKey = prepared.nameKey;
  }
  if (draft.note !== undefined && draft.note !== null) {
    note = unwrapNote(draft.note).note;
    data.note = note;
  }
  return { name, note, data };
}

/** A #268 field given in a draft: absent or null is "unchanged", anything else (even '') is a value to check. */
function given(value: string | null | undefined): value is string {
  return value !== undefined && value !== null;
}

function unwrapCountry(raw: string): string | null {
  const prepared = prepareCrmCountry(raw);
  if ('refused' in prepared) throw crmRefusal('invalid_country');
  return prepared.countryCode;
}

function unwrapCompanyNumber(raw: string): { value: string | null; key: string | null } {
  const prepared = prepareCrmCompanyNumber(raw);
  if ('refused' in prepared) throw crmRefusal('invalid_company_number');
  return prepared;
}

/**
 * A contact's #268 fields from a draft: what to write, and the values as the
 * change log compares them ('' for none). Only the fields the draft names.
 *
 * The year bound is the UTC year: off by at most a few hours on New Year's
 * Eve in one direction, for a check that only stops typos.
 */
function contactFieldsPatch(
  draft: Pick<UpdateCrmContactDraft, 'countryCode' | 'nickname' | 'birthday'>,
  now: Date,
): { data: CrmContactFields; after: { country?: string; nickname?: string; birthday?: string } } {
  const data: CrmContactFields = {};
  const after: { country?: string; nickname?: string; birthday?: string } = {};
  if (given(draft.countryCode)) {
    data.countryCode = unwrapCountry(draft.countryCode);
    after.country = data.countryCode ?? '';
  }
  if (given(draft.nickname)) {
    const prepared = prepareCrmNickname(draft.nickname);
    if ('refused' in prepared) throw crmRefusal('invalid_nickname');
    data.nickname = prepared.nickname;
    data.nicknameKey = prepared.nicknameKey;
    after.nickname = prepared.nickname;
  }
  if (given(draft.birthday)) {
    const prepared = prepareCrmBirthday(draft.birthday, now.getUTCFullYear());
    if ('refused' in prepared) throw crmRefusal('invalid_birthday');
    data.birthday = prepared.birthday;
    after.birthday = prepared.birthday ?? '';
  }
  return { data, after };
}

/** A company's #268 fields from a draft, as `contactFieldsPatch`. */
function companyFieldsPatch(draft: Pick<UpdateCrmCompanyDraft, 'countryCode' | 'registrationNumber' | 'taxId'>): {
  data: CrmCompanyFields;
  after: { country?: string; registration_number?: string; tax_id?: string };
} {
  const data: CrmCompanyFields = {};
  const after: { country?: string; registration_number?: string; tax_id?: string } = {};
  if (given(draft.countryCode)) {
    data.countryCode = unwrapCountry(draft.countryCode);
    after.country = data.countryCode ?? '';
  }
  if (given(draft.registrationNumber)) {
    const prepared = unwrapCompanyNumber(draft.registrationNumber);
    data.registrationNumber = prepared.value;
    data.registrationKey = prepared.key;
    after.registration_number = prepared.value ?? '';
  }
  if (given(draft.taxId)) {
    const prepared = unwrapCompanyNumber(draft.taxId);
    data.taxId = prepared.value;
    data.taxIdKey = prepared.key;
    after.tax_id = prepared.value ?? '';
  }
  return { data, after };
}

async function liveContact(tx: CrmTransaction, org: CrmOrg, id: string): Promise<CrmContactRow> {
  const row = await tx.crmContact.findFirst({ where: { organizationId: org.organizationId, id } });
  if (!row) throw crmRefusal('not_found');
  if (row.archivedAt !== null) throw crmRefusal('archived');
  return row;
}

async function liveCompany(tx: CrmTransaction, org: CrmOrg, id: string): Promise<CrmCompanyRow> {
  const row = await tx.crmCompany.findFirst({ where: { organizationId: org.organizationId, id } });
  if (!row) throw crmRefusal('not_found');
  if (row.archivedAt !== null) throw crmRefusal('archived');
  return row;
}

/** The detail row's owner. A row breaking the one-owner CHECK is a bug, refused rather than guessed. */
function ownerOf(row: CrmDetailRow): CrmDetailOwner {
  if (row.contactId) return { kind: 'contact', contactId: row.contactId };
  if (row.companyContactId) return { kind: 'company_contact', companyContactId: row.companyContactId };
  if (row.companyId) return { kind: 'company', companyId: row.companyId };
  throw crmRefusal('invalid_owner');
}

/** The contact and company a detail's owner concerns — for the log and the event — whether live or not. */
async function ownerTarget(
  tx: CrmTransaction,
  org: CrmOrg,
  owner: CrmDetailOwner,
): Promise<{ contactId: string | null; companyId: string | null }> {
  switch (owner.kind) {
    case 'contact':
      return { contactId: owner.contactId, companyId: null };
    case 'company':
      return { contactId: null, companyId: owner.companyId };
    case 'company_contact': {
      const link = await tx.crmCompanyContact.findFirst({
        where: { organizationId: org.organizationId, id: owner.companyContactId },
      });
      if (!link) throw crmRefusal('not_found');
      return { contactId: link.contactId, companyId: link.companyId };
    }
  }
}

/** The owner, which must exist in this organization and be live (a link: both its ends too). */
async function liveOwner(
  tx: CrmTransaction,
  org: CrmOrg,
  owner: CrmDetailOwner,
): Promise<{ contactId: string | null; companyId: string | null }> {
  switch (owner.kind) {
    case 'contact':
      await liveContact(tx, org, owner.contactId);
      return { contactId: owner.contactId, companyId: null };
    case 'company':
      await liveCompany(tx, org, owner.companyId);
      return { contactId: null, companyId: owner.companyId };
    case 'company_contact': {
      const link = await tx.crmCompanyContact.findFirst({
        where: { organizationId: org.organizationId, id: owner.companyContactId },
      });
      if (!link) throw crmRefusal('not_found');
      if (link.archivedAt !== null) throw crmRefusal('archived');
      await liveContact(tx, org, link.contactId);
      await liveCompany(tx, org, link.companyId);
      return { contactId: link.contactId, companyId: link.companyId };
    }
  }
}

async function ownerDetails(tx: CrmTransaction, org: CrmOrg, owner: CrmDetailOwner): Promise<CrmDetailRow[]> {
  const where = { organizationId: org.organizationId, archivedAt: null };
  switch (owner.kind) {
    case 'contact':
      return tx.crmDetail.findMany({ where: { ...where, contactId: owner.contactId }, orderBy: ORDER });
    case 'company_contact':
      return tx.crmDetail.findMany({ where: { ...where, companyContactId: owner.companyContactId }, orderBy: ORDER });
    case 'company':
      return tx.crmDetail.findMany({ where: { ...where, companyId: owner.companyId }, orderBy: ORDER });
  }
}

async function unsetPrimary(tx: CrmTransaction, org: CrmOrg, actorId: string, ids: readonly string[]): Promise<void> {
  await tx.crmDetail.updateMany({
    where: { organizationId: org.organizationId, id: { in: [...ids] } },
    data: { primary: false, updatedById: actorId, version: { increment: 1 } },
  });
}
