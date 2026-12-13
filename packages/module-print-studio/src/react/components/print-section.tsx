'use client';

import { cn } from '@kwtech/web-ui/react';
import { PencilRuler, Plus, UsersRound } from 'lucide-react';
import { type ReactNode, useCallback, useState } from 'react';
import type { StudioLayoutSpec } from '../../domain/layout.js';
import { defaultLayoutSpec, studioPresetGroups } from '../../domain/presets.js';
import { groupByStudioTag } from '../../domain/tags.js';
import type { StudioAppState } from '../studio-state.js';
import { useStudioData } from '../use-studio-data.js';
import { cellGroups } from '../view/summary.js';
import { STUDIO_ONCE_LAYOUT_NAME } from '../view/work.js';
import { buttonClass } from './controls.js';
import { DocumentStudio } from './document-studio.js';
import { Alert } from './layout.js';
import { LayoutEditor, onceEditorTarget } from './layout-editor.js';
import type { ChosenLayout } from './layouts-section.js';
import { PhotoStudio } from './photo-studio.js';
import { PosterStudio } from './poster-studio.js';
import { SheetView } from './sheet-view.js';

type Mode = 'photos' | 'poster' | 'document';

/**
 * The Print screen: photos in a layout, one photo as a poster, or a document as whole pages.
 *
 * Three modes because they are three different jobs (PRINT-STUDIO-PLAN decision 5, #329):
 * a photo goes into a layout's cells, a poster spreads ONE photo across many sheets, a PDF
 * never goes into cells at all.
 *
 * ⚠ CHOOSING A LAYOUT HAPPENS HERE, as pictures — the person's own layouts,
 * the shared ones and the ready-made ones, each drawn to scale. The Layouts
 * tab is for MAKING and managing them; somebody who only wants to print should
 * never have to go there (the operator, 2026-10-05: "more user friendly").
 *
 * ⚠ A LAYOUT WANTED ONCE IS MADE HERE TOO, and never saved (the operator,
 * 2026-10-09): the editor opens in place of the gallery and hands its cells
 * straight to the print. Nothing is written, so it asks for no `studio:write`.
 */
export function PrintSection({
  state,
  layout,
  onLayout,
  onBrowseLayouts,
}: {
  state: StudioAppState;
  /** The layout chosen to print photos with, or null before one is. */
  layout: ChosenLayout | null;
  onLayout: (layout: ChosenLayout | null) => void;
  /** Open the Layouts section, to make a new one. */
  onBrowseLayouts: () => void;
}) {
  const [mode, setMode] = useState<Mode>('photos');
  /** The editor is open on a layout for one print, in place of the gallery. */
  const [makingOnce, setMakingOnce] = useState(false);
  /*
   * ⚠ THE SWITCH IS HANDED DOWN, not drawn above the screens: a row of its own
   * over a studio is height its sheet does not get. Each studio puts it at the
   * top of its settings column; only a screen with no sheet yet (the gallery,
   * "choose a PDF") has it along the top.
   */
  const modeSwitch = <ModeSwitch mode={mode} onMode={setMode} />;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
      {/*
        ⚠ HIDDEN, NOT UNMOUNTED, while photos are open, as the photos are below: it holds a PDF chosen, or a
        document being WRITTEN (2026-10-11), in memory and nowhere else, and a look at the photos must not lose it.
      */}
      <div className={mode === 'document' ? 'flex min-h-0 flex-1 flex-col' : 'hidden'}>
        <DocumentStudio state={state} modeSwitch={modeSwitch} />
      </div>

      {/* ⚠ HIDDEN, NOT UNMOUNTED, like the others: it holds the poster's photo, in memory and nowhere else (#329). */}
      <div className={mode === 'poster' ? 'flex min-h-0 flex-1 flex-col' : 'hidden'}>
        <PosterStudio state={state} modeSwitch={modeSwitch} />
      </div>

      {layout ? (
        // ⚠ HIDDEN, NOT UNMOUNTED, while a document is open: it holds the chosen photos, in memory and nowhere else.
        <div className={mode === 'photos' ? 'flex min-h-0 flex-1 flex-col' : 'hidden'}>
          {/* ⚠ Keyed by the layout: choosing another starts a fresh studio, which releases the photos of the last. */}
          <PhotoStudio
            key={`${layout.id ?? 'preset'}:${layout.name}`}
            state={state}
            layout={layout}
            onChangeLayout={() => onLayout(null)}
            modeSwitch={modeSwitch}
          />
        </div>
      ) : null}

      {mode === 'photos' && !layout && makingOnce ? (
        <LayoutEditor
          state={state}
          target={onceEditorTarget(defaultLayoutSpec(), STUDIO_ONCE_LAYOUT_NAME)}
          purpose={{
            kind: 'once',
            onUse: (spec) => {
              setMakingOnce(false);
              onLayout({ id: null, name: STUDIO_ONCE_LAYOUT_NAME, spec, foreign: false, once: true });
            },
          }}
          onCancel={() => setMakingOnce(false)}
        />
      ) : null}

      {mode === 'photos' && !layout && !makingOnce ? (
        <>
          {/* A set width here, where nothing else holds it: room around both labels, and it does not jump as the mode changes. */}
          <div className="w-full max-w-xs self-start">{modeSwitch}</div>
          <LayoutGallery
            state={state}
            onLayout={onLayout}
            onMakeOnce={() => setMakingOnce(true)}
            onBrowseLayouts={onBrowseLayouts}
          />
        </>
      ) : null}
    </div>
  );
}

