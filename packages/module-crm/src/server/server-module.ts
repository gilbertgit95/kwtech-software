import type { ServerModuleDescriptor } from '@kwtech/module-kit';
import { CRM_FEATURE_REGISTRY, CRM_LIMIT_REGISTRY } from '../feature-keys.js';
import { CrmModule } from './crm.module.js';
import type { CrmModuleOptions } from './crm.options.js';

/**
 * The CRM as DATA the host composes.
 *
 * ⚠ The keys and caps must ALSO be composed in the app's `seed/registry.ts`:
 * the bindings are the guard, and an uncomposed registry leaves every CRM
 * operation reachable by anybody signed in.
 */
export function crmServerModule(options: CrmModuleOptions = {}): ServerModuleDescriptor {
  return {
    key: 'crm',
    nestModule: CrmModule.forRoot(options),
    features: CRM_FEATURE_REGISTRY,
    limits: CRM_LIMIT_REGISTRY,
  };
}
