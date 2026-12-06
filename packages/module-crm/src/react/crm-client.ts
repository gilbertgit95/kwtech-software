'use client';

import { CRM_OPERATIONS } from '../operations.js';
import type { CrmDetailKind } from '../types.js';

/**
 * How the CRM app reaches the API — through the app's same-origin route
 * handler, which attaches the session (`/api/auth/graphql`, module-auth's).
 */
export const DEFAULT_GRAPHQL_PATH = '/api/auth/graphql';

export interface CrmScopeView {
  organizationId: string;
  workspaceId: string;
}

export interface CrmDetailView {
  id: string;
  kind: CrmDetailKind;
  value: string;
  label: string;
  primary: boolean;
  version: number;
  archivedAt: string | null;
}

export interface CrmPickEntryView {
  contactId: string;
  contactName: string;
  companyId: string | null;
  companyName: string | null;
  companyContactId: string | null;
  title: string;
  label: string;
  phone: string | null;
  email: string | null;
}

export interface CrmNamePeriodView {
  name: string;
  since: string | null;
  until: string | null;
}

export interface CrmContactDuplicateView {
  contactId: string;
  name: string;
  reasons: string[];
  archived: boolean;
  entries: CrmPickEntryView[];
}

export interface CrmCompanyDuplicateView {
  companyId: string;
  name: string;
  countryCode: string | null;
  reasons: string[];
  archived: boolean;
  phone: string | null;
  email: string | null;
}

export interface CrmContactSummaryView {
  id: string;
  name: string;
  nickname: string;
  countryCode: string | null;
  archivedAt: string | null;
  companies: string[];
  phone: string | null;
  email: string | null;
}

export interface CrmCompanySummaryView {
  id: string;
  name: string;
  countryCode: string | null;
  archivedAt: string | null;
  contactCount: number;
  phone: string | null;
  email: string | null;
}

export interface CrmCompanyContactRowView {
  id: string;
  title: string;
  version: number;
  archivedAt: string | null;
  contactId: string;
  contactName: string;
  contactArchived: boolean;
  companyId: string;
  companyName: string;
  companyArchived: boolean;
  phone: string | null;
  email: string | null;
}

/** A merge of two contacts, and how far it got (#256). */
export interface CrmMergeView {
  id: string;
  keptContactId: string;
  mergedContactId: string;
  completed: boolean;
  done: Array<{ app: string; moved: number }>;
  /** The app that could not move its records yet. */
  waitingFor: string | null;
}

/** #284: a contact's account link. `state`: `member`, `former_member` (left; does nothing) or `unknown`. */
export interface CrmLinkedMemberView {
  userId: string;
  displayName: string | null;
  email: string | null;
  state: 'member' | 'former_member' | 'unknown';
}

/** #284: a member the link picker offers, and the contact that already has them. */
export interface CrmLinkableMemberView {
  userId: string;
  displayName: string;
  email: string | null;
  linkedContactId: string | null;
  linkedContactName: string | null;
}

export interface CrmContactView {
  id: string;
  name: string;
  note: string;
  version: number;
  archivedAt: string | null;
  /** Merged into another contact (#256): archived, everything moved there. */
  mergedIntoId: string | null;
  /** #268: ISO code or null; '' for no nickname; `YYYY-MM-DD` / `--MM-DD` or null. */
  countryCode: string | null;
  nickname: string;
  birthday: string | null;
  /** #284: the organization member this person is, or null. */
  member: CrmLinkedMemberView | null;
  createdAt: string;
  updatedAt: string;
  details: CrmDetailView[];
  companies: Array<{
    id: string;
    title: string;
    version: number;
    archivedAt: string | null;
    companyId: string;
    companyName: string;
    companyArchived: boolean;
    details: CrmDetailView[];
  }>;
  entries: CrmPickEntryView[];
  nameHistory: CrmNamePeriodView[];
  duplicates: CrmContactDuplicateView[];
}

