import { declareScope, REQUIRED_SCOPE_METADATA, withCatchUp } from '@kwtech/module-kit';
import { Inject, Optional, SetMetadata } from '@nestjs/common';
import { Args, Context, Int, Mutation, Query, Resolver, Subscription } from '@nestjs/graphql';
import type { CrmPickEntry } from '../../domain/entries.js';
import { CRM_EVENT, type CrmChangeEvent, crmEventReaches } from '../../domain/events.js';
import type { CrmNamePeriod } from '../../domain/history.js';
import type { CrmDetailOwner } from '../../types.js';
import { CrmWriteError, crmRefusal } from '../crm.errors.js';
import type { CrmModuleOptions } from '../crm.options.js';
import { type CrmPubSub, NULL_CRM_PUBSUB } from '../crm.pubsub.js';
import type { CrmDetailRow } from '../crm.repository.js';
import {
  type CrmCompanyContactView,
  type CrmCompanyDuplicate,
  type CrmCompanyPageView,
  type CrmContactDuplicate,
  type CrmContactPageView,
  CrmService,
} from '../crm.service.js';
import { CRM_OPTIONS, CRM_PUBSUB } from '../crm.tokens.js';
import { CrmMergeService } from '../crm-merge.service.js';
import { CrmWriteService } from '../crm-write.service.js';
import {
  AddCrmDetailInputType,
  CreateCrmCompanyInputType,
  CreateCrmContactInputType,
  CrmChangeType,
  CrmCompanyContactPageType,
  CrmCompanyContactRowType,
  CrmCompanyDuplicateType,
  CrmCompanyPageType,
  CrmCompanyType,
  CrmContactDuplicateType,
  CrmContactPageType,
  CrmContactType,
  CrmDetailType,
  CrmDuplicateProbeInputType,
  CrmDuplicatesType,
  CrmEventType,
  CrmLinkableMemberType,
  CrmMergeType,
  CrmNamePeriodType,
  CrmPickEntryType,
  UpdateCrmCompanyInputType,
  UpdateCrmContactInputType,
  UpdateCrmDetailInputType,
} from './crm.types.js';

/**
 * The CRM's GraphQL surface.
 *
 * ## ⚠ WORKSPACE SCOPE, ORGANIZATION DATA
 *
 * Declared on the CLASS: every `crm:*` key is workspace level, and without a
 * declaration `FeatureGuard` resolves at app level, where the keys grant
 * nothing (§12.13). The guard checks the key in `workspaceId` and that the
 * workspace is in `organizationId`; every read and write then names the
 * ORGANIZATION only — the records are the organization's (#250).
 *
 * ## Where the guard is
 *
 * Every operation is BOUND in `CRM_FEATURE_REGISTRY`: reading and adding to
 * `crm:use`, editing, archiving and the change log to `crm:manage`. None is
 * unbound and none is public — the public booking page never reaches this
 * module (#250, Booking).
 */
@SetMetadata(REQUIRED_SCOPE_METADATA, declareScope('workspace'))
@Resolver()
export class CrmResolver {
  constructor(
    private readonly crm: CrmService,
    private readonly writes: CrmWriteService,
    private readonly merges: CrmMergeService,
    @Inject(CRM_OPTIONS) private readonly options: CrmModuleOptions,
    /** Absent means not live: `crmEvents` sends `sync` and ends. */
    @Optional() @Inject(CRM_PUBSUB) private readonly pubsub?: CrmPubSub,
  ) {}

  // ── lists ─────────────────────────────────────────────────────────────────

  @Query(() => CrmContactPageType, { name: 'crmContacts' })
  async contacts(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') _workspaceId: string,
    @Args('search', { type: () => String, nullable: true }) search?: string | null,
    @Args('archived', { type: () => Boolean, nullable: true }) archived?: boolean | null,
    @Args('cursor', { type: () => String, nullable: true }) cursor?: string | null,
    @Args('limit', { type: () => Int, nullable: true }) limit?: number | null,
  ): Promise<CrmContactPageType> {
    this.actor(gql.req);
    const page = await this.crm.listContacts({ organizationId }, { search, archived, cursor, limit });
    return {
      items: page.items.map((item) => ({ ...item, companies: [...item.companies], archivedAt: iso(item.archivedAt) })),
      nextCursor: page.nextCursor,
    };
  }

