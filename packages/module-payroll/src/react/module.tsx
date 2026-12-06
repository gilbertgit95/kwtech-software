import type { ModuleRouteProps, WebModuleDescriptor } from '@kwtech/module-kit';
import { PAYROLL_FEATURE, PAYROLL_FEATURE_REGISTRY, PAYROLL_LIMIT_REGISTRY } from '../feature-keys.js';
import { MyPayslipsPage } from './pages/my-payslips-page.js';
import { PayrollApp } from './payroll-app.js';
import { MY_PAYSLIPS_ROUTE } from './routes.js';

/**
 * The drawer's organization section — `module-permissions`'
 * `ORGANIZATION_NAV_GROUP`, restated because a module never imports another
 * (PLAN §9). A drifted name puts the entry in a group of its own, not nowhere.
 */
const ORGANIZATION_NAV_GROUP = 'Organization';

function MyPayslipsRoute({ params }: ModuleRouteProps) {
  return <MyPayslipsPage organizationId={params?.organizationId} />;
}

/**
 * Payroll's web descriptor — its app and its keys, as data the web app
 * composes. The sub-app has no route and no drawer entry: it is reached from
 * the workspace's Apps page. The ONE page of its own is "My payslips" (#289),
 * at organization level — a person's pay from every branch, which no single
 * workspace's Apps page could hold (PLAN §13, 2026-12-06).
 */
export function payrollWebModule(): WebModuleDescriptor {
  return {
    key: 'payroll',
    features: PAYROLL_FEATURE_REGISTRY,
    limits: PAYROLL_LIMIT_REGISTRY,
    routes: [
      {
        path: MY_PAYSLIPS_ROUTE,
        component: MyPayslipsRoute,
        title: 'My payslips',
        feature: PAYROLL_FEATURE.viewOwn,
        // After Members (30) and before Billing (50).
        nav: { group: ORGANIZATION_NAV_GROUP, order: 45, icon: 'banknote' },
      },
    ],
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
