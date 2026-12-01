'use client';

import { cn } from '@kwtech/web-ui/react';
import type { ReactNode } from 'react';
import { useId } from 'react';
import { crmInitials } from '../../domain/names.js';

export type CrmButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

/** The app's buttons, one function over a union (no CVA). Tall enough for a thumb. */
export function buttonClass(variant: CrmButtonVariant, className?: string): string {
  return cn(
    'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50',
    variant === 'primary' && 'bg-primary text-primary-foreground hover:bg-primary/90',
    variant === 'secondary' && 'border border-border bg-card hover:bg-accent',
    variant === 'ghost' && 'text-muted-foreground hover:bg-accent hover:text-foreground',
    variant === 'danger' && 'text-destructive hover:bg-destructive/10',
    className,
  );
}

export const inputClass = cn(
  'w-full rounded-md border border-input bg-background px-3 py-2 text-sm',
  'placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
  'aria-[invalid=true]:border-destructive',
);

/** A labelled input: the error replaces the hint, and both are wired to the input. */
export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string | undefined;
  children: (props: { id: string; 'aria-invalid': boolean; 'aria-describedby': string | undefined }) => ReactNode;
}) {
  const id = useId();
  const noteId = `${id}-note`;
  const note = error ?? hint;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children({ id, 'aria-invalid': Boolean(error), 'aria-describedby': note ? noteId : undefined })}
      {note ? (
        <p
          id={noteId}
          role={error ? 'alert' : undefined}
          className={cn('text-xs', error ? 'text-destructive' : 'text-muted-foreground')}
        >
          {note}
        </p>
      ) : null}
    </div>
  );
}

/** Initials in a circle; a company is a rounded square, so the two are told apart at a glance. */
export function Avatar({
  name,
  company = false,
  size = 'md',
}: {
  name: string;
  company?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'grid shrink-0 place-items-center font-semibold',
        company ? 'rounded-lg bg-secondary text-secondary-foreground' : 'rounded-full bg-primary/15 text-primary',
        size === 'sm' && 'size-7 text-[11px]',
        size === 'md' && 'size-9 text-xs',
        size === 'lg' && 'size-14 text-lg',
      )}
    >
      {crmInitials(name)}
    </span>
  );
}

/** "Personal", "Company A", "Archived". */
export function Chip({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'primary' | 'muted' }) {
  return (
    <span
      className={cn(
        'inline-flex max-w-full items-center truncate rounded-full px-2 py-0.5 text-[11px] font-medium',
        tone === 'neutral' && 'bg-secondary text-secondary-foreground',
        tone === 'primary' && 'bg-primary/15 text-primary',
        tone === 'muted' && 'border border-border text-muted-foreground',
      )}
    >
      {children}
    </span>
  );
}

/** A titled section of a record's page. */
export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="min-w-0 rounded-xl border border-border bg-card p-3 @lg:p-4">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h3 className="min-w-0 flex-1 text-sm font-semibold">{title}</h3>
        {action ?? null}
      </div>
      {children}
    </section>
  );
}

/** A list's empty state, saying what to do next. */
export function EmptyState({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
      <p className="text-sm font-medium">{title}</p>
      <p className="max-w-xs text-sm text-muted-foreground">{text}</p>
      {action ?? null}
    </div>
  );
}

/** Rows standing in for a list while it loads. */
export function SkeletonRows({ count = 6 }: { count?: number }) {
  return (
    <ul aria-hidden className="flex flex-col gap-1 p-2">
      {Array.from({ length: count }, (_, index) => `skeleton-${index}`).map((key) => (
        <li key={key} className="flex items-center gap-3 rounded-lg px-2 py-2">
          <span className="size-9 animate-pulse rounded-full bg-muted" />
          <span className="flex flex-1 flex-col gap-1.5">
            <span className="h-3 w-1/2 animate-pulse rounded bg-muted" />
            <span className="h-2.5 w-1/3 animate-pulse rounded bg-muted" />
          </span>
        </li>
      ))}
    </ul>
  );
}