  @Query(() => CrmCompanyPageType, { name: 'crmCompanies' })
  async companies(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') _workspaceId: string,
    @Args('search', { type: () => String, nullable: true }) search?: string | null,
    @Args('archived', { type: () => Boolean, nullable: true }) archived?: boolean | null,
    @Args('cursor', { type: () => String, nullable: true }) cursor?: string | null,
    @Args('limit', { type: () => Int, nullable: true }) limit?: number | null,
  ): Promise<CrmCompanyPageType> {
    this.actor(gql.req);
    const page = await this.crm.listCompanies({ organizationId }, { search, archived, cursor, limit });
    return {
      items: page.items.map((item) => ({ ...item, archivedAt: iso(item.archivedAt) })),
      nextCursor: page.nextCursor,
    };
  }

  @Query(() => CrmCompanyContactPageType, { name: 'crmCompanyContacts' })
  async companyContacts(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') _workspaceId: string,
    @Args('search', { type: () => String, nullable: true }) search?: string | null,
    @Args('archived', { type: () => Boolean, nullable: true }) archived?: boolean | null,
    @Args('cursor', { type: () => String, nullable: true }) cursor?: string | null,
    @Args('limit', { type: () => Int, nullable: true }) limit?: number | null,
  ): Promise<CrmCompanyContactPageType> {
    this.actor(gql.req);
    const page = await this.crm.listCompanyContacts({ organizationId }, { search, archived, cursor, limit });
    return { items: page.items.map(renderLink), nextCursor: page.nextCursor };
  }

  // ── one record ────────────────────────────────────────────────────────────

  /** Null for a contact that is not this organization's. */
  @Query(() => CrmContactType, { name: 'crmContact', nullable: true })
  async contact(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') _workspaceId: string,
    @Args('contactId') contactId: string,
  ): Promise<CrmContactType | null> {
    this.actor(gql.req);
    const page = await this.crm.contactPage({ organizationId }, contactId);
    return page ? renderContact(page) : null;
  }

  @Query(() => CrmCompanyType, { name: 'crmCompany', nullable: true })
  async company(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') _workspaceId: string,
    @Args('companyId') companyId: string,
  ): Promise<CrmCompanyType | null> {
    this.actor(gql.req);
    const page = await this.crm.companyPage({ organizationId }, companyId);
    return page ? renderCompany(page) : null;
  }

  @Query(() => CrmDuplicatesType, { name: 'crmPossibleDuplicates' })
  async possibleDuplicates(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') _workspaceId: string,
    @Args('input', { type: () => CrmDuplicateProbeInputType }) input: CrmDuplicateProbeInputType,
  ): Promise<CrmDuplicatesType> {
    this.actor(gql.req);
    const org = { organizationId };
    const probes = (input.details ?? []).map((detail) => ({ kind: detail.kind, value: detail.value }));
    const excludeId = input.excludeId ?? null;
    if (input.kind === 'company') {
      const companies = await this.crm.companyDuplicates(
        org,
        {
          name: input.name,
          countryCode: input.countryCode,
          registrationNumber: input.registrationNumber,
          taxId: input.taxId,
        },
        probes,
        excludeId,
      );
      return { contacts: [], companies: companies.map(renderCompanyDuplicate) };
    }
    const contacts = await this.crm.contactDuplicates(org, input.name, probes, excludeId);
    return { contacts: contacts.map(renderContactDuplicate), companies: [] };
  }

  /** `crm:manage` (bound): every change to one contact or company, newest first. */
  @Query(() => [CrmChangeType], { name: 'crmChanges' })
  async changes(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') _workspaceId: string,
    @Args('contactId', { type: () => String, nullable: true }) contactId?: string | null,
    @Args('companyId', { type: () => String, nullable: true }) companyId?: string | null,
  ): Promise<CrmChangeType[]> {
    this.actor(gql.req);
    const { rows, names } = await this.crm.changes({ organizationId }, { contactId, companyId });
    return rows.map((row) => ({
      id: row.id,
      subject: row.subject,
      subjectId: row.subjectId,
      field: row.field,
      fromValue: row.fromValue,
      toValue: row.toValue,
      actorId: row.actorId,
      actorName: names.get(row.actorId) ?? null,
      createdAt: row.createdAt.toISOString(),
    }));
  }

  // ── live ──────────────────────────────────────────────────────────────────

