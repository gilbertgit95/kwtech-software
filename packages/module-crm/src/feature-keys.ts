import type { FeatureContribution, LimitContribution } from '@kwtech/module-kit';

/**
 * What the CRM lets somebody do, and how much of it (#250, #251).
 *
 * ⚠ WORKSPACE LEVEL, like every sub-app's key, although the RECORDS are the
 * organization's. The Apps page asks the key of the workspace in the URL, the
 * guard checks it there, and the services then read the organization that
 * workspace belongs to. A member whose role in this workspace leaves the CRM
 * out sees no CRM here, whatever they hold elsewhere (#250, Permissions).
 *
 * Split by risk, as #250 decided: READING and ADDING are nearly free — every
 * role preset carries `crm:use` — while CHANGING or ARCHIVING what everybody
 * relies on needs `crm:manage`. Adding cannot destroy anything; an edit can
 * rename the customer on every receipt.
 */
export const CRM_FEATURE = {
  /** Open the CRM; list, search and view contacts and companies; add them, their details, and link a contact to a company. */
  use: 'crm:use',
  /** Edit, archive and restore contacts, companies, their links and details; read the full change log. */
  manage: 'crm:manage',
  /**
   * Link a contact to an organization member, and unlink it (#284).
   * ⚠ ORGANIZATION level, unlike the two above — see the registry entry.
   */
  linkMembers: 'crm:link_members',
} as const;

export type CrmFeatureKey = (typeof CRM_FEATURE)[keyof typeof CRM_FEATURE];

const op = (identifier: string) => ({ surface: 'graphql_operation', identifier });

/**
 * Contributed to the app's composed registry (`seed/registry.ts`).
 *
 * ⚠ THE BINDINGS ARE THE GUARD (this module cannot use `@RequireFeature`). A
 * missing binding is an unguarded operation, which `surface-coverage.test.ts`
 * turns into a red build.
 */
export const CRM_FEATURE_REGISTRY: readonly FeatureContribution[] = [
  {
    key: CRM_FEATURE.use,
    module: 'crm',
    level: 'workspace',
    label: 'Use the CRM',
    description:
      'Open the CRM, find and view the organization’s contacts and companies, and add new ones with their phones, e-mails and addresses.',
    tags: ['crm'],
    bindings: [
      op('Query.crmContacts'),
      op('Query.crmContact'),
      op('Query.crmCompanies'),
      op('Query.crmCompany'),
      op('Query.crmCompanyContacts'),
      op('Query.crmPossibleDuplicates'),
      /*
       * ⚠ Adding is `crm:use`, on purpose (#250): every member may add a
       * customer. It is capped by the plan and throttled per person, and it
       * never overwrites anything — linking an existing pair brings the old
       * link back rather than making a second.
       */
      op('Mutation.createCrmContact'),
      op('Mutation.createCrmCompany'),
      op('Mutation.linkCrmCompanyContact'),
      op('Mutation.addCrmDetail'),
      { surface: 'graphql_subscription', identifier: 'Subscription.crmEvents' },
    ],
  },
  {
    key: CRM_FEATURE.manage,
    module: 'crm',
    level: 'workspace',
    /*
     * ⚠ PRIVILEGED: an edit here changes what every app shows for this person
     * — every receipt, loan and booking reads the CRM's current name (#250).
     */
    isPrivileged: true,
    label: 'Manage the CRM',
    description:
      'Edit, archive and restore the organization’s contacts, companies and their details, and read every change made to them.',
    tags: ['crm'],
    bindings: [
      op('Query.crmChanges'),
      op('Mutation.updateCrmContact'),
      op('Mutation.updateCrmCompany'),
      op('Mutation.updateCrmCompanyContact'),
      op('Mutation.updateCrmDetail'),
      op('Mutation.setCrmContactArchived'),
      /* Merging duplicates (#256): moves every app's links, so it is for those trusted with the records. */
      op('Mutation.mergeCrmContacts'),
      op('Query.crmUnfinishedMerges'),
      op('Mutation.setCrmCompanyArchived'),
      op('Mutation.setCrmCompanyContactArchived'),
      op('Mutation.setCrmDetailArchived'),
    ],
  },
  {
    key: CRM_FEATURE.linkMembers,
    module: 'crm',
    /*
     * ⚠ ORGANIZATION LEVEL (#284, decided 2026-12-06). The link says "this
     * contact IS that account" for EVERY app and every workspace — payroll
     * shows a linked member their own payslips (#283). A workspace-level key
     * would let an admin of one branch link themselves to an employee of
     * another and read that person's pay. Held by the organization's owner
     * and admins only (`seed/app-roles.ts`); checked in the workspace the
     * CRM screen is open in, where an organization grant applies.
     */
    level: 'organization',
    isPrivileged: true,
    label: 'Link CRM contacts to accounts',
    description:
      'Say which organization member a CRM contact is, so the apps can show that member their own records — their payslips. The member is told.',
    tags: ['crm'],
    bindings: [
      op('Query.crmLinkableMembers'),
      op('Mutation.linkCrmContactMember'),
      op('Mutation.unlinkCrmContactMember'),
    ],
  },
];

export const CRM_LIMIT = {
  /** How many contacts an organization keeps, archived ones included. */
  contacts: 'crm:contacts',
  /** How many companies an organization keeps, archived ones included. */
  companies: 'crm:companies',
} as const;

/**
 * PLAN-SOURCED and COUNTED OVER THE ORGANIZATION: the records are the
 * organization's, so one workspace cannot be given more room than another.
 *
 * ⚠ ARCHIVED RECORDS COUNT. Nothing is deleted (#250), so archive-then-add
 * would otherwise be unlimited.
 */
export const CRM_LIMIT_REGISTRY: readonly LimitContribution[] = [
  {
    key: CRM_LIMIT.contacts,
    module: 'crm',
    label: 'CRM contacts',
    description: 'How many contacts the organization keeps in its CRM, archived ones included.',
    source: 'plan',
    countedOver: 'organization',
    required: false,
    defaultValue: 200,
  },
  {
    key: CRM_LIMIT.companies,
    module: 'crm',
    label: 'CRM companies',
    description: 'How many companies the organization keeps in its CRM, archived ones included.',
    source: 'plan',
    countedOver: 'organization',
    required: false,
    defaultValue: 50,
  },
];

/** A workspace role a host MAY create, exported as data and never seeded here. */
export interface CrmRolePreset {
  key: string;
  label: string;
  icon: string;
  level: 'workspace';
  features: readonly CrmFeatureKey[];
}

export const CRM_ROLE_PRESETS: readonly CrmRolePreset[] = [
  { key: 'crm-user', label: 'CRM user', icon: 'contact', level: 'workspace', features: [CRM_FEATURE.use] },
  {
    key: 'crm-manager',
    label: 'CRM manager',
    icon: 'contact',
    level: 'workspace',
    features: [CRM_FEATURE.use, CRM_FEATURE.manage],
  },
];
