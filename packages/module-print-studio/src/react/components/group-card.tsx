'use client';

import { cn } from '@kwtech/web-ui/react';
import {
  ChevronDown,
  Image as ImageIcon,
  LayoutGrid,
  type LucideIcon,
  Printer,
  SquareDashed,
  StickyNote,
} from 'lucide-react';
import { type ReactNode, useId, useState } from 'react';
import { STUDIO_GROUPS, type StudioGroupKey } from '../view/groups.js';

/*
 * One group of options (issue #245): an icon in the group's colour, its name,
 * what it applies to, and its controls. The five groups and their order are
 * in `view/groups.ts`.
 *
 * ⚠ THE HUES ARE LITERAL, ON PURPOSE. The theme has no colours for "which
 * group" — its tokens say what something IS (primary, destructive), and a
 * palette may make primary any hue. These five are a key to learn once, so
 * they are the same in every palette; each has a light and a dark shade, so
 * they read on either. Written out whole so Tailwind finds every class.
 */
const TONES: Readonly<Record<StudioGroupKey, { tile: string; text: string; icon: LucideIcon }>> = {
  paper: {
    icon: StickyNote,
    tile: 'bg-[oklch(0.94_0.035_255)] text-[oklch(0.5_0.17_258)] dark:bg-[oklch(0.33_0.07_258)] dark:text-[oklch(0.82_0.09_255)]',
    text: 'text-[oklch(0.5_0.17_258)] dark:text-[oklch(0.82_0.09_255)]',
  },
  layout: {
    icon: LayoutGrid,
    tile: 'bg-[oklch(0.94_0.04_185)] text-[oklch(0.48_0.09_185)] dark:bg-[oklch(0.33_0.05_185)] dark:text-[oklch(0.83_0.09_185)]',
    text: 'text-[oklch(0.48_0.09_185)] dark:text-[oklch(0.83_0.09_185)]',
  },
  cell: {
    icon: SquareDashed,
    tile: 'bg-[oklch(0.94_0.04_295)] text-[oklch(0.5_0.2_293)] dark:bg-[oklch(0.33_0.09_293)] dark:text-[oklch(0.82_0.1_293)]',
    text: 'text-[oklch(0.5_0.2_293)] dark:text-[oklch(0.82_0.1_293)]',
  },
  image: {
    icon: ImageIcon,
    tile: 'bg-[oklch(0.95_0.04_50)] text-[oklch(0.52_0.17_42)] dark:bg-[oklch(0.35_0.08_42)] dark:text-[oklch(0.83_0.1_55)]',
    text: 'text-[oklch(0.52_0.17_42)] dark:text-[oklch(0.83_0.1_55)]',
  },
  output: {
    icon: Printer,
    tile: 'bg-muted text-muted-foreground',
    text: 'text-muted-foreground',
  },
};

/** The group's colour for a line of text that belongs to it (a sub-heading inside it). */
export function groupTextClass(group: StudioGroupKey): string {
  return TONES[group].text;
}

export interface GroupCardProps {
  group: StudioGroupKey;
  /** In place of the group's own name, for a card in its colour that is about something else (a selected Text). */
  title?: string;
  /** Said more exactly than the group's own words ("The 2 selected cells"). */
  appliesTo?: string | undefined;
  /**
   * Given, the group folds: its header becomes the button, and folded it says
   * this line instead of what it applies to — so a folded group still says
   * what it holds (`A4 portrait · margins 5 mm`).
   */
  summary?: string;
  /** Folded at first. Only for a group with a `summary`. */
  folded?: boolean;
  /** One quiet action at the header's right end (Reset, Start over). */
  action?: ReactNode;
  /**
   * Shown but not usable, with the reason and the next step in place of what
   * it applies to (`Photos go in on the Print tab`). Its controls are left out.
   */
  unavailable?: string;
  className?: string;
  children?: ReactNode;
}

/**
 * A group as a card. A `section` named by its group, so a screen reader can
 * jump between them, and the e2e tests can find a control within its group.
 */