  /**
   * Changes to this organization's CRM. Bound as `graphql_subscription` to
   * `crm:use`; authorised once, at subscribe. Ids only, never names: a screen
   * reads again through the guarded queries. `sync` first, on every
   * (re)subscribe, because the engine has no replay.
   */
  @Subscription(() => CrmEventType, {
    name: 'crmEvents',
    // ⚠ REQUIRED, or clients get `data: null` forever.
    resolve: (payload: CrmEventType) => payload,
  })
  events(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') _workspaceId: string,
  ): AsyncIterableIterator<CrmEventType> {
    this.actor(gql.req);
    return withCatchUp<CrmChangeEvent, CrmEventType>({
      live: (this.pubsub ?? NULL_CRM_PUBSUB).asyncIterableIterator<CrmChangeEvent>(CRM_EVENT.changed),
      catchUp: async () => [{ kind: 'sync', subject: null, id: null, contactId: null, companyId: null, actorId: null }],
      transform: (event) =>
        crmEventReaches(event, organizationId)
          ? {
              kind: 'changed',
              subject: event.subject,
              id: event.id,
              contactId: event.contactId,
              companyId: event.companyId,
              actorId: event.actorId,
            }
          : null,
      keyOf: () => null,
    });
  }

  // ── adding (crm:use) ──────────────────────────────────────────────────────

  @Mutation(() => CrmContactType, { name: 'createCrmContact' })
  async createContact(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('input', { type: () => CreateCrmContactInputType }) input: CreateCrmContactInputType,
  ): Promise<CrmContactType> {
    const id = await this.writes.createContact({ organizationId, workspaceId }, this.actor(gql.req), {
      name: input.name,
      note: input.note,
      details: input.details ?? [],
      companyId: input.companyId,
      title: input.title,
      countryCode: input.countryCode,
      nickname: input.nickname,
      birthday: input.birthday,
    });
    return this.contactAfter(organizationId, id);
  }

  @Mutation(() => CrmCompanyType, { name: 'createCrmCompany' })
  async createCompany(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('input', { type: () => CreateCrmCompanyInputType }) input: CreateCrmCompanyInputType,
  ): Promise<CrmCompanyType> {
    const id = await this.writes.createCompany({ organizationId, workspaceId }, this.actor(gql.req), {
      name: input.name,
      note: input.note,
      details: input.details ?? [],
      countryCode: input.countryCode,
      registrationNumber: input.registrationNumber,
      taxId: input.taxId,
    });
    return this.companyAfter(organizationId, id);
  }

  @Mutation(() => CrmCompanyContactRowType, { name: 'linkCrmCompanyContact' })
  async link(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') _workspaceId: string,
    @Args('contactId') contactId: string,
    @Args('companyId') companyId: string,
    @Args('title', { type: () => String, nullable: true }) title?: string | null,
  ): Promise<CrmCompanyContactRowType> {
    const id = await this.writes.linkCompanyContact(
      { organizationId },
      this.actor(gql.req),
      contactId,
      companyId,
      title,
    );
    return this.linkAfter(organizationId, id);
  }

  @Mutation(() => CrmDetailType, { name: 'addCrmDetail' })
  async addDetail(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') _workspaceId: string,
    @Args('input', { type: () => AddCrmDetailInputType }) input: AddCrmDetailInputType,
  ): Promise<CrmDetailType> {
    const owner = detailOwner(input);
    const id = await this.writes.addDetail({ organizationId }, this.actor(gql.req), owner, {
      kind: input.kind,
      value: input.value,
      label: input.label,
      primary: input.primary,
    });
    return this.detailById(organizationId, id);
  }

  // ── editing and archiving (crm:manage) ────────────────────────────────────

  /** ⚠ From `expectedVersion`; a stale edit is refused with `CRM_CONFLICT_MESSAGE`. */
  @Mutation(() => CrmContactType, { name: 'updateCrmContact' })
  async updateContact(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') _workspaceId: string,
    @Args('contactId') contactId: string,
    @Args('expectedVersion', { type: () => Int }) expectedVersion: number,
    @Args('input', { type: () => UpdateCrmContactInputType }) input: UpdateCrmContactInputType,
  ): Promise<CrmContactType> {
    await this.writes.updateContact({ organizationId }, this.actor(gql.req), contactId, expectedVersion, {
      name: input.name,
      note: input.note,
      countryCode: input.countryCode,
      nickname: input.nickname,
      birthday: input.birthday,
    });
    return this.contactAfter(organizationId, contactId);
  }

