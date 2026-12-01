'use client';

import { cn } from '@kwtech/web-ui/react';
import type { ReactNode } from 'react';
import { type PosCustomerFacts, posCustomerShown } from '../view/customer.js';

/**
 * Who an order is for, as every order screen shows it (#252): today's name
 * from the CRM, "(Company A)", the phone or e-mail — and, on a line under it,
 * "was Mark Santos at the time" when that differs, or why today's values are
 * missing ("current name unavailable", "archived in the CRM").
 *
 * `empty` is what a walk-in with no name shows; `tagWalkIn` marks a typed
 * name "(walk-in)", as the till does, so nobody mistakes it for a CRM contact.
 */
export function CustomerText({
  order,
  empty,
  tagWalkIn = false,
  strong = false,
  className,
}: {
  order: PosCustomerFacts;
  empty: ReactNode;
  tagWalkIn?: boolean;
  strong?: boolean;
  className?: string;
}) {
  const shown = posCustomerShown(order);
  if (!shown.name && !shown.contact) return <span className={cn('text-muted-foreground', className)}>{empty}</span>;
  const aside = [shown.atTheTime, shown.note].filter((part): part is string => Boolean(part)).join(' · ');
  return (
    <span className={cn('flex min-w-0 flex-col', className)}>
      <span className="min-w-0 truncate">
        <span className={strong ? 'font-medium' : undefined}>{shown.name ?? 'Walk-in'}</span>
        {shown.company ? <span className="text-muted-foreground"> ({shown.company})</span> : null}
        {shown.contact ? <span className="text-muted-foreground"> · {shown.contact}</span> : null}
        {tagWalkIn && !shown.linked ? <span className="ml-1 text-xs text-muted-foreground">(walk-in)</span> : null}
      </span>
      {aside ? <span className="truncate text-xs text-muted-foreground">{aside}</span> : null}
    </span>
  );
}