/**
 * Photos, a poster or a document: three parts of one control.
 *
 * ⚠ A GRID OF EQUAL COLUMNS, NOT A FLEX ROW. Where the control is only as wide
 * as its words (above the layout gallery), flex gave each half exactly half of
 * the two labels together, and the longer one, "PDF document", ran out of its
 * half and over the edge. Equal grid columns share whatever width the
 * control is given, here and across the settings column, and neither label
 * can leave its own. With three (#329) there is no room for icons beside
 * "PDF document" in the narrowest settings column, so the words stand alone,
 * a size smaller.
 */
function ModeSwitch({ mode, onMode }: { mode: Mode; onMode: (mode: Mode) => void }) {
  return (
    <fieldset className="grid min-w-0 grid-cols-3 rounded-xl border border-border bg-background p-0.5 shadow-xs">
      <legend className="sr-only">What to print</legend>
      {(
        [
          { key: 'photos', label: 'Photos' },
          { key: 'poster', label: 'Poster' },
          { key: 'document', label: 'PDF document' },
        ] as const
      ).map((option) => (
        <button
          key={option.key}
          type="button"
          aria-pressed={mode === option.key}
          title={option.label}
          className={cn(
            'inline-flex h-9 min-w-0 items-center justify-center whitespace-nowrap rounded-[0.625rem] px-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            mode === option.key
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
          )}
          onClick={() => onMode(option.key)}
        >
          {/* Cut with an ellipsis rather than run over the edge, should a column ever be narrower than the words. */}
          <span className="min-w-0 truncate">{option.label}</span>
        </button>
      ))}
    </fieldset>
  );
}