  @Mutation(() => CrmCompanyType, { name: 'updateCrmCompany' })
  async updateCompany(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') _workspaceId: string,
    @Args('companyId') companyId: string,
    @Args('expectedVersion', { type: () => Int }) expectedVersion: number,
    @Args('input', { type: () => UpdateCrmCompanyInputType }) input: UpdateCrmCompanyInputType,
  ): Promise<CrmCompanyType> {
    await this.writes.updateCompany({ organizationId }, this.actor(gql.req), companyId, expectedVersion, {
      name: input.name,
      note: input.note,
      countryCode: input.countryCode,
      registrationNumber: input.registrationNumber,
      taxId: input.taxId,
    });
    return this.companyAfter(organizationId, companyId);
  }

  @Mutation(() => CrmCompanyContactRowType, { name: 'updateCrmCompanyContact' })
  async updateLink(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') _workspaceId: string,
    @Args('companyContactId') companyContactId: string,
    @Args('expectedVersion', { type: () => Int }) expectedVersion: number,
    @Args('title') title: string,
  ): Promise<CrmCompanyContactRowType> {
    await this.writes.updateCompanyContact(
      { organizationId },
      this.actor(gql.req),
      companyContactId,
      expectedVersion,
      title,
    );
    return this.linkAfter(organizationId, companyContactId);
  }

  @Mutation(() => CrmDetailType, { name: 'updateCrmDetail' })
  async updateDetail(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') _workspaceId: string,
    @Args('detailId') detailId: string,
    @Args('expectedVersion', { type: () => Int }) expectedVersion: number,
    @Args('input', { type: () => UpdateCrmDetailInputType }) input: UpdateCrmDetailInputType,
  ): Promise<CrmDetailType> {
    await this.writes.updateDetail({ organizationId }, this.actor(gql.req), detailId, expectedVersion, {
      value: input.value,
      label: input.label,
      primary: input.primary,
    });
    return this.detailById(organizationId, detailId);
  }

  /**
   * Merges `mergedContactId` into `keptContactId` (#256): the CRM's own part,
   * then every app's links. Safe to ask again: a merge that stopped part-way
   * (`completed` false) is finished by asking for the same pair.
   */
  @Mutation(() => CrmMergeType, { name: 'mergeCrmContacts' })
  async mergeContacts(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') _workspaceId: string,
    @Args('keptContactId') keptContactId: string,
    @Args('mergedContactId') mergedContactId: string,
  ): Promise<CrmMergeType> {
    const outcome = await this.merges.merge({ organizationId }, this.actor(gql.req), keptContactId, mergedContactId);
    return { ...outcome, id: outcome.mergeId, done: outcome.done.map((step) => ({ ...step })) };
  }

  /** Merges this contact is part of that still wait for an app: what "Finish merging" offers. */
  @Query(() => [CrmMergeType], { name: 'crmUnfinishedMerges' })
  async unfinishedMerges(
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') _workspaceId: string,
    @Args('contactId') contactId: string,
  ): Promise<CrmMergeType[]> {
    const rows = await this.merges.unfinished({ organizationId }, contactId);
    return rows.map((row) => ({
      id: row.id,
      keptContactId: row.keptContactId,
      mergedContactId: row.mergedContactId,
      completed: false,
      done: [],
      waitingFor: null,
    }));
  }

  @Mutation(() => CrmContactType, { name: 'setCrmContactArchived' })
  async setContactArchived(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') _workspaceId: string,
    @Args('contactId') contactId: string,
    @Args('expectedVersion', { type: () => Int }) expectedVersion: number,
    @Args('archived') archived: boolean,
  ): Promise<CrmContactType> {
    await this.writes.setContactArchived({ organizationId }, this.actor(gql.req), contactId, expectedVersion, archived);
    return this.contactAfter(organizationId, contactId);
  }

  @Mutation(() => CrmCompanyType, { name: 'setCrmCompanyArchived' })
  async setCompanyArchived(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') _workspaceId: string,
    @Args('companyId') companyId: string,
    @Args('expectedVersion', { type: () => Int }) expectedVersion: number,
    @Args('archived') archived: boolean,
  ): Promise<CrmCompanyType> {
    await this.writes.setCompanyArchived({ organizationId }, this.actor(gql.req), companyId, expectedVersion, archived);
    return this.companyAfter(organizationId, companyId);
  }

