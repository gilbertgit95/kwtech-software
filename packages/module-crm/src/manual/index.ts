import { defineManualChapter } from '@kwtech/module-kit';
import { CRM_CONTACTS_SECTION } from './01-contacts.js';
import { CRM_COMPANIES_SECTION } from './02-companies.js';
import { CRM_COMPANY_CONTACTS_SECTION } from './03-company-contacts.js';

/**
 * The CRM's chapter of the user manual (#302, #311): `@kwtech/module-crm/manual`.
 *
 * ⚠ May import only `@kwtech/module-kit` and this module's pure files
 * (`../feature-keys.js`): the prose reaches the manual's pages and nothing
 * else, never the server bundle or a page that is not the manual.
 *
 * Sections follow the CRM's own lists. Every key in `CRM_FEATURE_REGISTRY`
 * is named by a tutorial, so nothing is `undocumented`.
 */
export const CRM_MANUAL = defineManualChapter({
  id: 'crm',
  title: 'CRM',
  part: 'sub-apps',
  summary:
    'Your organization’s contacts and companies, shared by every workspace: who works where, and their phones, e-mails and addresses.',
  sections: [CRM_CONTACTS_SECTION, CRM_COMPANIES_SECTION, CRM_COMPANY_CONTACTS_SECTION],
});
