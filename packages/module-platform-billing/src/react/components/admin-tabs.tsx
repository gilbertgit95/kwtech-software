'use client';

import { cn } from '@kwtech/web-ui/react';
import { ADMIN_BILLING_TABS, type AdminBillingTab } from '../view/admin-tabs.js';

/**
 * The tabs across the top of the platform's billing pages (#266): Queue ·
 * Organizations · Reports · Settings. Links, not buttons — each is its own
 * page with its own address — with the current one marked for the eye and
 * for a screen reader (`aria-current="page"`). On a phone the row scrolls
 * sideways rather than wrapping.
 *
 * Underlined, so they read as the place's sections and not as the queue's
 * own Waiting / Decided switch below them.
 */
export function AdminBillingTabs({ current }: { current: AdminBillingTab }) {
  return (
    <nav aria-label="Billing" className="-mx-1 overflow-x-auto border-b border-border print:hidden">
      <ul className="flex min-w-max gap-1 px-1">
        {ADMIN_BILLING_TABS.map((tab) => (
          <li key={tab.key}>
            <a
              href={tab.href}
              aria-current={tab.key === current ? 'page' : undefined}
              className={cn(
                '-mb-px inline-flex min-h-11 items-center border-b-2 px-3 text-sm transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                tab.key === current
                  ? 'border-primary font-medium text-foreground'
                  : 'border-transparent text-muted-foreground hover:border-border hover:text-foreground',
              )}
            >
              {tab.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