  @Mutation(() => CrmCompanyContactRowType, { name: 'setCrmCompanyContactArchived' })
  async setLinkArchived(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') _workspaceId: string,
    @Args('companyContactId') companyContactId: string,
    @Args('expectedVersion', { type: () => Int }) expectedVersion: number,
    @Args('archived') archived: boolean,
  ): Promise<CrmCompanyContactRowType> {
    await this.writes.setCompanyContactArchived(
      { organizationId },
      this.actor(gql.req),
      companyContactId,
      expectedVersion,
      archived,
    );
    return this.linkAfter(organizationId, companyContactId);
  }

  @Mutation(() => CrmDetailType, { name: 'setCrmDetailArchived' })
  async setDetailArchived(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') _workspaceId: string,
    @Args('detailId') detailId: string,
    @Args('expectedVersion', { type: () => Int }) expectedVersion: number,
    @Args('archived') archived: boolean,
  ): Promise<CrmDetailType> {
    await this.writes.setDetailArchived({ organizationId }, this.actor(gql.req), detailId, expectedVersion, archived);
    return this.detailById(organizationId, detailId);
  }

  // ── the account link (crm:link_members, organization level — #284) ──────

  /**
   * Current members the picker offers, each with the contact that already
   * has them. ⚠ Bound to `crm:link_members`, not `crm:use`: the list of the
   * organization's accounts and e-mails is for those who may link them.
   */
  @Query(() => [CrmLinkableMemberType], { name: 'crmLinkableMembers' })
  async linkableMembers(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') _workspaceId: string,
    @Args('search', { type: () => String, nullable: true }) search?: string | null,
  ): Promise<CrmLinkableMemberType[]> {
    this.actor(gql.req);
    const members = await this.crm.linkableMembers({ organizationId }, search ?? '');
    return members.map((member) => ({ ...member }));
  }

  @Mutation(() => CrmContactType, { name: 'linkCrmContactMember' })
  async linkMember(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('contactId') contactId: string,
    @Args('expectedVersion', { type: () => Int }) expectedVersion: number,
    @Args('userId') userId: string,
  ): Promise<CrmContactType> {
    await this.writes.linkMember(
      { organizationId, workspaceId },
      this.actor(gql.req),
      contactId,
      expectedVersion,
      userId,
    );
    return this.contactAfter(organizationId, contactId);
  }

  @Mutation(() => CrmContactType, { name: 'unlinkCrmContactMember' })
  async unlinkMember(
    @Context() gql: { req?: unknown },
    @Args('organizationId') organizationId: string,
    @Args('workspaceId') workspaceId: string,
    @Args('contactId') contactId: string,
    @Args('expectedVersion', { type: () => Int }) expectedVersion: number,
  ): Promise<CrmContactType> {
    await this.writes.unlinkMember({ organizationId, workspaceId }, this.actor(gql.req), contactId, expectedVersion);
    return this.contactAfter(organizationId, contactId);
  }

  // ── internals ─────────────────────────────────────────────────────────────

  private async contactAfter(organizationId: string, contactId: string): Promise<CrmContactType> {
    const page = await this.crm.contactPage({ organizationId }, contactId);
    if (!page) throw crmRefusal('not_found');
    return renderContact(page);
  }

  private async companyAfter(organizationId: string, companyId: string): Promise<CrmCompanyType> {
    const page = await this.crm.companyPage({ organizationId }, companyId);
    if (!page) throw crmRefusal('not_found');
    return renderCompany(page);
  }

  private async linkAfter(organizationId: string, id: string): Promise<CrmCompanyContactRowType> {
    const view = await this.crm.companyContactView({ organizationId }, id);
    if (!view) throw crmRefusal('not_found');
    return renderLink(view);
  }

  private async detailById(organizationId: string, id: string): Promise<CrmDetailType> {
    const row = await this.crm.detail({ organizationId }, id);
    if (!row) throw crmRefusal('not_found');
    return renderDetail(row);
  }

  private actor(request: unknown): string {
    const actorId = this.options.resolveActorId?.(request);
    if (!actorId) throw crmRefusal('not_signed_in');
    return actorId;
  }
}

