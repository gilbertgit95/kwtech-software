import type { WebModuleDescriptor } from '@kwtech/module-kit';
import { CRM_FEATURE, CRM_FEATURE_REGISTRY, CRM_LIMIT_REGISTRY } from '../feature-keys.js';
import { CrmApp } from './crm-app.js';

/**
 * The CRM web descriptor — its app and its keys, as data the web app composes.
 *
 * ⚠ NO ROUTES and NO DRAWER ENTRY: a sub-app is reached from the workspace's
 * Apps page, although the records it shows are the organization's (#250).
 */
export function crmWebModule(): WebModuleDescriptor {
  return {
    key: 'crm',
    features: CRM_FEATURE_REGISTRY,
    limits: CRM_LIMIT_REGISTRY,
    apps: [
      {
        // ⚠ Saved in people's layouts. Never rename it.
        key: 'crm',
        label: 'CRM',
        description: 'The organization’s contacts and companies, with their phones, e-mails and addresses.',
        icon: 'contact',
        feature: CRM_FEATURE.use,
        // Before the apps that pick people from it: the point of sale is 30.
        order: 25,
        component: CrmApp,
      },
    ],
  };
}
