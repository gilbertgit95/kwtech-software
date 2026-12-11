'use client';

import { cn, Tooltip } from '@kwtech/web-ui/react';
import { BookOpen } from 'lucide-react';

/**
 * The manual, from the pages you reach before signing in (#307): beside the
 * theme control, its size and shape, so somebody who cannot sign in yet can
 * still read how to.
 *
 * ⚠ A new tab (`target="_blank"`, #302): the reader keeps the half-filled
 * sign-in form they came from. `noopener` so the manual's tab cannot reach
 * back into it.
 */
export function ManualLinkButton({ className }: { className?: string }) {
  return (
    <Tooltip text="User manual" side="bottom" align="end" describes={false}>
      {(trigger) => (
        <a
          {...trigger}
          href="/manual"
          target="_blank"
          rel="noopener"
          aria-label="User manual"
          className={cn(
            'grid size-9 place-items-center rounded-full text-muted-foreground transition-colors',
            'hover:bg-accent hover:text-foreground',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
            className,
          )}
        >
          <BookOpen aria-hidden className="size-[1.05rem]" />
        </a>
      )}
    </Tooltip>
  );
}
