import type { ServerModuleDescriptor } from '@kwtech/module-kit';
import { PAYROLL_FEATURE_REGISTRY, PAYROLL_LIMIT_REGISTRY } from '../feature-keys.js';
import { PayrollModule } from './payroll.module.js';
import type { PayrollModuleOptions } from './payroll.options.js';

/**
 * Payroll as DATA the host composes. ⚠ The keys must ALSO be composed in the
 * app's `seed/registry.ts`: an uncomposed registry means the bindings never
 * load, and every payroll operation is reachable by anybody signed in.
 */
export function payrollServerModule(options: PayrollModuleOptions = {}): ServerModuleDescriptor {
  return {
    key: 'payroll',
    nestModule: PayrollModule.forRoot(options),
    features: PAYROLL_FEATURE_REGISTRY,
    limits: PAYROLL_LIMIT_REGISTRY,
  };
}