export interface CrmCompanyView {
  id: string;
  name: string;
  note: string;
  countryCode: string | null;
  registrationNumber: string | null;
  taxId: string | null;
  version: number;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  details: CrmDetailView[];
  contacts: Array<{
    id: string;
    title: string;
    version: number;
    archivedAt: string | null;
    contactId: string;
    contactName: string;
    contactArchived: boolean;
    details: CrmDetailView[];
  }>;
  nameHistory: CrmNamePeriodView[];
  duplicates: CrmCompanyDuplicateView[];
}

export interface CrmChangeView {
  id: string;
  subject: string;
  subjectId: string;
  field: string;
  fromValue: string | null;
  toValue: string | null;
  actorId: string;
  actorName: string | null;
  createdAt: string;
}

export interface CrmPage<T> {
  items: T[];
  nextCursor: string | null;
}

export interface CrmListFilter {
  search?: string | null;
  archived?: boolean | null;
  cursor?: string | null;
  limit?: number | null;
}

export interface CrmDetailInput {
  kind: string;
  value: string;
  label?: string | null;
  primary?: boolean | null;
}

/** #268: a contact's fields beside its name. '' clears one in an edit; absent leaves it. */
export interface CrmContactFieldsInput {
  countryCode?: string;
  nickname?: string;
  birthday?: string;
}

/** #268: a company's fields beside its name, as `CrmContactFieldsInput`. */
export interface CrmCompanyFieldsInput {
  countryCode?: string;
  registrationNumber?: string;
  taxId?: string;
}

/** Exactly one of the three. */
export type CrmDetailOwnerInput = { contactId: string } | { companyContactId: string } | { companyId: string };

export interface CrmEventView {
  kind: string;
  subject: string | null;
  id: string | null;
  contactId: string | null;
  companyId: string | null;
  actorId: string | null;
}

export interface CrmClient {
  contacts(scope: CrmScopeView, filter: CrmListFilter): Promise<CrmPage<CrmContactSummaryView>>;
  contact(scope: CrmScopeView, contactId: string): Promise<CrmContactView | null>;
  companies(scope: CrmScopeView, filter: CrmListFilter): Promise<CrmPage<CrmCompanySummaryView>>;
  company(scope: CrmScopeView, companyId: string): Promise<CrmCompanyView | null>;
  companyContacts(scope: CrmScopeView, filter: CrmListFilter): Promise<CrmPage<CrmCompanyContactRowView>>;
  possibleDuplicates(
    scope: CrmScopeView,
    input: {
      kind: 'contact' | 'company';
      name: string;
      details: { kind: string; value: string }[];
      excludeId?: string;
      /** A company's, so far (#268). */
      countryCode?: string | null;
      registrationNumber?: string;
      taxId?: string;
    },
  ): Promise<{ contacts: CrmContactDuplicateView[]; companies: CrmCompanyDuplicateView[] }>;
  changes(scope: CrmScopeView, target: { contactId?: string; companyId?: string }): Promise<CrmChangeView[]>;
  createContact(
    scope: CrmScopeView,
    input: CrmContactFieldsInput & {
      name: string;
      note?: string;
      details?: CrmDetailInput[];
      companyId?: string;
      title?: string;
    },
  ): Promise<CrmContactView>;
  createCompany(
    scope: CrmScopeView,
    input: CrmCompanyFieldsInput & { name: string; note?: string; details?: CrmDetailInput[] },
  ): Promise<CrmCompanyView>;
  link(scope: CrmScopeView, contactId: string, companyId: string, title?: string): Promise<CrmCompanyContactRowView>;
  addDetail(scope: CrmScopeView, owner: CrmDetailOwnerInput, detail: CrmDetailInput): Promise<CrmDetailView>;
  updateContact(
    scope: CrmScopeView,
    contactId: string,
    expectedVersion: number,
    input: CrmContactFieldsInput & { name?: string; note?: string },
  ): Promise<CrmContactView>;
  updateCompany(
    scope: CrmScopeView,
    companyId: string,
    expectedVersion: number,
    input: CrmCompanyFieldsInput & { name?: string; note?: string },
  ): Promise<CrmCompanyView>;
  updateLink(
    scope: CrmScopeView,
    linkId: string,
    expectedVersion: number,
    title: string,
  ): Promise<CrmCompanyContactRowView>;
  updateDetail(
    scope: CrmScopeView,
    detailId: string,
    expectedVersion: number,
    input: { value?: string; label?: string; primary?: boolean },
  ): Promise<CrmDetailView>;
  setContactArchived(scope: CrmScopeView, id: string, expectedVersion: number, archived: boolean): Promise<void>;
  /** Merges one contact into another (#256); asked again, finishes one that stopped part-way. */
  mergeContacts(scope: CrmScopeView, keptContactId: string, mergedContactId: string): Promise<CrmMergeView>;
  unfinishedMerges(scope: CrmScopeView, contactId: string): Promise<CrmMergeView[]>;
  setCompanyArchived(scope: CrmScopeView, id: string, expectedVersion: number, archived: boolean): Promise<void>;
  setLinkArchived(scope: CrmScopeView, id: string, expectedVersion: number, archived: boolean): Promise<void>;
  setDetailArchived(scope: CrmScopeView, id: string, expectedVersion: number, archived: boolean): Promise<void>;
  /** #284, `crm:link_members`: members to link, by name or e-mail. */
  linkableMembers(scope: CrmScopeView, search: string): Promise<CrmLinkableMemberView[]>;
  linkMember(scope: CrmScopeView, contactId: string, expectedVersion: number, userId: string): Promise<void>;
  unlinkMember(scope: CrmScopeView, contactId: string, expectedVersion: number): Promise<void>;
}