export function GroupCard({
  group,
  title,
  appliesTo,
  summary,
  folded = false,
  action,
  unavailable,
  className,
  children,
}: GroupCardProps) {
  const name = title ?? STUDIO_GROUPS[group].name;
  const tone = TONES[group];
  const Icon = tone.icon;
  const foldable = summary !== undefined && !unavailable;
  const [open, setOpen] = useState(!folded);
  const bodyId = useId();
  const headingId = useId();
  const showBody = !unavailable && children !== undefined && (!foldable || open);
  const line = unavailable ?? (foldable && !open ? summary : (appliesTo ?? STUDIO_GROUPS[group].appliesTo));

  const heading = (
    <span className="flex min-w-0 flex-1 items-center gap-2.5">
      <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-lg', tone.tile)}>
        <Icon aria-hidden="true" className="size-4" />
      </span>
      <span className="min-w-0">
        <span id={headingId} className="block text-sm font-semibold leading-tight">
          {name}
        </span>
        <span
          className={cn(
            'block text-xs leading-snug',
            unavailable || (foldable && !open) ? 'text-muted-foreground' : tone.text,
            // A summary, a reason or what comes out may be long: it wraps rather than hiding what it says.
            'line-clamp-2',
          )}
        >
          {line}
        </span>
      </span>
    </span>
  );

  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        'flex flex-col rounded-xl border bg-card',
        unavailable ? 'border-dashed border-border bg-card/60' : 'border-border shadow-xs',
        className,
      )}
    >
      <div className="flex items-center gap-1 px-3 py-2.5">
        {foldable ? (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={bodyId}
            className="-m-1 flex min-w-0 flex-1 items-center gap-2 rounded-lg p-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => setOpen(!open)}
          >
            {heading}
            <ChevronDown
              aria-hidden="true"
              className={cn('size-4 shrink-0 text-muted-foreground transition-transform', open ? 'rotate-180' : null)}
            />
          </button>
        ) : (
          heading
        )}
        {action && !unavailable ? <span className="shrink-0">{action}</span> : null}
      </div>
      {showBody ? (
        <div id={bodyId} className="flex flex-col gap-3 px-3 pb-3">
          {children}
        </div>
      ) : null}
    </section>
  );
}

/** A labelled part inside a group ("How photos fill the cells", "Every cell with this photo"). */
export function GroupPart({
  title,
  group,
  separated = false,
  children,
}: {
  title: string;
  /** Given, the title is in that group's colour: a part that is a group of its own scope. */
  group?: StudioGroupKey;
  /** A rule above it, for a part that applies to something wider than the rest of the card. */
  separated?: boolean;
  children: ReactNode;
}) {
  return (
    <fieldset
      className={cn('m-0 flex min-w-0 flex-col gap-2 border-0 p-0', separated ? 'border-t border-border pt-3' : null)}
    >
      <legend className={cn('mb-2 p-0 text-xs font-medium', group ? groupTextClass(group) : 'text-muted-foreground')}>
        {title}
      </legend>
      {children}
    </fieldset>
  );
}

/**
 * A setting inside a group that most prints leave alone, as one row — its
 * name and what it is now ("Cut lines and border · Thin grey line") — that
 * opens in place. A row rather than a card of its own, so the group reads as
 * one card.
 */
export function FoldRow({
  label,
  value,
  folded = true,
  children,
}: {
  label: string;
  /** What it is set to now, said while folded and open alike. */
  value: string;
  folded?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(!folded);
  const bodyId = useId();
  return (
    <div className="rounded-lg border border-border">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={bodyId}
        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onClick={() => setOpen(!open)}
      >
        <span className="shrink-0">{label}</span>
        <span className="min-w-0 flex-1 truncate text-right text-xs text-muted-foreground">{value}</span>
        <ChevronDown
          aria-hidden="true"
          className={cn('size-4 shrink-0 text-muted-foreground transition-transform', open ? 'rotate-180' : null)}
        />
      </button>
      {open ? (
        <div id={bodyId} className="flex flex-col gap-2.5 border-t border-border p-2.5">
          {children}
        </div>
      ) : null}
    </div>
  );
}
