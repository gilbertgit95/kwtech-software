import { platformBillingWebModule } from '../src/react/module.js';
import { ADMIN_BILLING_TABS } from '../src/react/view/admin-tabs.js';

describe('the platform’s billing as one place (#266)', () => {
  it('has ONE Billing entry in the navigation, opening the queue', () => {
    const inNav = (platformBillingWebModule.routes ?? []).filter(
      (route) => route.nav && route.path.startsWith('/admin/'),
    );
    expect(inNav.map((route) => [route.title, route.path])).toEqual([['Billing', '/admin/billing']]);
  });

  it('shows the other pages as tabs, the queue first, each at its own address', () => {
    expect(ADMIN_BILLING_TABS.map((tab) => [tab.label, tab.href])).toEqual([
      ['Queue', '/admin/billing'],
      ['Organizations', '/admin/billing/organizations'],
      ['Reports', '/admin/billing/reports'],
      ['Settings', '/admin/billing/settings'],
    ]);
  });

  it('keeps every tab’s page a route behind the queue’s key, so links and bookmarks still work', () => {
    const paths = (platformBillingWebModule.routes ?? []).map((route) => route.path);
    for (const tab of ADMIN_BILLING_TABS) expect(paths).toContain(tab.href);
  });
});
