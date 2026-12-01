import type { MobileModuleDescriptor } from '@kwtech/module-kit';
import { CRM_FEATURE } from '../feature-keys.js';
import { CrmMobileApp } from './crm-mobile-app.js';

/**
 * What the CRM offers the phone layout: one screen, its three lists as
 * sections. Gated by `crm:use`, the key that offers it on the Apps page.
 */
export function crmMobileModule(): MobileModuleDescriptor {
  return {
    key: 'crm',
    screens: [
      {
        key: 'crm',
        label: 'CRM',
        icon: 'contact',
        feature: CRM_FEATURE.use,
        // After Sell, Notes and Tasks (10–30): the first three are pinned to Home, and the CRM must not push Tasks off.
        order: 40,
        sections: [
          { key: 'links', label: 'Company contacts' },
          { key: 'contacts', label: 'Contacts' },
          { key: 'companies', label: 'Companies' },
        ],
        component: CrmMobileApp,
      },
    ],
  };
}