/** Step one of printing photos: pick the sheet they go on, from pictures of the sheets. */
function LayoutGallery({
  state,
  onLayout,
  onMakeOnce,
  onBrowseLayouts,
}: {
  state: StudioAppState;
  onLayout: (layout: ChosenLayout) => void;
  /** Open the editor on a layout for this print only. */
  onMakeOnce: () => void;
  onBrowseLayouts: () => void;
}) {
  const load = useCallback(() => state.client.layouts(state.scope), [state.client, state.scope]);
  const layouts = useStudioData(load, 'Could not load your layouts.');
  const mine = (layouts.data ?? []).filter((one) => one.mine);
  const shared = (layouts.data ?? []).filter((one) => !one.mine);
  const presetGroups = studioPresetGroups();

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Choose a layout</h2>
          <p className="text-sm text-muted-foreground">
            Pick the sheet your photos will go on. You add the photos next.
          </p>
        </div>
        {/*
          ⚠ AT THE TOP, not after the last shelf: it is for the job no layout here fits, and somebody should not
          have to scroll past every layout to learn that. Everybody's, since it writes nothing.
        */}
        <button
          type="button"
          title="Draw the cells for this print only. Nothing is saved."
          className={buttonClass('secondary')}
          onClick={onMakeOnce}
        >
          <PencilRuler aria-hidden="true" className="size-4" />
          One-time layout
        </button>
      </div>
      <Alert message={layouts.error} />

      {groupByStudioTag(mine, (one) => one.tag).map((group) => (
        <Shelf key={group.key ?? ''} title={shelfTitle('Your layouts', group.label)}>
          {group.items.map((one) => (
            <LayoutTile
              key={one.id}
              name={one.name}
              spec={one.spec}
              note={one.visibility === 'workspace' ? 'Shared' : null}
              onPick={() => onLayout({ id: one.id, name: one.name, spec: one.spec, foreign: false })}
            />
          ))}
        </Shelf>
      ))}

      {groupByStudioTag(shared, (one) => one.tag).map((group) => (
        <Shelf key={group.key ?? ''} title={shelfTitle('Shared with the workspace', group.label)}>
          {group.items.map((one) => (
            <LayoutTile
              key={one.id}
              name={one.name}
              spec={one.spec}
              note={`By ${one.ownerName ?? 'a member'}`}
              onPick={() => onLayout({ id: one.id, name: one.name, spec: one.spec, foreign: true })}
            />
          ))}
        </Shelf>
      ))}

      {presetGroups.map((group, index) => (
        <Shelf key={group.key} title={shelfTitle('Ready-made', group.label)}>
          {group.presets.map((preset) => (
            <LayoutTile
              key={preset.key}
              name={preset.name}
              spec={preset.spec}
              note={null}
              onPick={() => onLayout({ id: null, name: preset.name, spec: preset.spec, foreign: false })}
            />
          ))}
          {/* Once, after the last ready-made one: the way out for somebody who found nothing that fits. */}
          {state.can.write && index === presetGroups.length - 1 ? (
            <button
              type="button"
              className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border p-3 text-center text-sm font-medium text-muted-foreground transition-colors hover:border-primary hover:bg-accent/40 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={onBrowseLayouts}
            >
              <span className="flex size-9 items-center justify-center rounded-full bg-muted">
                <Plus aria-hidden="true" className="size-4" />
              </span>
              Make your own
            </button>
          ) : null}
        </Shelf>
      ))}
    </div>
  );
}

/** One shelf per tag: "Your layouts: ID". The untagged keep the plain title. */
function shelfTitle(title: string, tag: string | null): string {
  return tag === null ? title : `${title}: ${tag}`;
}

function Shelf({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold text-muted-foreground">{title}</h3>
      <div className="grid grid-cols-2 gap-3 @lg:grid-cols-3 @3xl:grid-cols-4 @5xl:grid-cols-6">{children}</div>
    </section>
  );
}

/** One layout, as a picture of its sheet with its name under it. The whole tile is the button. */
function LayoutTile({
  name,
  spec,
  note,
  onPick,
}: {
  name: string;
  spec: StudioLayoutSpec;
  note: string | null;
  onPick: () => void;
}) {
  const groups = cellGroups(spec.cells, 'in');
  return (
    <button
      type="button"
      className="group flex flex-col gap-2 rounded-xl border border-border bg-card p-3 text-left shadow-xs transition-colors hover:border-primary hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      onClick={onPick}
    >
      <span className="flex h-36 w-full items-center justify-center rounded-lg bg-muted/40 p-2">
        <SheetView spec={spec} labels={false} label={`Preview of ${name}`} className="h-full w-auto shadow-sm" />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold">{name}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {groups.length === 0 ? 'No cells' : groups.map((group) => `${group.count} × ${group.label}`).join(', ')}
        </span>
        {note ? (
          <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-muted px-1.5 py-0.5 text-[0.625rem] text-muted-foreground">
            <UsersRound aria-hidden="true" className="size-3" />
            {note}
          </span>
        ) : null}
      </span>
    </button>
  );
}