/** Exactly one owner, or the refusal that says so. */
function detailOwner(input: AddCrmDetailInputType): CrmDetailOwner {
  const owners = [input.contactId, input.companyContactId, input.companyId].filter(Boolean);
  if (owners.length !== 1) throw crmRefusal('invalid_owner');
  if (input.contactId) return { kind: 'contact', contactId: input.contactId };
  if (input.companyContactId) return { kind: 'company_contact', companyContactId: input.companyContactId };
  if (input.companyId) return { kind: 'company', companyId: input.companyId };
  throw new CrmWriteError('invalid_owner', 'A detail needs an owner.');
}

function iso(date: Date | null): string | null {
  return date ? date.toISOString() : null;
}

function renderDetail(row: CrmDetailRow): CrmDetailType {
  return {
    id: row.id,
    kind: row.kind,
    value: row.value,
    label: row.label,
    primary: row.primary,
    version: row.version,
    archivedAt: iso(row.archivedAt),
  };
}

function renderEntry(entry: CrmPickEntry): CrmPickEntryType {
  return { ...entry };
}

function renderPeriod(period: CrmNamePeriod): CrmNamePeriodType {
  return { name: period.name, since: iso(period.since), until: iso(period.until) };
}

function renderContactDuplicate(duplicate: CrmContactDuplicate): CrmContactDuplicateType {
  return {
    contactId: duplicate.contactId,
    name: duplicate.name,
    reasons: [...duplicate.reasons],
    archived: duplicate.archived,
    entries: duplicate.entries.map(renderEntry),
  };
}

function renderCompanyDuplicate(duplicate: CrmCompanyDuplicate): CrmCompanyDuplicateType {
  return { ...duplicate, reasons: [...duplicate.reasons] };
}

function renderLink(view: CrmCompanyContactView): CrmCompanyContactRowType {
  return {
    id: view.row.id,
    title: view.row.title,
    version: view.row.version,
    archivedAt: iso(view.row.archivedAt),
    contactId: view.row.contactId,
    contactName: view.contactName,
    contactArchived: view.contactArchived,
    companyId: view.row.companyId,
    companyName: view.companyName,
    companyArchived: view.companyArchived,
    phone: view.phone,
    email: view.email,
  };
}

function renderContact(page: CrmContactPageView): CrmContactType {
  const { contact } = page;
  return {
    id: contact.id,
    name: contact.name,
    note: contact.note,
    version: contact.version,
    archivedAt: iso(contact.archivedAt),
    mergedIntoId: contact.mergedIntoId,
    countryCode: contact.countryCode,
    nickname: contact.nickname,
    birthday: contact.birthday,
    member: page.member ? { ...page.member } : null,
    createdAt: contact.createdAt.toISOString(),
    updatedAt: contact.updatedAt.toISOString(),
    details: page.details.map(renderDetail),
    companies: page.companies.map((link) => ({
      id: link.row.id,
      title: link.row.title,
      version: link.row.version,
      archivedAt: iso(link.row.archivedAt),
      companyId: link.company.id,
      companyName: link.company.name,
      companyArchived: link.company.archivedAt !== null,
      details: link.details.map(renderDetail),
    })),
    entries: page.entries.map(renderEntry),
    nameHistory: page.nameHistory.map(renderPeriod),
    duplicates: page.duplicates.map(renderContactDuplicate),
  };
}

function renderCompany(page: CrmCompanyPageView): CrmCompanyType {
  const { company } = page;
  return {
    id: company.id,
    name: company.name,
    note: company.note,
    countryCode: company.countryCode,
    registrationNumber: company.registrationNumber,
    taxId: company.taxId,
    version: company.version,
    archivedAt: iso(company.archivedAt),
    createdAt: company.createdAt.toISOString(),
    updatedAt: company.updatedAt.toISOString(),
    details: page.details.map(renderDetail),
    contacts: page.contacts.map((link) => ({
      id: link.row.id,
      title: link.row.title,
      version: link.row.version,
      archivedAt: iso(link.row.archivedAt),
      contactId: link.contact.id,
      contactName: link.contact.name,
      contactArchived: link.contact.archivedAt !== null,
      details: link.details.map(renderDetail),
    })),
    nameHistory: page.nameHistory.map(renderPeriod),
    duplicates: page.duplicates.map(renderCompanyDuplicate),
  };
}