export function createCrmClient(options: { graphqlPath?: string } = {}): CrmClient {
  const path = options.graphqlPath ?? DEFAULT_GRAPHQL_PATH;
  const ops = CRM_OPERATIONS;

  /** One request shape for every call. Throws the API's FIRST message: the refusals are written for a reader. */
  async function graphql<T>(document: string, variables: Record<string, unknown>): Promise<T> {
    let response: Response;
    try {
      response = await fetch(path, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ query: document, variables }),
        cache: 'no-store',
      });
    } catch {
      throw new Error('Cannot reach the server. Check the connection and try again.');
    }
    if (!response.ok) {
      throw new Error(response.status === 401 ? 'Your session has ended. Sign in again.' : 'Cannot reach the server.');
    }
    const body = (await response.json()) as { data?: T; errors?: { message: string }[] };
    if (body.errors?.length) throw new Error(body.errors[0]?.message ?? 'The request was refused.');
    if (!body.data) throw new Error('The server returned no data.');
    return body.data;
  }

  const scoped = (scope: CrmScopeView, extra: Record<string, unknown> = {}) => ({
    organizationId: scope.organizationId,
    workspaceId: scope.workspaceId,
    ...extra,
  });

  return {
    async contacts(scope, filter) {
      return (
        await graphql<{ crmContacts: CrmPage<CrmContactSummaryView> }>(ops.crmContacts, scoped(scope, { ...filter }))
      ).crmContacts;
    },
    async contact(scope, contactId) {
      return (await graphql<{ crmContact: CrmContactView | null }>(ops.crmContact, scoped(scope, { contactId })))
        .crmContact;
    },
    async companies(scope, filter) {
      return (
        await graphql<{ crmCompanies: CrmPage<CrmCompanySummaryView> }>(ops.crmCompanies, scoped(scope, { ...filter }))
      ).crmCompanies;
    },
    async company(scope, companyId) {
      return (await graphql<{ crmCompany: CrmCompanyView | null }>(ops.crmCompany, scoped(scope, { companyId })))
        .crmCompany;
    },
    async companyContacts(scope, filter) {
      return (
        await graphql<{ crmCompanyContacts: CrmPage<CrmCompanyContactRowView> }>(
          ops.crmCompanyContacts,
          scoped(scope, { ...filter }),
        )
      ).crmCompanyContacts;
    },
    async possibleDuplicates(scope, input) {
      return (
        await graphql<{
          crmPossibleDuplicates: { contacts: CrmContactDuplicateView[]; companies: CrmCompanyDuplicateView[] };
        }>(ops.crmPossibleDuplicates, scoped(scope, { input }))
      ).crmPossibleDuplicates;
    },
    async changes(scope, target) {
      return (await graphql<{ crmChanges: CrmChangeView[] }>(ops.crmChanges, scoped(scope, { ...target }))).crmChanges;
    },
    async createContact(scope, input) {
      return (await graphql<{ createCrmContact: CrmContactView }>(ops.createCrmContact, scoped(scope, { input })))
        .createCrmContact;
    },
    async createCompany(scope, input) {
      return (await graphql<{ createCrmCompany: CrmCompanyView }>(ops.createCrmCompany, scoped(scope, { input })))
        .createCrmCompany;
    },
    async link(scope, contactId, companyId, title) {
      return (
        await graphql<{ linkCrmCompanyContact: CrmCompanyContactRowView }>(
          ops.linkCrmCompanyContact,
          scoped(scope, { contactId, companyId, title: title ?? null }),
        )
      ).linkCrmCompanyContact;
    },
    async addDetail(scope, owner, detail) {
      return (
        await graphql<{ addCrmDetail: CrmDetailView }>(
          ops.addCrmDetail,
          scoped(scope, { input: { ...owner, ...detail } }),
        )
      ).addCrmDetail;
    },
    async updateContact(scope, contactId, expectedVersion, input) {
      return (
        await graphql<{ updateCrmContact: CrmContactView }>(
          ops.updateCrmContact,
          scoped(scope, { contactId, expectedVersion, input }),
        )
      ).updateCrmContact;
    },
    async updateCompany(scope, companyId, expectedVersion, input) {
      return (
        await graphql<{ updateCrmCompany: CrmCompanyView }>(
          ops.updateCrmCompany,
          scoped(scope, { companyId, expectedVersion, input }),
        )
      ).updateCrmCompany;
    },
    async updateLink(scope, companyContactId, expectedVersion, title) {
      return (
        await graphql<{ updateCrmCompanyContact: CrmCompanyContactRowView }>(
          ops.updateCrmCompanyContact,
          scoped(scope, { companyContactId, expectedVersion, title }),
        )
      ).updateCrmCompanyContact;
    },
    async updateDetail(scope, detailId, expectedVersion, input) {
      return (
        await graphql<{ updateCrmDetail: CrmDetailView }>(
          ops.updateCrmDetail,
          scoped(scope, { detailId, expectedVersion, input }),
        )
      ).updateCrmDetail;
    },
    async mergeContacts(scope, keptContactId, mergedContactId) {
      return (
        await graphql<{ mergeCrmContacts: CrmMergeView }>(
          ops.mergeCrmContacts,
          scoped(scope, { keptContactId, mergedContactId }),
        )
      ).mergeCrmContacts;
    },
    async unfinishedMerges(scope, contactId) {
      return (
        await graphql<{ crmUnfinishedMerges: CrmMergeView[] }>(ops.crmUnfinishedMerges, scoped(scope, { contactId }))
      ).crmUnfinishedMerges;
    },
    async setContactArchived(scope, contactId, expectedVersion, archived) {
      await graphql(ops.setCrmContactArchived, scoped(scope, { contactId, expectedVersion, archived }));
    },
    async setCompanyArchived(scope, companyId, expectedVersion, archived) {
      await graphql(ops.setCrmCompanyArchived, scoped(scope, { companyId, expectedVersion, archived }));
    },
    async setLinkArchived(scope, companyContactId, expectedVersion, archived) {
      await graphql(ops.setCrmCompanyContactArchived, scoped(scope, { companyContactId, expectedVersion, archived }));
    },
    async setDetailArchived(scope, detailId, expectedVersion, archived) {
      await graphql(ops.setCrmDetailArchived, scoped(scope, { detailId, expectedVersion, archived }));
    },
    async linkableMembers(scope, search) {
      return (
        await graphql<{ crmLinkableMembers: CrmLinkableMemberView[] }>(
          ops.crmLinkableMembers,
          scoped(scope, { search }),
        )
      ).crmLinkableMembers;
    },
    async linkMember(scope, contactId, expectedVersion, userId) {
      await graphql(ops.linkCrmContactMember, scoped(scope, { contactId, expectedVersion, userId }));
    },
    async unlinkMember(scope, contactId, expectedVersion) {
      await graphql(ops.unlinkCrmContactMember, scoped(scope, { contactId, expectedVersion }));
    },
  };
}
