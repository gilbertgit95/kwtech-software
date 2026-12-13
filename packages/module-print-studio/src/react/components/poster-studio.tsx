'use client';

import { cn } from '@kwtech/web-ui/react';
import { Columns3, ImagePlus, LayoutGrid, Maximize, Minimize, Trash2 } from 'lucide-react';
import {
  type DragEvent,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { NO_CALIBRATION, type StudioCalibration } from '../../domain/calibration.js';
import { type StudioPagePatch, sheetSize } from '../../domain/layout.js';
import {
  checkPosterSpec,
  defaultPosterSpec,
  posterFitZoom,
  posterFrame,
  posterImageSize,
  posterRefusalMessage,
  posterSize,
  posterTileSize,
  posterTiles,
  posterTilesToPrint,
  STUDIO_POSTER_OVERLAP_MAX,
  STUDIO_POSTER_SIDE_MAX,
  type StudioPosterSpec,
  type StudioPosterTile,
} from '../../domain/poster.js';
import { defaultLayoutSpec } from '../../domain/presets.js';
import {
  effectiveDpi,
  frameFlip,
  keepInCell,
  panFrame,
  type StudioFrame,
  type StudioTurn,
  tiltFrame,
  turnFrame,
  zoomFrameBy,
} from '../../domain/slot-fit.js';
import { isNeutralEffects } from '../../domain/style.js';
import { undoStates } from '../../domain/undo.js';
import { sheetPixels } from '../render/draw-sheet.js';
import { loadPhoto, releasePhoto, type StudioPhoto } from '../render/photos.js';
import { drawPosterSheet, drawPosterWhole, makePosterResult, posterWholeSpec } from '../render/poster.js';
import type { StudioResult } from '../render/result.js';
import type { StudioAppState } from '../studio-state.js';
import { useStudioData } from '../use-studio-data.js';
import { useStudioKeys } from '../use-studio-keys.js';
import { useStyleEngine } from '../use-style-engine.js';
import { useUndo } from '../use-undo.js';
import { groupSummary, STUDIO_GROUP_INK } from '../view/groups.js';
import { type PosterKeyContext, posterKeyAction, posterShortcutBar } from '../view/keys.js';
import type { StudioUnit } from '../view/lengths.js';
import {
  posterBlurryWarning,
  posterDimensions,
  posterDivision,
  posterImageLine,
  posterLengthUnit,
  posterName,
  posterPreviewDpi,
  posterStartPage,
  posterSummary,
} from '../view/poster.js';
import { paperName, plural } from '../view/summary.js';
import { tiltControl } from '../view/tilt-control.js';
import { photoEditStep } from '../view/undo-steps.js';
import { isPhotoFile, NO_PHOTO_EDIT, resultFileName, STUDIO_PHOTO_ACCEPT, type StudioPhotoEdit } from '../view/work.js';
import { buttonClass } from './controls.js';
import { GroupCard, GroupPart } from './group-card.js';
import { Alert, StudioWorkspace } from './layout.js';
import { CountField, LengthField, PaperFields } from './layout-editor.js';
import { OutputBar, type StudioOutputCommands } from './output-bar.js';
import { PhotoAdjustments } from './photo-tools.js';
import { ImageGroup } from './selection-panel.js';
import { RulerMenu, useRulerUnit } from './sheet-rulers.js';
import { fitWidth, SheetFrame } from './sheet-view.js';
import { ShortcutBar } from './shortcut-bar.js';
import { UndoButtons } from './undo-buttons.js';

/** How wide, in pixels, the whole poster is drawn on screen at the view's fit (`posterPreviewDpi` caps it). */
const PREVIEW_PIXELS = 1000;
/** How wide each sheet is drawn when the sheets are shown apart: small, as there may be fifty of them. */
const APART_PIXELS = 360;
/** How far the pointer must travel, in pixels, before a press on the poster is a drag of the photo and not a click. */
const DRAG_START = 4;
/** A selected sheet's outline: the Cell group's violet, as a selected cell's. Literal, on white paper. */
const SELECTED = STUDIO_GROUP_INK.cell;
/** The grid over the poster: the Layout group's teal, the group that divides it. */
const GRID = STUDIO_GROUP_INK.layout;

/**
 * Everything Undo takes back on the poster screen, in ONE snapshot (as the
 * Print screen's `StudioPrintSheet`): the poster's paper and division, which
 * photo, how it is framed, and its edits. The selection, the view and the
 * output choices are not changes to the poster.
 *
 * ⚠ THE PHOTO IS HELD BY ID; the decoded photo lives in the screen's pool and
 * is released once no step names it.
 */
interface PosterSheet {
  spec: StudioPosterSpec;
  photoId: string | null;
  frame: StudioFrame;
  edit: StudioPhotoEdit;
  /**
   * Whether the photo is sized to FIT the poster. While it is, a change that
   * moves the poster's shape (rows, columns, paper, overlap) or a quarter turn
   * fits it again, so "the whole photo on the poster" stays true. Any zoom
   * the person makes lets go of it.
   */
  fitted: boolean;
}

function newPosterSheet(): PosterSheet {
  return {
    spec: defaultPosterSpec(posterStartPage(defaultLayoutSpec())),
    photoId: null,
    frame: posterFrame(),
    edit: NO_PHOTO_EDIT,
    fitted: true,
  };
}

/**
 * The poster screen (issue #329): ONE photo across many sheets of the same
 * paper, cut and glued into something larger than any sheet.
 *
 * ## The preview is the finished poster
 *
 * The photo is moved, sized, turned and straightened on the WHOLE poster,
 * drawn as one picture with the grid of sheets over it, so the person sees
 * the result as it will hang. Every change is to the whole; the sheets are
 * windows onto it (`posterTiles`) and always join up. "Show sheets apart"
 * draws each sheet as it comes out of the printer instead, margins and all.
 *
 * ## ⚠ NOTHING HERE LEAVES THE BROWSER
 *
 * As on the Print screen: the photo is decoded in this tab, the sheets drawn
 * here, the PDF built here. Only the file's NAME reaches the print history.
 */
export function PosterStudio({ state, modeSwitch }: { state: StudioAppState; modeSwitch: ReactNode }) {
  const work = useUndo(newPosterSheet);
  const { change } = work;
  const sheetState = work.present;
  const { spec, frame, edit, fitted } = sheetState;

  const pool = useRef(new Map<string, StudioPhoto>());
  const photo = sheetState.photoId ? (pool.current.get(sheetState.photoId) ?? null) : null;

  const [unit, setUnit] = useState<StudioUnit>('mm');
  const [selected, setSelected] = useState<ReadonlySet<number>>(new Set());
  const [onlySelected, setOnlySelected] = useState(false);
  const [apart, setApart] = useState(false);
  const [calibrationId, setCalibrationId] = useState('');
  const [copies, setCopies] = useState(1);
  const [result, setResult] = useState<StudioResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [viewZoom, setViewZoom] = useState(1);
  const [rulerUnit, setRulerUnit] = useRulerUnit();
  const lengthUnit = posterLengthUnit(rulerUnit);

  const loadCalibrations = useCallback(() => state.client.calibrations(state.scope), [state.client, state.scope]);
  const calibrations = useStudioData(loadCalibrations, 'Could not load the calibration profiles.');
  const calibration = calibrations.data?.find((profile) => profile.id === calibrationId) ?? NO_CALIBRATION;

  const refusal = checkPosterSpec(spec);
  const poster = useMemo(() => posterSize(spec), [spec]);
  const tiles = useMemo(() => (refusal ? [] : posterTiles(spec)), [spec, refusal]);
  const toPrint = posterTilesToPrint(tiles, selected, onlySelected);

  // ⚠ A photo goes only when no step of the history names it, as on the Print screen.
  useEffect(() => {
    const named = new Set(undoStates(work.history).flatMap((step) => (step.photoId ? [step.photoId] : [])));
    for (const [id, held] of pool.current) {
      if (named.has(id)) continue;
      releasePhoto(held);
      pool.current.delete(id);
    }
  }, [work.history]);

  // ⚠ Every photo is released when the screen goes, whatever made it go.
  useEffect(() => {
    const held = pool.current;
    return () => {
      for (const one of held.values()) releasePhoto(one);
      held.clear();
    };
  }, []);

  // A division with fewer sheets leaves no selection on sheets that are gone.
  useEffect(() => {
    setSelected((current) => {
      const kept = [...current].filter((index) => index < tiles.length);
      return kept.length === current.size ? current : new Set(kept);
    });
  }, [tiles.length]);

  // ⚠ A RESULT IS OF THE ARRANGEMENT IT WAS MADE FROM: any change drops it rather than offer a stale file.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the dependencies ARE the arrangement; the effect only reacts to them
  useEffect(() => {
    setResult(null);
  }, [spec, frame, edit, photo, copies, calibration, onlySelected, selected]);

  /** The zoom that fits the whole photo on a poster of this spec, turned as this frame is. */
  const fitZoomFor = useCallback(
    (next: StudioPosterSpec, nextFrame: StudioFrame, nextEdit: StudioPhotoEdit) =>
      photo ? posterFitZoom(photo, posterSize(next), nextFrame, nextEdit.crop) : 1,
    [photo],
  );

  /**
   * A change to the poster's paper or division. ⚠ A FITTED PHOTO IS FITTED AGAIN to the new shape, so "the
   * whole photo" stays true; a photo the person sized keeps its size relative to the poster.
   */
  function changeSpec(label: string, patch: Partial<StudioPosterSpec>, gesture?: string) {
    change(
      label,
      (current) => {
        const next = { ...current.spec, ...patch };
        if (!current.fitted || checkPosterSpec(next)) return { ...current, spec: next };
        return {
          ...current,
          spec: next,
          frame: { ...current.frame, zoom: fitZoomFor(next, current.frame, current.edit) },
        };
      },
      gesture,
    );
  }

  function changePage(patch: StudioPagePatch) {
    changeSpec('paper', { page: { ...spec.page, ...patch } });
  }

  // ── the photo ─────────────────────────────────────────────────────────────

  async function choosePhoto(file: File) {
    setLoading(true);
    setError(null);
    try {
      const loaded = await loadPhoto(file);
      // The photo it replaces stays in the pool while an Undo could bring it back.
      pool.current.set(loaded.id, loaded);
      const start = posterFrame();
      change(sheetState.photoId ? 'replace photo' : 'add photo', (current) => ({
        ...current,
        photoId: loaded.id,
        // A new photo starts whole on the poster, centred and upright, with no edits of the last.
        frame: { ...start, zoom: posterFitZoom(loaded, posterSize(current.spec), start) },
        edit: NO_PHOTO_EDIT,
        fitted: true,
      }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : `“${file.name}” could not be read.`);
    } finally {
      setLoading(false);
    }
  }

  /** Off the poster. ⚠ NOT RELEASED HERE: an Undo can bring it back (the pool's effect). */
  function removePhoto() {
    change('remove photo', (current) => ({ ...current, photoId: null, frame: posterFrame(), edit: NO_PHOTO_EDIT }));
  }

  // ── framing: always against the whole poster ──────────────────────────────

  /** The photo's mirroring as drawn: its own flips (the Image group's Flip). A poster has one cell, with no mirror. */
  const flip = frameFlip({ horizontal: edit.flipH, vertical: edit.flipV }, frame);

  function reframe(label: string, update: (from: StudioFrame) => StudioFrame, gesture?: string, keepFit = false) {
    if (!photo) return;
    change(
      label,
      (current) => {
        const next = keepInCell(photo, poster, posterFrame(update(current.frame)), current.edit.crop);
        return { ...current, frame: next, fitted: keepFit && current.fitted };
      },
      gesture,
    );
  }

  /** A quarter turn the way it LOOKS; a fitted photo is fitted again in its turned shape. */
  function turn(toward: StudioTurn) {
    if (!photo) return;
    change('turn', (current) => {
      const turned = turnFrame(current.frame, toward, flip);
      const zoom = current.fitted ? posterFitZoom(photo, poster, turned, current.edit.crop) : turned.zoom;
      return { ...current, frame: keepInCell(photo, poster, posterFrame({ ...turned, zoom }), current.edit.crop) };
    });
  }

  /** The whole photo on the poster, centred: all of it shows, with white paper where the shapes differ. */
  function fit() {
    if (!photo) return;
    change('fit', (current) => ({
      ...current,
      frame: posterFrame({
        ...current.frame,
        offsetX: 0,
        offsetY: 0,
        zoom: posterFitZoom(photo, poster, current.frame, current.edit.crop),
      }),
      fitted: true,
    }));
  }

  /** The poster covered edge to edge, centred: no white paper, the photo's overflow cut. */
  function fill() {
    reframe('fill', (from) => ({ ...from, offsetX: 0, offsetY: 0, zoom: 1 }));
  }

  /** Back to the start: whole, centred, upright, straight. The photo's own edits stay (they have their own Reset). */
  function resetFraming() {
    if (!photo) return;
    change('reset', (current) => ({
      ...current,
      frame: posterFrame({ zoom: posterFitZoom(photo, poster, posterFrame(), current.edit.crop) }),
      fitted: true,
    }));
  }

  function editPhoto(next: StudioPhotoEdit) {
    if (!photo) return;
    const step = photoEditStep(edit, next);
    change(
      step.label,
      (current) => {
        // A trim changes the photo's shape: a fitted photo is fitted again to what is left.
        const zoom = current.fitted ? posterFitZoom(photo, poster, current.frame, next.crop) : current.frame.zoom;
        return { ...current, edit: next, frame: { ...current.frame, zoom } };
      },
      step.gesture === null ? undefined : `${step.gesture}:poster`,
    );
  }

  // ── dragging the photo across the poster ──────────────────────────────────

  const overlay = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    x: number;
    y: number;
    unitsPerPixel: number;
    from: StudioFrame;
    moved: boolean;
    gesture: string;
  } | null>(null);
  const drags = useRef(0);
  /** Set when a press became a drag, so the click after it does not also select a sheet. */
  const dragged = useRef(false);

  function beginDrag(event: ReactPointerEvent<HTMLElement>) {
    dragged.current = false;
    if (event.button !== 0) return;
    const box = overlay.current?.getBoundingClientRect();
    if (!box || !(box.width > 0)) return;
    drags.current += 1;
    drag.current = {
      x: event.clientX,
      y: event.clientY,
      unitsPerPixel: poster.width / box.width,
      from: frame,
      moved: false,
      gesture: `drag:${drags.current}`,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function duringDrag(event: ReactPointerEvent<HTMLElement>) {
    const current = drag.current;
    if (!current || !photo) return;
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    if (!current.moved && Math.hypot(dx, dy) < DRAG_START) return;
    current.moved = true;
    dragged.current = true;
    // Free, a move is a share of the poster, on the poster's own axes: the photo stays under the hand.
    const move = { dx: (dx * current.unitsPerPixel) / poster.width, dy: (dy * current.unitsPerPixel) / poster.height };
    const moved = panFrame(photo, poster, current.from, move, edit.crop, flip);
    change('move photo', (sheetNow) => ({ ...sheetNow, frame: keepInCell(photo, poster, moved, sheetNow.edit.crop) }), {
      key: current.gesture,
      untimed: true,
    });
  }

  function endDrag() {
    drag.current = null;
  }

  /** A press on a sheet that did not become a drag: select it alone, or add it with Ctrl, ⌘ or Shift. */
  function pressTile(index: number, adding: boolean) {
    if (dragged.current) return;
    setSelected((current) => {
      if (!adding) return current.size === 1 && current.has(index) ? new Set() : new Set([index]);
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  // ── the picture on screen ─────────────────────────────────────────────────

  const styled = !isNeutralEffects(edit.effects);
  const styles = useStyleEngine(styled, setError);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current;
    if (!element || apart || refusal) return;
    // One frame later, so a photo dragged fast redraws once per frame, not once per event.
    const handle = requestAnimationFrame(() => {
      const dpi = posterPreviewDpi(poster, PREVIEW_PIXELS * viewZoom);
      const size = sheetPixels(posterWholeSpec(spec), dpi);
      element.width = size.width;
      element.height = size.height;
      const context = element.getContext('2d');
      if (!context) return;
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, size.width, size.height);
      if (!photo) return;
      drawPosterWhole(context, { spec, photo, frame, edit, dpi, usePreview: true, styles });
    });
    return () => cancelAnimationFrame(handle);
  }, [spec, poster, photo, frame, edit, viewZoom, styles, apart, refusal]);

  // ── the result ────────────────────────────────────────────────────────────

  async function make(): Promise<StudioResult> {
    if (!photo) throw new Error('Choose a photo first.');
    const made = await makePosterResult({ spec, tiles: toPrint, photo, frame, edit, calibration, copies });
    setResult(made);
    return made;
  }

  /** Start over: the photo goes, and with it the undo history, which would otherwise keep it decoded. */
  function clearEverything() {
    work.reset({ ...sheetState, photoId: null, frame: posterFrame(), edit: NO_PHOTO_EDIT, fitted: true });
    setSelected(new Set());
    setOnlySelected(false);
    setResult(null);
    setError(null);
  }

  // ── shortcut keys ─────────────────────────────────────────────────────────

  const root = useRef<HTMLDivElement>(null);
  const output = useRef<StudioOutputCommands | null>(null);
  const keyContext: PosterKeyContext = {
    photo: photo !== null && refusal === null,
    selected: selected.size,
    sheets: tiles.length,
    canUndo: work.undoLabel !== null,
    canRedo: work.redoLabel !== null,
  };

  function performKey(key: string): boolean {
    const action = posterKeyAction(key, keyContext, state.keymap);
    if (!action) return false;
    switch (action.kind) {
      case 'zoom':
        reframe('zoom', (from) => zoomFrameBy(from, action.by), 'zoom');
        break;
      case 'turn':
        turn(action.toward);
        break;
      case 'reset':
        resetFraming();
        break;
      case 'move':
        // As shares of the poster; a run of nudges is one step.
        if (photo)
          reframe('move photo', (from) => panFrame(photo, poster, from, action, edit.crop, flip), 'nudge', true);
        break;
      case 'select':
        setSelected(action.what === 'all' ? new Set(tiles.map((tile) => tile.index)) : new Set());
        break;
      case 'output':
        output.current?.[action.how]();
        break;
      case 'undo':
        work.undo();
        break;
      case 'redo':
        work.redo();
        break;
    }
    return true;
  }

  useStudioKeys(root, performKey);

  // ── what the right panel says ─────────────────────────────────────────────

  const dpi = photo ? effectiveDpi(photo, poster, frame, edit.crop) : 0;
  const imageSize = photo ? posterImageSize(photo, poster, frame, edit.crop) : null;
  const tilt = tiltControl(photo ? [{ frame, flip }] : []);
  const fileInput = useRef<HTMLInputElement>(null);
  const tile = posterTileSize(spec);

  function dropPhoto(event: DragEvent) {
    const file = [...event.dataTransfer.files].find(isPhotoFile);
    if (!file) return;
    event.preventDefault();
    void choosePhoto(file);
  }

  return (
    <div ref={root} className="flex min-h-0 flex-1 flex-col gap-3">
      <Alert message={error} onDismiss={() => setError(null)} />

      <StudioWorkspace
        leftPanel="print_settings"
        rightPanel="print_selection"
        left={
          <>
            {modeSwitch}
            {/* ── 1 Paper: every sheet is the same ── */}
            {/* Folded, as on the Photos side: the paper is set once, and the division and the photo are what change. */}
            <GroupCard
              group="paper"
              folded
              appliesTo="Every sheet of the poster"
              summary={groupSummary([paperName(spec.page, 'mm'), `piece ${posterDimensions(tile, lengthUnit)}`])}
            >
              <PaperFields spec={spec.page} unit={unit} onUnit={setUnit} onChange={changePage} />
            </GroupCard>

            {/* ── 2 Division: the Layout group's place, for a poster ── */}
            <GroupCard group="layout" title="Division" appliesTo="How the photo is cut into sheets">
              <div className="grid grid-cols-2 gap-2">
                <CountField
                  label="Rows"
                  value={spec.rows}
                  max={STUDIO_POSTER_SIDE_MAX}
                  onChange={(rows) => changeSpec('rows', { rows }, 'rows')}
                />
                <CountField
                  label="Columns"
                  value={spec.columns}
                  max={STUDIO_POSTER_SIDE_MAX}
                  onChange={(columns) => changeSpec('columns', { columns }, 'columns')}
                />
              </div>
              <LengthField
                label="Overlap"
                unit={unit}
                value={spec.overlap}
                max={STUDIO_POSTER_OVERLAP_MAX}
                onCommit={(overlap) => changeSpec('overlap', { overlap })}
              />
              <p className="text-xs text-muted-foreground">
                Each sheet repeats this much of the next one. Cut the next sheet inside that strip and glue it on top: a
                little off will not show. 0 butts the sheets together.
              </p>
              <label className="flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  className="mt-0.5 size-4 accent-primary"
                  checked={spec.marks}
                  onChange={(event) => changeSpec('marks', { marks: event.target.checked })}
                />
                <span>
                  Sheet labels and glue lines
                  <span className="block text-xs text-muted-foreground">
                    Each sheet’s name (A1, A2 …) and a dashed line where the glue goes, printed on the strips the next
                    sheets cover. The last sheet’s name goes small in its corner.
                  </span>
                </span>
              </label>
              {refusal ? (
                <p role="alert" className="text-xs text-destructive">
                  {posterRefusalMessage(refusal)}
                </p>
              ) : (
                <p className="rounded-lg bg-muted/60 px-2.5 py-2 text-xs">
                  <span className="font-medium">Finished poster: </span>
                  {posterSummary(spec, lengthUnit)}
                </p>
              )}
            </GroupCard>

            {/* ── the photo: the content, not an option, so below the groups ── */}
            <section
              aria-label="The photo"
              className="flex flex-col gap-2 rounded-xl border border-dashed border-border p-3"
              onDragOver={(event) => {
                if (event.dataTransfer.types.includes('Files')) event.preventDefault();
              }}
              onDrop={dropPhoto}
            >
              <input
                ref={fileInput}
                type="file"
                accept={STUDIO_PHOTO_ACCEPT}
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (file) void choosePhoto(file);
                }}
              />
              {photo ? (
                <div className="flex items-center gap-2">
                  <img src={photo.url} alt="" className="size-12 shrink-0 rounded-md object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{photo.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {photo.width} × {photo.height} pixels
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove ${photo.name}`}
                    title="Remove the photo"
                    className={cn(buttonClass('ghost', 'sm'), 'px-2 text-destructive hover:bg-destructive/10')}
                    onClick={removePhoto}
                  >
                    <Trash2 aria-hidden="true" className="size-3.5" />
                  </button>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Choose the photo to print as a poster, or drop it here.</p>
              )}
              <button
                type="button"
                className={cn(buttonClass(photo ? 'secondary' : 'primary', 'sm'), 'self-start')}
                disabled={loading}
                onClick={() => fileInput.current?.click()}
              >
                <ImagePlus aria-hidden="true" className="size-3.5" />
                {loading ? 'Reading…' : photo ? 'Replace photo' : 'Choose a photo'}
              </button>
            </section>
          </>
        }
        right={
          <>
            {/* ── 3 Sheets: which ones, in the Cell group's place ── */}
            <GroupCard
              group="cell"
              title="Sheets"
              appliesTo={selected.size > 0 ? `${plural(selected.size, 'sheet')} selected` : posterDivision(spec)}
            >
              <p className="text-xs text-muted-foreground">
                Press a sheet on the poster to select it, Ctrl or Shift to add more. Print only the selected ones to
                redo a sheet that came out wrong.
              </p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  className={buttonClass('secondary', 'sm')}
                  disabled={tiles.length === 0}
                  onClick={() => setSelected(new Set(tiles.map((one) => one.index)))}
                >
                  Select all
                </button>
                <button
                  type="button"
                  className={buttonClass('ghost', 'sm')}
                  disabled={selected.size === 0}
                  onClick={() => setSelected(new Set())}
                >
                  Deselect
                </button>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="size-4 accent-primary"
                  checked={onlySelected}
                  disabled={selected.size === 0}
                  onChange={(event) => setOnlySelected(event.target.checked)}
                />
                Print only the selected sheets
              </label>
            </GroupCard>

            {/* ── 4 Image: the photo on the whole poster ── */}
            {photo ? (
              <ImageGroup
                appliesTo="The photo on the whole poster"
                frame={frame}
                warning={posterBlurryWarning(dpi)}
                tilt={tilt}
                // The slider and a held − / + send a zoom per movement: one step while they move.
                onZoom={(zoom) => reframe('zoom', (from) => ({ ...from, zoom }), 'zoom')}
                onTurn={turn}
                onTilt={(degrees, live) =>
                  reframe('straighten', (from) => tiltFrame(from, degrees, flip), live ? 'tilt' : undefined, true)
                }
                onResetTilt={() => reframe('reset angle', (from) => tiltFrame(from, 0, flip), undefined, true)}
                onReset={resetFraming}
                photo={
                  <>
                    <GroupPart title="On the finished poster">
                      {imageSize ? (
                        <p className="text-sm tabular-nums">{posterImageLine(imageSize, dpi, lengthUnit)}</p>
                      ) : null}
                      <p className="text-xs text-muted-foreground">
                        The poster is {posterDimensions(poster, lengthUnit)}. Drag the photo to move it.
                      </p>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          aria-pressed={fitted}
                          title="All of the photo shows, with white paper where its shape and the poster’s differ"
                          className={buttonClass(fitted ? 'primary' : 'secondary', 'sm')}
                          onClick={fit}
                        >
                          <Minimize aria-hidden="true" className="size-3.5" />
                          Fit
                        </button>
                        <button
                          type="button"
                          title="The poster is covered edge to edge; what hangs over is cut"
                          className={buttonClass('secondary', 'sm')}
                          onClick={fill}
                        >
                          <Maximize aria-hidden="true" className="size-3.5" />
                          Fill
                        </button>
                      </div>
                    </GroupPart>
                    <PhotoAdjustments name={photo.name} edit={edit} preview={photo.preview} onChange={editPhoto} />
                  </>
                }
              />
            ) : (
              <GroupCard group="image" unavailable="Choose a photo on the left to place it on the poster." />
            )}
          </>
        }
        output={
          <OutputBar
            state={state}
            summary={
              photo && !refusal
                ? onlySelected && selected.size > 0
                  ? `${toPrint.length} of ${plural(tiles.length, 'sheet')} · ${posterName(spec)}`
                  : `${plural(tiles.length, 'sheet')} · ${posterName(spec)}`
                : 'Nothing to print yet.'
            }
            copies={copies}
            onCopies={setCopies}
            calibrations={calibrations.data ?? []}
            calibrationId={calibrationId}
            onCalibration={setCalibrationId}
            canMake={photo !== null && refusal === null && toPrint.length > 0}
            result={result}
            make={make}
            fileName={resultFileName(posterName(spec))}
            entry={(made) => ({
              kind: 'poster',
              layoutId: null,
              layoutName: posterName(spec),
              paperLabel: paperName(spec.page, 'mm'),
              paperWidth: sheetSize(spec.page).width,
              paperHeight: sheetSize(spec.page).height,
              pages: made.pages,
              copies: made.copies,
              fileNames: photo ? [photo.name] : [],
            })}
            hasWork={photo !== null}
            onStartOver={clearEverything}
            onError={setError}
            commands={output}
          />
        }
        footer={
          <ShortcutBar entries={posterShortcutBar(keyContext, state.keymap)} onPress={(key) => void performKey(key)} />
        }
      >
        <div className="flex min-h-0 flex-1 overflow-hidden rounded-xl border border-border bg-card shadow-xs">
          <div className="flex min-h-0 min-w-0 flex-1 bg-muted/30">
            <SheetFrame
              toolbarOnTop
              zoom={viewZoom}
              onZoom={setViewZoom}
              tools={
                <>
                  <ApartToggle apart={apart} onApart={setApart} />
                  {apart ? null : <RulerMenu unit={rulerUnit} onUnit={setRulerUnit} />}
                </>
              }
              // The rulers read the finished poster from its edge; apart, there is no one paper to measure.
              rulers={{ unit: apart ? null : rulerUnit, sheet: poster }}
              dock={
                <UndoButtons
                  undoLabel={work.undoLabel}
                  redoLabel={work.redoLabel}
                  undoKey={state.keymap.undo}
                  redoKey={state.keymap.redo}
                  onUndo={work.undo}
                  onRedo={work.redo}
                />
              }
            >
              {refusal ? (
                <p className="max-w-sm p-6 text-center text-sm text-muted-foreground">
                  {posterRefusalMessage(refusal)}
                </p>
              ) : apart ? (
                <SheetsApart
                  spec={spec}
                  tiles={tiles}
                  photo={photo}
                  frame={frame}
                  edit={edit}
                  calibration={calibration}
                  styles={styles}
                  zoom={viewZoom}
                  selected={selected}
                  onPress={pressTile}
                />
              ) : (
                <section
                  data-studio-paper
                  aria-label="The finished poster"
                  className="relative select-none shadow-md ring-1 ring-border"
                  style={{ width: fitWidth(poster, viewZoom) }}
                  onDragOver={(event) => {
                    if (event.dataTransfer.types.includes('Files')) event.preventDefault();
                  }}
                  onDrop={dropPhoto}
                >
                  <canvas ref={canvas} className="block h-auto w-full" />
                  <div ref={overlay} className="absolute inset-0">
                    <PosterGrid
                      spec={spec}
                      tiles={tiles}
                      poster={poster}
                      selected={selected}
                      movable={photo !== null}
                      onPress={pressTile}
                      onBegin={beginDrag}
                      onMove={duringDrag}
                      onEnd={endDrag}
                    />
                  </div>
                </section>
              )}
            </SheetFrame>
          </div>
        </div>
      </StudioWorkspace>
    </div>
  );
}

// ── pieces ───────────────────────────────────────────────────────────────────

/** "Show sheets apart": the finished poster, or each sheet as it comes out of the printer. A view, never the result. */
function ApartToggle({ apart, onApart }: { apart: boolean; onApart: (apart: boolean) => void }) {
  return (
    <button
      type="button"
      aria-pressed={apart}
      title={apart ? 'Show the finished poster' : 'Show each sheet as it comes out of the printer'}
      className={cn(buttonClass(apart ? 'primary' : 'ghost', 'sm'), 'h-7')}
      onClick={() => onApart(!apart)}
    >
      {apart ? (
        <LayoutGrid aria-hidden="true" className="size-3.5" />
      ) : (
        <Columns3 aria-hidden="true" className="size-3.5" />
      )}
      {apart ? 'Show poster' : 'Show sheets apart'}
    </button>
  );
}

/**
 * Each sheet's own region on the finished poster: its window, less half of
 * each overlap it shares, so the regions meet at the middle of every strip
 * and never overlap. What a press on the poster selects.
 */
function ownRegion(spec: StudioPosterSpec, tile: StudioPosterTile) {
  const half = spec.overlap / 2;
  const left = tile.window.x + (tile.column > 0 ? half : 0);
  const top = tile.window.y + (tile.row > 0 ? half : 0);
  const right = tile.window.x + tile.window.width - (tile.column < spec.columns - 1 ? half : 0);
  const bottom = tile.window.y + tile.window.height - (tile.row < spec.rows - 1 ? half : 0);
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/**
 * The grid over the finished poster: each sheet's region as a button (press
 * to select, drag to move the photo), its name in the middle, and each overlap
 * strip shaded so the person sees what is printed twice. Positioned by
 * percentages of the poster, so it scales with the canvas under it.
 */
function PosterGrid({
  spec,
  tiles,
  poster,
  selected,
  movable,
  onPress,
  onBegin,
  onMove,
  onEnd,
}: {
  spec: StudioPosterSpec;
  tiles: readonly StudioPosterTile[];
  poster: { width: number; height: number };
  selected: ReadonlySet<number>;
  movable: boolean;
  onPress: (index: number, adding: boolean) => void;
  onBegin: (event: ReactPointerEvent<HTMLElement>) => void;
  onMove: (event: ReactPointerEvent<HTMLElement>) => void;
  onEnd: () => void;
}) {
  const percent = (value: number, of: number) => `${(value / of) * 100}%`;
  const strips: { key: string; x: number; y: number; width: number; height: number }[] = [];
  for (const tile of tiles) {
    if (spec.overlap <= 0) break;
    if (tile.column < spec.columns - 1 && tile.row === 0) {
      strips.push({
        key: `c${tile.column}`,
        x: tile.window.x + tile.window.width - spec.overlap,
        y: 0,
        width: spec.overlap,
        height: poster.height,
      });
    }
    if (tile.row < spec.rows - 1 && tile.column === 0) {
      strips.push({
        key: `r${tile.row}`,
        x: 0,
        y: tile.window.y + tile.window.height - spec.overlap,
        width: poster.width,
        height: spec.overlap,
      });
    }
  }
  return (
    <>
      {strips.map((strip) => (
        <div
          key={strip.key}
          aria-hidden="true"
          className="pointer-events-none absolute"
          style={{
            left: percent(strip.x, poster.width),
            top: percent(strip.y, poster.height),
            width: percent(strip.width, poster.width),
            height: percent(strip.height, poster.height),
            backgroundColor: 'rgba(13, 148, 136, 0.18)',
          }}
        />
      ))}
      <ul aria-label="The sheets of the poster" className="absolute inset-0 m-0 list-none p-0">
        {tiles.map((tile) => {
          const region = ownRegion(spec, tile);
          const chosen = selected.has(tile.index);
          return (
            <li key={tile.label}>
              <button
                type="button"
                aria-label={`Sheet ${tile.label}`}
                aria-pressed={chosen}
                className={cn(
                  'absolute flex touch-none select-none items-center justify-center',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  movable ? 'cursor-grab active:cursor-grabbing' : null,
                  chosen ? 'z-10' : null,
                )}
                style={{
                  left: percent(region.x, poster.width),
                  top: percent(region.y, poster.height),
                  width: percent(region.width, poster.width),
                  height: percent(region.height, poster.height),
                  // The seams: a dashed teal line, the middle of each strip, where one sheet's own part meets the next.
                  outline: chosen ? `3px solid ${SELECTED}` : `1px dashed ${GRID}`,
                  outlineOffset: chosen ? '-3px' : '-0.5px',
                  boxShadow: chosen ? 'inset 0 0 0 4px #ffffff' : undefined,
                }}
                onClick={(event) => onPress(tile.index, event.ctrlKey || event.metaKey || event.shiftKey)}
                onPointerDown={(event) => (movable ? onBegin(event) : undefined)}
                onPointerMove={onMove}
                onPointerUp={onEnd}
                onPointerCancel={onEnd}
              >
                <span
                  className="rounded px-1.5 py-0.5 text-xs font-semibold"
                  style={{ backgroundColor: 'rgba(255, 255, 255, 0.85)', color: chosen ? SELECTED : GRID }}
                >
                  {tile.label}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/**
 * Every sheet as it comes out of the printer, margins and marks included, in
 * the grid they are glued in, with a gap between: "what will I be handed".
 * Each is drawn by the result's own `drawPosterSheet`, small.
 */
function SheetsApart({
  spec,
  tiles,
  photo,
  frame,
  edit,
  calibration,
  styles,
  zoom,
  selected,
  onPress,
}: {
  spec: StudioPosterSpec;
  tiles: readonly StudioPosterTile[];
  photo: StudioPhoto | null;
  frame: StudioFrame;
  edit: StudioPhotoEdit;
  calibration: StudioCalibration;
  styles: ReturnType<typeof useStyleEngine>;
  zoom: number;
  selected: ReadonlySet<number>;
  onPress: (index: number, adding: boolean) => void;
}) {
  const sheet = sheetSize(spec.page);
  /*
   * The grid fitted to the frame like one sheet of its whole shape (`fitWidth`), with a twentieth of a sheet
   * more each way for the gaps, so fifty sheets still fit at zoom 1 and the frame's zoom works as on a sheet.
   */
  const whole = { width: spec.columns * sheet.width * 1.05, height: spec.rows * sheet.height * 1.05 };
  return (
    <ul
      className="m-0 grid list-none gap-[2%] p-0"
      style={{ width: fitWidth(whole, zoom), gridTemplateColumns: `repeat(${spec.columns}, minmax(0, 1fr))` }}
      aria-label="The sheets as they are printed"
    >
      {tiles.map((tile) => (
        <ApartSheet
          key={tile.label}
          spec={spec}
          tile={tile}
          photo={photo}
          frame={frame}
          edit={edit}
          calibration={calibration}
          styles={styles}
          aspect={`${sheet.width} / ${sheet.height}`}
          chosen={selected.has(tile.index)}
          onPress={(adding) => onPress(tile.index, adding)}
        />
      ))}
    </ul>
  );
}

function ApartSheet({
  spec,
  tile,
  photo,
  frame,
  edit,
  calibration,
  styles,
  aspect,
  chosen,
  onPress,
}: {
  spec: StudioPosterSpec;
  tile: StudioPosterTile;
  photo: StudioPhoto | null;
  frame: StudioFrame;
  edit: StudioPhotoEdit;
  calibration: StudioCalibration;
  styles: ReturnType<typeof useStyleEngine>;
  aspect: string;
  chosen: boolean;
  onPress: (adding: boolean) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const labelId = useId();
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const handle = requestAnimationFrame(() => {
      const sheet = sheetSize(spec.page);
      const dpi = Math.min((APART_PIXELS * 2540) / sheet.width, 150);
      const size = sheetPixels(spec.page, dpi);
      element.width = size.width;
      element.height = size.height;
      const context = element.getContext('2d');
      if (!context) return;
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, size.width, size.height);
      if (!photo) return;
      drawPosterSheet(context, { spec, tile, photo, frame, edit, calibration, dpi, usePreview: true, styles });
    });
    return () => cancelAnimationFrame(handle);
  }, [spec, tile, photo, frame, edit, calibration, styles]);
  return (
    <li className="min-w-0">
      <button
        type="button"
        aria-pressed={chosen}
        aria-labelledby={labelId}
        className="flex w-full flex-col items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onClick={(event) => onPress(event.ctrlKey || event.metaKey || event.shiftKey)}
      >
        <canvas
          ref={canvas}
          className="block h-auto w-full bg-white shadow-md ring-1 ring-border"
          style={{
            aspectRatio: aspect,
            ...(chosen ? { outline: `3px solid ${SELECTED}`, outlineOffset: '2px' } : {}),
          }}
        />
        <span id={labelId} className="text-xs font-medium text-muted-foreground">
          Sheet {tile.label}
        </span>
      </button>
    </li>
  );
}
