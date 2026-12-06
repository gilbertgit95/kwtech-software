import type { WebModuleDescriptor } from '@kwtech/module-kit';
import { PAYROLL_FEATURE, PAYROLL_FEATURE_REGISTRY, PAYROLL_LIMIT_REGISTRY } from '../feature-keys.js';
import { PayrollApp } from './payroll-app.js';

/**
 * Payroll's web descriptor — its app and its keys, as data the web app
 * composes. ⚠ NO ROUTES and NO DRAWER ENTRY: a sub-app is reached from the
 * workspace's Apps page.
 */
export function payrollWebModule(): WebModuleDescriptor {
  return {
    key: 'payroll',
    features: PAYROLL_FEATURE_REGISTRY,
    limits: PAYROLL_LIMIT_REGISTRY,
    apps: [
      {
        // ⚠ Saved in people's layouts. Never rename it.
        key: 'payroll',
        label: 'Payroll',
        description: 'Pay your staff from the CRM: salary, daily or hourly, with payslips.',
        icon: 'banknote',
        feature: PAYROLL_FEATURE.view,
        // After the books (50).
        order: 55,
        component: PayrollApp,
      },
    ],
  };
}
