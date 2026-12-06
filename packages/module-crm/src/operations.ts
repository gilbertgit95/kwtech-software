/**
 * Every GraphQL document this module sends, as data — validated against the
 * served schema by `apps/web-server/test/module-operations.test.ts`.
 *
 * ⚠ FRAMEWORK-FREE, exported from the package ROOT, so the server validating
 * them never resolves React to read a string.
 */

const DETAIL = 'id kind value label primary version archivedAt';
const ENTRY = 'contactId contactName companyId companyName companyContactId title label phone email';
const NAME_PERIOD = 'name since until';
const CONTACT_DUPLICATE = `contactId name reasons archived entries { ${ENTRY} }`;
const COMPANY_DUPLICATE = 'companyId name countryCode reasons archived phone email';
const CONTACT_SUMMARY = 'id name nickname countryCode archivedAt companies phone email';
const COMPANY_SUMMARY = 'id name countryCode archivedAt contactCount phone email';
const COMPANY_CONTACT_ROW =
  'id title version archivedAt contactId contactName contactArchived companyId companyName companyArchived phone email';
const CONTACT = `id name note version archivedAt mergedIntoId countryCode nickname birthday createdAt updatedAt
  member { userId displayName email state }
  details { ${DETAIL} }
  companies { id title version archivedAt companyId companyName companyArchived details { ${DETAIL} } }
  entries { ${ENTRY} }
  nameHistory { ${NAME_PERIOD} }
  duplicates { ${CONTACT_DUPLICATE} }`;
const COMPANY = `id name note countryCode registrationNumber taxId version archivedAt createdAt updatedAt
  details { ${DETAIL} }
  contacts { id title version archivedAt contactId contactName contactArchived details { ${DETAIL} } }
  nameHistory { ${NAME_PERIOD} }
  duplicates { ${COMPANY_DUPLICATE} }`;
const MERGE = 'id keptContactId mergedContactId completed done { app moved } waitingFor';
const SCOPE_VARS = '$organizationId: String!, $workspaceId: String!';
const SCOPE_ARGS = 'organizationId: $organizationId, workspaceId: $workspaceId';
const LIST_VARS = `${SCOPE_VARS}, $search: String, $archived: Boolean, $cursor: String, $limit: Int`;
const LIST_ARGS = `${SCOPE_ARGS}, search: $search, archived: $archived, cursor: $cursor, limit: $limit`;

