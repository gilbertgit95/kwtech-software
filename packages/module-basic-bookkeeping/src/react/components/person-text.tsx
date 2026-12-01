'use client';

import type { ContactShown } from '@kwtech/module-kit';
import { cn } from '@kwtech/web-ui/react';
import { personLine } from '../view/person.js';

/**
 * An investor's or a borrower's name as the books show it (#253): today's
 * from the CRM, and under it "was Mark Santos at the time" when that differs,
 * or why today's is missing ("current name unavailable", "archived in the
 * CRM").
 */
export function PersonText({
  shown,
  className,
  withContact = false,
}: {
  shown: ContactShown;
  className?: string;
  withContact?: boolean;
}) {
  const aside = [shown.atTheTime, shown.note].filter((part): part is string => Boolean(part)).join(' · ');
  return (
    <span className={cn('flex min-w-0 flex-col', className)}>
      <span className="min-w-0 truncate">
        {personLine(shown)}
        {withContact && shown.contact ? <span className="text-muted-foreground"> · {shown.contact}</span> : null}
      </span>
      {aside ? <span className="truncate text-xs font-normal text-muted-foreground">{aside}</span> : null}
    </span>
  );
}
