import {
  BILLING_ADMIN_ORGANIZATIONS_ROUTE,
  BILLING_ADMIN_REPORTS_ROUTE,
  BILLING_ADMIN_ROUTE,
  BILLING_ADMIN_SETTINGS_ROUTE,
} from '../routes.js';

/**
 * THE PLATFORM'S BILLING, AS ONE PLACE (#266): one Billing entry in the
 * Administration navigation, opening the queue, and these tabs across the
 * top of every billing page. Each tab is its own page and keeps its address,
 * so links and bookmarks from before still work.
 */
export type AdminBillingTab = 'queue' | 'organizations' | 'reports' | 'settings';

export const ADMIN_BILLING_TABS: ReadonlyArray<{ key: AdminBillingTab; label: string; href: string }> = [
  // First, and where the Billing entry opens: the billing navigation was designed around the queue.
  { key: 'queue', label: 'Queue', href: BILLING_ADMIN_ROUTE },
  { key: 'organizations', label: 'Organizations', href: BILLING_ADMIN_ORGANIZATIONS_ROUTE },
  { key: 'reports', label: 'Reports', href: BILLING_ADMIN_REPORTS_ROUTE },
  { key: 'settings', label: 'Settings', href: BILLING_ADMIN_SETTINGS_ROUTE },
];