export const CRM_OPERATIONS = {
  crmContacts: `query CrmContacts(${LIST_VARS}) {
    crmContacts(${LIST_ARGS}) { items { ${CONTACT_SUMMARY} } nextCursor }
  }`,

  /** Null for a contact that is not this organization's. */
  crmContact: `query CrmContact(${SCOPE_VARS}, $contactId: String!) {
    crmContact(${SCOPE_ARGS}, contactId: $contactId) { ${CONTACT} }
  }`,

  crmCompanies: `query CrmCompanies(${LIST_VARS}) {
    crmCompanies(${LIST_ARGS}) { items { ${COMPANY_SUMMARY} } nextCursor }
  }`,

  crmCompany: `query CrmCompany(${SCOPE_VARS}, $companyId: String!) {
    crmCompany(${SCOPE_ARGS}, companyId: $companyId) { ${COMPANY} }
  }`,

  crmCompanyContacts: `query CrmCompanyContacts(${LIST_VARS}) {
    crmCompanyContacts(${LIST_ARGS}) { items { ${COMPANY_CONTACT_ROW} } nextCursor }
  }`,

  /** The hints while adding: who might already be there. Never blocks anything. */
  crmPossibleDuplicates: `query CrmPossibleDuplicates(${SCOPE_VARS}, $input: CrmDuplicateProbeInput!) {
    crmPossibleDuplicates(${SCOPE_ARGS}, input: $input) {
      contacts { ${CONTACT_DUPLICATE} }
      companies { ${COMPANY_DUPLICATE} }
    }
  }`,

  /** `crm:manage` only: every change to one contact or company. */
  crmChanges: `query CrmChanges(${SCOPE_VARS}, $contactId: String, $companyId: String) {
    crmChanges(${SCOPE_ARGS}, contactId: $contactId, companyId: $companyId) {
      id subject subjectId field fromValue toValue actorId actorName createdAt
    }
  }`,

  /** `sync` first on every (re)subscribe, then `changed` with the ids it concerns. */
  crmEvents: `subscription CrmEvents(${SCOPE_VARS}) {
    crmEvents(${SCOPE_ARGS}) { kind subject id contactId companyId actorId }
  }`,

  createCrmContact: `mutation CreateCrmContact(${SCOPE_VARS}, $input: CreateCrmContactInput!) {
    createCrmContact(${SCOPE_ARGS}, input: $input) { ${CONTACT} }
  }`,

  createCrmCompany: `mutation CreateCrmCompany(${SCOPE_VARS}, $input: CreateCrmCompanyInput!) {
    createCrmCompany(${SCOPE_ARGS}, input: $input) { ${COMPANY} }
  }`,

  /** Links a contact to a company, or brings back the link they had. */
  linkCrmCompanyContact: `mutation LinkCrmCompanyContact(${SCOPE_VARS}, $contactId: String!, $companyId: String!, $title: String) {
    linkCrmCompanyContact(${SCOPE_ARGS}, contactId: $contactId, companyId: $companyId, title: $title) { ${COMPANY_CONTACT_ROW} }
  }`,

  addCrmDetail: `mutation AddCrmDetail(${SCOPE_VARS}, $input: AddCrmDetailInput!) {
    addCrmDetail(${SCOPE_ARGS}, input: $input) { ${DETAIL} }
  }`,

  updateCrmContact: `mutation UpdateCrmContact(${SCOPE_VARS}, $contactId: String!, $expectedVersion: Int!, $input: UpdateCrmContactInput!) {
    updateCrmContact(${SCOPE_ARGS}, contactId: $contactId, expectedVersion: $expectedVersion, input: $input) { ${CONTACT} }
  }`,

  updateCrmCompany: `mutation UpdateCrmCompany(${SCOPE_VARS}, $companyId: String!, $expectedVersion: Int!, $input: UpdateCrmCompanyInput!) {
    updateCrmCompany(${SCOPE_ARGS}, companyId: $companyId, expectedVersion: $expectedVersion, input: $input) { ${COMPANY} }
  }`,

  updateCrmCompanyContact: `mutation UpdateCrmCompanyContact(${SCOPE_VARS}, $companyContactId: String!, $expectedVersion: Int!, $title: String!) {
    updateCrmCompanyContact(${SCOPE_ARGS}, companyContactId: $companyContactId, expectedVersion: $expectedVersion, title: $title) { ${COMPANY_CONTACT_ROW} }
  }`,

  updateCrmDetail: `mutation UpdateCrmDetail(${SCOPE_VARS}, $detailId: String!, $expectedVersion: Int!, $input: UpdateCrmDetailInput!) {
    updateCrmDetail(${SCOPE_ARGS}, detailId: $detailId, expectedVersion: $expectedVersion, input: $input) { ${DETAIL} }
  }`,

  /** Merges `mergedContactId` into `keptContactId` (#256). Ask again to finish one that stopped part-way. */
  mergeCrmContacts: `mutation MergeCrmContacts(${SCOPE_VARS}, $keptContactId: String!, $mergedContactId: String!) {
    mergeCrmContacts(${SCOPE_ARGS}, keptContactId: $keptContactId, mergedContactId: $mergedContactId) { ${MERGE} }
  }`,

  crmUnfinishedMerges: `query CrmUnfinishedMerges(${SCOPE_VARS}, $contactId: String!) {
    crmUnfinishedMerges(${SCOPE_ARGS}, contactId: $contactId) { ${MERGE} }
  }`,

  setCrmContactArchived: `mutation SetCrmContactArchived(${SCOPE_VARS}, $contactId: String!, $expectedVersion: Int!, $archived: Boolean!) {
    setCrmContactArchived(${SCOPE_ARGS}, contactId: $contactId, expectedVersion: $expectedVersion, archived: $archived) { ${CONTACT} }
  }`,

  setCrmCompanyArchived: `mutation SetCrmCompanyArchived(${SCOPE_VARS}, $companyId: String!, $expectedVersion: Int!, $archived: Boolean!) {
    setCrmCompanyArchived(${SCOPE_ARGS}, companyId: $companyId, expectedVersion: $expectedVersion, archived: $archived) { ${COMPANY} }
  }`,

  /** Unlinking a contact from a company is archiving the link; linking again restores it. */
  setCrmCompanyContactArchived: `mutation SetCrmCompanyContactArchived(${SCOPE_VARS}, $companyContactId: String!, $expectedVersion: Int!, $archived: Boolean!) {
    setCrmCompanyContactArchived(${SCOPE_ARGS}, companyContactId: $companyContactId, expectedVersion: $expectedVersion, archived: $archived) { ${COMPANY_CONTACT_ROW} }
  }`,

  setCrmDetailArchived: `mutation SetCrmDetailArchived(${SCOPE_VARS}, $detailId: String!, $expectedVersion: Int!, $archived: Boolean!) {
    setCrmDetailArchived(${SCOPE_ARGS}, detailId: $detailId, expectedVersion: $expectedVersion, archived: $archived) { ${DETAIL} }
  }`,

  /** #284, `crm:link_members`: current members for the link picker, and who already has each. */
  crmLinkableMembers: `query CrmLinkableMembers(${SCOPE_VARS}, $search: String) {
    crmLinkableMembers(${SCOPE_ARGS}, search: $search) { userId displayName email linkedContactId linkedContactName }
  }`,

  /** #284: this contact IS that member. The member is told. */
  linkCrmContactMember: `mutation LinkCrmContactMember(${SCOPE_VARS}, $contactId: String!, $expectedVersion: Int!, $userId: String!) {
    linkCrmContactMember(${SCOPE_ARGS}, contactId: $contactId, expectedVersion: $expectedVersion, userId: $userId) { ${CONTACT} }
  }`,

  unlinkCrmContactMember: `mutation UnlinkCrmContactMember(${SCOPE_VARS}, $contactId: String!, $expectedVersion: Int!) {
    unlinkCrmContactMember(${SCOPE_ARGS}, contactId: $contactId, expectedVersion: $expectedVersion) { ${CONTACT} }
  }`,
} as const;
