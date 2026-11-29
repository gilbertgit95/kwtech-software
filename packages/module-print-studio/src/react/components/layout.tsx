'use client';

import { cn, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@kwtech/web-ui/react';
import { Check, ChevronDown, type LucideIcon } from 'lucide-react';
import { type CSSProperties, type ReactNode, useId } from 'react';
import { usePanelWidth } from '../use-panel-widths.js';
import { STUDIO_PANELS, type StudioPanelKey } from '../view/panel-width.js';
import { buttonClass } from './controls.js';
import { PanelEdgeHandle } from './panel-edge-handle.js';

/*
 * The app's shared frame — the booking app's, copied structurally: the
 * section bar, the one alert and an empty state.
 * Laid out by the PANEL's width (container queries), never the viewport's: a
 * grid cell on the Apps page is narrow on a wide screen.
 */

/** The warning-toned count beside a section or a tab: what still needs somebody. */
function CountBadge({ count }: { count: number | undefined }) {
  if (!count) return null;
  return (
    <span className="rounded-full bg-status-warning px-1.5 text-[0.625rem] text-status-warning-foreground tabular-nums">
      {count}
    </span>
  );
}

/**
 * The section bar on a narrow panel: one button naming the section you are in,
 * opening a menu of them all. Our own menu rather than a native `<select>`,
 * which cannot draw a section's icon or its count and looks like a form field
 * dropped into the navigation.
 */
function SectionMenu<K extends string>({
  sections,
  current,
  onChange,
}: {
  sections: readonly { key: K; label: string; icon: LucideIcon; badge?: number }[];
  current: K;
  onChange: (key: K) => void;
}) {
  const active = sections.find((entry) => entry.key === current);
  // Folded, the other sections' counts are out of sight: say that one of them needs somebody.
  const waitingElsewhere = sections.some((entry) => entry.key !== current && entry.badge);
  return (
    <div className="pb-2 @xl:hidden">
      <DropdownMenu>
        <DropdownMenuTrigger
          className={cn(
            'group inline-flex h-10 max-w-full items-center gap-2 rounded-lg border border-border bg-background pr-2.5 pl-3 text-sm font-medium shadow-xs transition-colors',
            'hover:bg-accent data-[state=open]:bg-accent',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          )}
        >
          {active ? <active.icon aria-hidden="true" className="size-4 shrink-0 text-primary" /> : null}
          <span className="sr-only">Section: </span>
          <span className="truncate">{active?.label ?? 'Choose a section'}</span>
          <CountBadge count={active?.badge} />
          {waitingElsewhere ? (
            <span className="size-2 shrink-0 rounded-full bg-status-warning-foreground">
              <span className="sr-only">Another section needs attention</span>
            </span>
          ) : null}
          <ChevronDown
            aria-hidden="true"
            className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180"
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="min-w-56 rounded-xl p-1.5">
          {sections.map((entry) => {
            const chosen = entry.key === current;
            return (
              <DropdownMenuItem
                key={entry.key}
                role="menuitemradio"
                aria-checked={chosen}
                // py-2.5: a narrow panel is usually a phone, so a row is a thumb's height.
                className={cn('gap-2.5 rounded-lg px-2.5 py-2.5', chosen ? 'bg-accent/60 font-semibold' : null)}
                onSelect={() => onChange(entry.key)}
              >
                <entry.icon aria-hidden="true" className={chosen ? 'text-primary' : 'text-muted-foreground'} />
                {entry.label}
                <span className="ml-auto flex items-center gap-2 pl-4">
                  <CountBadge count={entry.badge} />
                  <Check aria-hidden="true" className={cn('text-primary', chosen ? null : 'invisible')} />
                </span>
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

/**
 * The section bar: the app's MAIN tabs. Drawn as an underlined bar across the
 * whole panel, with an icon each, so it reads as the level above whatever a
 * section shows under it.
 *
 * A narrow panel folds the bar into a menu, on the same rule line.
 */
export function SectionBar<K extends string>({
  sections,
  current,
  onChange,
  label,
  children,
}: {
  sections: readonly { key: K; label: string; icon: LucideIcon; badge?: number }[];
  current: K;
  onChange: (key: K) => void;
  /** The nav's accessible name. */
  label: string;
  /** A quiet note at the bar's far end (the "not live" line). */
  children?: ReactNode;
}) {
  return (
    <nav aria-label={label} className="flex min-w-0 items-center gap-3 border-b border-border">
      <SectionMenu sections={sections} current={current} onChange={onChange} />
      <div className="hidden flex-wrap items-center gap-1 @xl:flex">
        {sections.map((entry) => {
          const active = entry.key === current;
          return (
            <button
              key={entry.key}
              type="button"
              aria-current={active ? 'page' : undefined}
              className={cn(
                // -mb-px: the tab's own underline sits ON the bar's rule, not above it.
                '-mb-px inline-flex h-10 items-center gap-2 rounded-t-md border-b-2 px-3 text-sm font-medium transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                active
                  ? 'border-primary text-foreground'
                  : 'border-transparent text-muted-foreground hover:border-border hover:bg-accent/50 hover:text-foreground',
              )}
              onClick={() => onChange(entry.key)}
            >
              <entry.icon aria-hidden="true" className={cn('size-4', active ? 'text-primary' : null)} />
              {entry.label}
              <CountBadge count={entry.badge} />
            </button>
          );
        })}
      </div>
      {children ? <span className="ml-auto pb-2 text-xs text-muted-foreground @xl:pb-0">{children}</span> : null}
    </nav>
  );
}

/**
 * The Print screen's working layout, for photos and for a document alike: the
 * settings beside the sheet, and the sheet as tall as the panel.
 *
 * ## ⚠ THE SHEET GETS THE WHOLE HEIGHT (the operator, 2026-10-07)
 *
 * The sheet used to share its column with a mode switch above it and a pager,
 * the output bar and the shortcut keys below it, which left it a few hundred
 * pixels on a laptop — the panel scrolled to show a whole page, and a photo on
 * it was too small to judge. So nothing but the sheet's own card is in its
 * column: the way out (`output`) is pinned under the settings, where it is
 * always in reach however far they scroll, and `footer` is one line under both.
 *
 * A narrow panel stacks them — settings, sheet, output, footer — and scrolls as
 * a page; the sheet keeps a height worth looking at there too.
 *
 * ⚠ ONE ELEMENT EACH, PLACED BY THE GRID, never one copy per arrangement: the
 * output bar holds what has been downloaded, and the sheet holds a canvas.
 */
export function StudioSplit({
  side,
  output,
  footer,
  children,
}: {
  /** The settings: what is printed and how. Scrolls by itself beside the sheet. */
  side: ReactNode;
  /** The way out — copies, Print, Download. */
  output: ReactNode;
  /** One quiet line under everything (the shortcut keys). */
  footer?: ReactNode;
  /** The sheet's card. */
  children: ReactNode;
}) {
  /*
   * The settings column is as wide as it was dragged (the operator, 2026-11-03), by the handle on its right
   * edge: a variable the side-by-side grid reads, so the stacked layout below @3xl is not given a width.
   */
  const [sideWidth, setSideWidth] = usePanelWidth('print_settings');
  const sideId = useId();
  return (
    <div
      style={{ '--studio-side-width': `${sideWidth}px` } as CSSProperties}
      className="grid shrink-0 grid-cols-1 gap-3 @3xl:min-h-0 @3xl:flex-1 @3xl:grid-cols-[var(--studio-side-width)_minmax(0,1fr)] @3xl:grid-rows-[minmax(0,1fr)_auto]"
    >
      {/* ⚠ The handle sits on this wrapper, not the scrolling column inside it, or it would scroll away. */}
      <div className="relative flex min-w-0 flex-col @3xl:col-start-1 @3xl:row-start-1 @3xl:min-h-0">
        <div
          id={sideId}
          className="flex min-w-0 flex-col gap-3 @3xl:min-h-0 @3xl:flex-1 @3xl:overflow-y-auto @3xl:pr-1"
        >
          {side}
        </div>
        <PanelEdgeHandle
          panelId={sideId}
          label="Resize the settings"
          width={sideWidth}
          rules={STUDIO_PANELS.print_settings}
          shownClass="@3xl:flex"
          onResize={setSideWidth}
        />
      </div>
      {/* min-h: a grid item is otherwise as tall as its content at least, and a canvas has no height of its own to give. */}
      <div className="flex min-h-112 min-w-0 flex-col @3xl:col-start-2 @3xl:row-span-2 @3xl:row-start-1 @3xl:min-h-64">
        {children}
      </div>
      {/* pr-1, as the settings above it (their scrollbar's room): the two are one column and end on one line. */}
      <div className="min-w-0 @3xl:col-start-1 @3xl:row-start-2 @3xl:pr-1">{output}</div>
      {footer ? <div className="min-w-0 @3xl:col-span-2 @3xl:row-start-3">{footer}</div> : null}
    </div>
  );
}

/**
 * The Layout and Print tabs' working layout (issue #245): the SHEET'S options
 * on the left, the sheet in the middle, WHAT YOU CLICKED on the right with the
 * way out under it. The same on both tabs, so a person learns it once.
 *
 *   wide (@5xl)    left | sheet | right, Output at the right's foot; each the full height
 *   middle (@3xl)  left, Output at its foot | sheet, the right panel FLOATING over the
 *                  sheet's top right corner, a card as wide as its grip makes it
 *   narrow         one column, scrolled as a page: sheet, right, Output, left
 *
 * ⚠ ONE ELEMENT EACH, PLACED BY THE GRID, never one copy per arrangement: the
 * output holds what has been downloaded, the sheet holds a canvas, and the
 * right panel's fields hold what is being typed. Narrow, `order` puts them in
 * the issue's order (what you work on first, the sheet's options last).
 */
export function StudioWorkspace({
  left,
  right,
  output,
  footer,
  leftPanel,
  rightPanel,
  children,
}: {
  /** The sheet's groups: Paper, Layout, and (Print) the photos. Scrolls by itself. */
  left: ReactNode;
  /** The selection's groups: Cell, then Image or Text. Scrolls by itself. */
  right: ReactNode;
  /** The Output group: always in view. */
  output: ReactNode;
  /** One quiet line under everything (the shortcut keys). */
  footer?: ReactNode;
  /** Which remembered widths the two side panels use. */
  leftPanel: StudioPanelKey;
  rightPanel: StudioPanelKey;
  /** The sheet's card, its toolbar on top (`SheetToolbar`). */
  children: ReactNode;
}) {
  const [leftWidth, setLeftWidth] = usePanelWidth(leftPanel);
  const [rightWidth, setRightWidth] = usePanelWidth(rightPanel);
  const leftId = useId();
  const rightId = useId();
  return (
    <div
      style={{ '--studio-left': `${leftWidth}px`, '--studio-right': `${rightWidth}px` } as CSSProperties}
      className={cn(
        'grid shrink-0 grid-cols-1 gap-3',
        '@3xl:min-h-0 @3xl:flex-1 @3xl:grid-cols-[var(--studio-left)_minmax(0,1fr)] @3xl:grid-rows-[minmax(0,1fr)_auto]',
        '@5xl:grid-cols-[var(--studio-left)_minmax(0,1fr)_var(--studio-right)]',
      )}
    >
      {/* ⚠ Each handle sits on its panel's wrapper, not the scrolling column inside it, or it would scroll away. */}
      <div className="relative order-4 flex min-w-0 flex-col @3xl:order-none @3xl:col-start-1 @3xl:row-start-1 @3xl:min-h-0 @5xl:row-span-2">
        <div
          id={leftId}
          className="flex min-w-0 flex-col gap-3 @3xl:min-h-0 @3xl:flex-1 @3xl:overflow-y-auto @3xl:pr-1"
        >
          {left}
        </div>
        <PanelEdgeHandle
          panelId={leftId}
          label="Resize the sheet’s options"
          width={leftWidth}
          rules={STUDIO_PANELS[leftPanel]}
          shownClass="@3xl:flex"
          onResize={setLeftWidth}
        />
      </div>
      {/* min-h: a grid item is otherwise as tall as its content at least, and a canvas has no height of its own to give. */}
      <div className="order-1 flex min-h-112 min-w-0 flex-col @3xl:order-none @3xl:col-start-2 @3xl:row-span-2 @3xl:row-start-1 @3xl:min-h-64">
        {children}
      </div>
      <div
        className={cn(
          'relative order-2 flex min-w-0 flex-col @3xl:order-none',
          /*
           * Floating, narrower than @5xl: over the sheet's top right corner, under its toolbar (mt-14), in front
           * of it (z-30, as the sheet's own controls), and never wider than the sheet less a margin.
           */
          '@3xl:z-30 @3xl:col-start-2 @3xl:row-start-1 @3xl:mx-2 @3xl:mt-14 @3xl:w-[var(--studio-right)] @3xl:max-w-[calc(100%-1rem)] @3xl:max-h-[calc(100%-4.5rem)] @3xl:min-h-0 @3xl:self-start @3xl:justify-self-end',
          '@3xl:rounded-xl @3xl:bg-background/95 @3xl:p-1.5 @3xl:shadow-lg @3xl:backdrop-blur-sm',
          // A column of its own from @5xl: the full height beside the sheet.
          '@5xl:col-start-3 @5xl:m-0 @5xl:w-auto @5xl:max-w-none @5xl:max-h-none @5xl:self-stretch @5xl:justify-self-stretch',
          '@5xl:rounded-none @5xl:bg-transparent @5xl:p-0 @5xl:shadow-none @5xl:backdrop-blur-none',
        )}
      >
        <div
          id={rightId}
          className="flex min-w-0 flex-col gap-3 @3xl:min-h-0 @3xl:flex-1 @3xl:overflow-y-auto @5xl:pl-1"
        >
          {right}
        </div>
        {/* Its left edge, column or card alike: the card is resized from the side that faces the sheet. */}
        <PanelEdgeHandle
          panelId={rightId}
          label="Resize the selection’s options"
          width={rightWidth}
          rules={STUDIO_PANELS[rightPanel]}
          shownClass="@3xl:flex"
          onResize={setRightWidth}
        />
      </div>
      {/* Output: under the left panel in the middle arrangement, under the right one when wide; always in view. */}
      <div className="order-3 min-w-0 @3xl:order-none @3xl:col-start-1 @3xl:row-start-2 @3xl:pr-1 @5xl:col-start-3 @5xl:pl-1 @5xl:pr-0">
        {output}
      </div>
      {footer ? (
        <div className="order-5 min-w-0 @3xl:order-none @3xl:col-span-2 @3xl:row-start-3 @5xl:col-span-3">{footer}</div>
      ) : null}
    </div>
  );
}

/**
 * An empty list, said properly: what is missing, why it matters, and the one
 * thing to do about it. A blank panel reads as broken; a bare sentence is
 * missed.
 */
export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
}: {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
  /** The button that fixes it, when the viewer may press it. */
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border px-6 py-10 text-center">
      <span className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Icon aria-hidden="true" className="size-5" />
      </span>
      <p className="text-sm font-semibold">{title}</p>
      {children ? <p className="max-w-sm text-sm text-muted-foreground">{children}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

/** The section's one alert, dismissible. Says what went wrong in the API's own words. */
export function Alert({
  message,
  onDismiss,
}: {
  message: string | null;
  /** May be forwarded as undefined: only an error of the viewer's own act can be dismissed. */
  onDismiss?: (() => void) | undefined;
}) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="flex items-center justify-between gap-2 rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive"
    >
      {message}
      {onDismiss ? (
        <button type="button" className={buttonClass('ghost', 'sm')} onClick={onDismiss}>
          Dismiss
        </button>
      ) : null}
    </div>
  );
}

/** A quiet line for an empty list or a list still loading. */
export function Empty({ children }: { children: ReactNode }) {
  return <p className="px-1 py-4 text-sm text-muted-foreground">{children}</p>;
}
