'use client';

import {
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Tooltip,
} from '@kwtech/web-ui/react';
import {
  Eraser,
  FlipHorizontal2,
  FlipVertical2,
  ImagePlus,
  Images,
  Minus,
  MousePointerClick,
  Plus,
  RotateCcw,
  RotateCw,
  SquareDashed,
  SquareDashedMousePointer,
  Trash2,
  TriangleAlert,
} from 'lucide-react';
import {
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { STUDIO_TILT_MAX, type StudioFrame, type StudioTurn, zoomFloor, zoomFrameBy } from '../../domain/slot-fit.js';
import { selectedCellsLabel, selectionTitle } from '../view/groups.js';
import { formatTilt, parseTilt, type StudioTiltControl } from '../view/tilt-control.js';
import { sliderAtZoom, ZOOM_SLIDER_STEPS, zoomAtSlider } from '../view/zoom-slider.js';
import { buttonClass } from './controls.js';
import { GroupCard } from './group-card.js';

/*
 * The Print tab's right panel (issue #245): what was clicked on the sheet, as
 * the Cell and Image groups. It replaced the rail of icons down the sheet's
 * left edge (#51), which had no room for a name beside a control and kept a
 * photo's zoom apart from its brightness.
 *
 * ⚠ EVERY ACTION HERE APPLIES TO EVERY SELECTED CELL, and each group says so
 * in its header ("The 2 selected cells"). The count comes first, with the way
 * to let go of the selection, so nothing moves that the person did not expect.
 */

/** Where the zoom slider stops. Past it a photo is mostly a blur; the keys still go to `STUDIO_ZOOM_MAX`. */
const SLIDER_ZOOM_MAX = 4;
/**
 * Where the slider starts for a freely placed photo. Below a tenth of its cell
 * a photo is a speck, and a slider that reached down to `STUDIO_FREE_ZOOM_MIN`
 * would spend a third of its track there; the buttons still go all the way.
 */
const SLIDER_FREE_ZOOM_MIN = 0.1;
/** What one press of − or + changes: a point of zoom. A tenth at a time, no photo could be set to a chosen size. */
const BUTTON_ZOOM_STEP = 0.01;
/** A held − or + waits this long, then repeats this often: a point a press, about twenty points a second held. */
const HOLD_DELAY_MS = 350;
const HOLD_EVERY_MS = 50;
/** Shift + an arrow on the angle slider moves this far; the arrows alone move the slider's own step, 0.1°. */
const TILT_BIG_STEP = 1;

/** The right panel's header: how many cells, and the way to let go of them. Nothing selected: how to select. */
export function SelectionHeader({
  count,
  title,
  idleHint,
  onDone,
}: {
  count: number;
  /** In place of "2 cells selected" when texts are selected too ("2 cells and 1 text"). */
  title?: string | undefined;
  idleHint: string;
  onDone: () => void;
}) {
  if (count === 0) {
    return (
      <p className="flex items-start gap-2 rounded-xl border border-dashed border-border px-3 py-4 text-sm text-muted-foreground">
        <MousePointerClick aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        {idleHint}
      </p>
    );
  }
  return (
    <div className="flex items-center justify-between gap-2 px-1">
      <p className="text-sm font-semibold tabular-nums">{title ?? selectionTitle(count)}</p>
      <Tooltip text="Let go of the selection (Esc)" side="bottom" describes={false}>
        {(trigger) => (
          <button {...trigger} type="button" className={cn(buttonClass('ghost', 'sm'), 'h-7')} onClick={onDone}>
            Deselect
          </button>
        )}
      </Tooltip>
    </div>
  );
}

export interface CellGroupProps {
  count: number;
  /** How many of the selected cells hold a photo. */
  filled: number;
  /** The frame of the cell pressed last, or null when that cell is empty. */
  frame: StudioFrame | null;
  /** The name of the photo picked in the tray, when there is one to put in the selection. */
  pickedPhoto: string | null;
  /** This cell's mirror on one axis, on or off, for every selected cell holding a photo (not the photo itself). */
  onMirror: (axis: 'horizontal' | 'vertical', on: boolean) => void;
  onFree: (free: boolean) => void;
  /** Null when the pressed cell is empty: there is no photo to match. */
  onSelectSamePhoto: (() => void) | null;
  onSelectAll: () => void;
  onPut: () => void;
  onClear: () => void;
}

/**
 * Group 3, Cell: what belongs to the selected CELLS rather than to the photo
 * — free placement, the cell's own mirror, what is in them, and which cells.
 */
export function CellGroup({
  count,
  filled,
  frame,
  pickedPhoto,
  onMirror,
  onFree,
  onSelectSamePhoto,
  onSelectAll,
  onPut,
  onClear,
}: CellGroupProps) {
  const freeId = useId();
  const free = frame?.free === true;
  return (
    <GroupCard group="cell" appliesTo={selectedCellsLabel(count)}>
      {frame ? (
        <>
          <div className="flex items-start justify-between gap-3">
            <label htmlFor={freeId} className="min-w-0 text-sm">
              Free placement
              <span className="block text-xs text-muted-foreground">
                {free
                  ? 'Drag the photo anywhere in its cell, and zoom below 100% to make it smaller. What falls outside the cell is not printed.'
                  : 'Turn on to move the photo freely, make it smaller than its cell, or straighten it.'}
              </span>
            </label>
            <input
              id={freeId}
              type="checkbox"
              role="switch"
              aria-checked={free}
              className="mt-0.5 size-4 shrink-0 accent-[oklch(0.5_0.2_293)]"
              checked={free}
              onChange={(event) => onFree(event.target.checked)}
            />
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <Pressed
              on={frame.mirrorH === true}
              label="Mirror sideways"
              hint="Mirror sideways in this cell only. Flip, under Image, changes the photo in every cell holding it."
              onChange={(on) => onMirror('horizontal', on)}
            >
              <FlipHorizontal2 aria-hidden="true" className="size-3.5" />
            </Pressed>
            <Pressed
              on={frame.mirrorV === true}
              label="Mirror upside down"
              hint="Mirror upside down in this cell only. Flip, under Image, changes the photo in every cell holding it."
              onChange={(on) => onMirror('vertical', on)}
            >
              <FlipVertical2 aria-hidden="true" className="size-3.5" />
            </Pressed>
          </div>
        </>
      ) : (
        <p className="text-xs text-muted-foreground">
          {pickedPhoto
            ? 'Empty. Drag a photo onto it, or put the picked one in.'
            : 'Empty. Drag a photo onto it from the photos on the left.'}
        </p>
      )}
      <div className="flex flex-wrap gap-1.5">
        {pickedPhoto ? (
          <button type="button" className={cn(buttonClass('secondary', 'sm'), 'min-w-0 max-w-full')} onClick={onPut}>
            <ImagePlus aria-hidden="true" className="size-3.5" />
            <span className="truncate">Put “{pickedPhoto}” in</span>
          </button>
        ) : null}
        <DropdownMenu>
          <DropdownMenuTrigger className={buttonClass('secondary', 'sm')}>
            <SquareDashedMousePointer aria-hidden="true" className="size-3.5" />
            Select more
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="min-w-60">
            {onSelectSamePhoto ? (
              <DropdownMenuItem onSelect={onSelectSamePhoto}>
                <SquareDashed aria-hidden="true" />
                Every cell with this photo
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem onSelect={onSelectAll}>
              <Images aria-hidden="true" />
              Every photo
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
              Or hold Ctrl (⌘ on a Mac) or Shift and press cells one by one.
            </DropdownMenuLabel>
          </DropdownMenuContent>
        </DropdownMenu>
        {filled > 0 ? (
          <button
            type="button"
            className={cn(buttonClass('ghost', 'sm'), 'text-destructive hover:bg-destructive/10')}
            onClick={onClear}
          >
            <Trash2 aria-hidden="true" className="size-3.5" />
            {count === 1 ? 'Empty this cell' : `Empty these ${count} cells`}
          </button>
        ) : null}
      </div>
    </GroupCard>
  );
}

export interface ImageGroupProps {
  /** Said more exactly than "The photo in these cells" (the tray's picked photo, nothing selected). */
  appliesTo?: string | undefined;
  /** The frame of the cell pressed last; null when it is empty (only "every cell with this photo" is shown, if any). */
  frame: StudioFrame | null;
  /** Why the pressed photo may print badly, as a sentence; null when it will not. */
  warning: string | null;
  tilt: StudioTiltControl;
  onZoom: (zoom: number) => void;
  /** A quarter turn of every selected photo, the way it will look. */
  onTurn: (toward: StudioTurn) => void;
  /** Every selected photo straightened, as it looks: `live` while the slider moves (one undo step for the run). */
  onTilt: (degrees: number, live: boolean) => void;
  onResetTilt: () => void;
  /** Back to centred, 100%, upright, not mirrored, straight. */
  onReset: () => void;
  /** "Every cell with this photo": the photo's own adjustments (`PhotoAdjustments`). */
  photo: ReactNode;
  /** Said in place of the controls when there is no photo to frame and none to adjust. */
  unavailable?: string;
}

/**
 * Group 4, Image: the photo in the selected cells — its framing there (zoom,
 * turns, fine angle) and, apart under a rule, what is done to the photo
 * itself in EVERY cell holding it.
 */
export function ImageGroup({
  frame,
  warning,
  tilt,
  onZoom,
  onTurn,
  onTilt,
  onResetTilt,
  onReset,
  photo,
  unavailable,
  appliesTo,
}: ImageGroupProps) {
  if (unavailable && !frame && !photo) return <GroupCard group="image" unavailable={unavailable} />;
  return (
    <GroupCard
      group="image"
      appliesTo={appliesTo}
      action={
        frame ? (
          <Tooltip text="Centred, 100%, upright, not mirrored and straight" side="bottom" describes={false}>
            {(trigger) => (
              <button
                {...trigger}
                type="button"
                aria-label="Reset framing: centred, 100%, upright, not mirrored, straight"
                className={cn(buttonClass('ghost', 'sm'), 'h-7')}
                onClick={onReset}
              >
                <Eraser aria-hidden="true" className="size-3.5" />
                Reset
              </button>
            )}
          </Tooltip>
        ) : null
      }
    >
      {frame ? (
        <Framing
          frame={frame}
          warning={warning}
          tilt={tilt}
          onZoom={onZoom}
          onTurn={onTurn}
          onTilt={onTilt}
          onResetTilt={onResetTilt}
        />
      ) : null}
      {photo}
    </GroupCard>
  );
}

function Framing({
  frame,
  warning,
  tilt,
  onZoom,
  onTurn,
  onTilt,
  onResetTilt,
}: Pick<ImageGroupProps, 'warning' | 'tilt' | 'onZoom' | 'onTurn' | 'onTilt' | 'onResetTilt'> & {
  frame: StudioFrame;
}) {
  const zoomId = useId();
  const free = frame.free === true;
  const zoom = frame.zoom;
  const sliderMin = free ? SLIDER_FREE_ZOOM_MIN : zoomFloor(frame);
  const step = (by: number) => onZoom(Math.min(zoomFrameBy(frame, by).zoom, SLIDER_ZOOM_MAX));
  const zoomOut = useHeldRepeat(() => step(-BUTTON_ZOOM_STEP));
  const zoomIn = useHeldRepeat(() => step(BUTTON_ZOOM_STEP));

  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2.5">
      <label htmlFor={zoomId} className="text-sm">
        Zoom
      </label>
      <div className="flex min-w-0 items-center gap-1">
        <HeldButton label="Zoom out" held={zoomOut}>
          <Minus aria-hidden="true" className="size-3.5" />
        </HeldButton>
        <input
          id={zoomId}
          type="range"
          className="min-w-0 flex-1 accent-[oklch(0.6_0.17_42)]"
          min={0}
          max={ZOOM_SLIDER_STEPS}
          step={1}
          value={sliderAtZoom(zoom, sliderMin, SLIDER_ZOOM_MAX)}
          // The thumb's place is not the zoom (the scale is proportional): say the zoom.
          aria-valuetext={`${Math.round(zoom * 100)}%`}
          onChange={(event) => onZoom(zoomAtSlider(Number(event.target.value), sliderMin, SLIDER_ZOOM_MAX))}
        />
        <HeldButton label="Zoom in" held={zoomIn}>
          <Plus aria-hidden="true" className="size-3.5" />
        </HeldButton>
        <span className="w-10 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
          {Math.round(zoom * 100)}%
        </span>
      </div>

      <span className="text-sm">Turn</span>
      {/* Left, then right, as the arrows read. Reset is apart from them, in the header (#51). */}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          aria-label="Turn left a quarter"
          title="Turn left a quarter"
          className={buttonClass('secondary', 'sm')}
          onClick={() => onTurn('left')}
        >
          <RotateCcw aria-hidden="true" className="size-3.5" />
          90°
        </button>
        <button
          type="button"
          aria-label="Turn right a quarter"
          title="Turn right a quarter"
          className={buttonClass('secondary', 'sm')}
          onClick={() => onTurn('right')}
        >
          <RotateCw aria-hidden="true" className="size-3.5" />
          90°
        </button>
      </div>

      <TiltRow tilt={tilt} onTilt={onTilt} onResetTilt={onResetTilt} />

      {warning ? (
        <p role="status" className="col-span-2 flex items-start gap-1.5 text-xs">
          <span className="mt-px flex size-4 shrink-0 items-center justify-center rounded-full bg-status-warning text-status-warning-foreground">
            <TriangleAlert aria-hidden="true" className="size-2.5" />
          </span>
          {warning}
        </p>
      ) : null}
    </div>
  );
}

/**
 * The fine angle (#244): a slider from −45° to +45°, the exact angle as a
 * field to type into, and 0° to put it back.
 *
 * ⚠ SHOWN DISABLED, NEVER HIDDEN, without free placement, and saying why with
 * the next step, under it in words: the Free placement switch is just above,
 * in the Cell group. 0° is no arrow: a reset beside a turn arrow was taken for
 * "turn left" (#51).
 */
function TiltRow({
  tilt,
  onTilt,
  onResetTilt,
}: {
  tilt: StudioTiltControl;
  onTilt: (degrees: number, live: boolean) => void;
  onResetTilt: () => void;
}) {
  const sliderId = useId();
  const fieldId = useId();
  const reasonId = useId();
  const { enabled, value } = tilt;
  const shown = value === 'mixed' ? '' : formatTilt(value);
  // What is being typed; null while the field shows the selection's angle.
  const [draft, setDraft] = useState<string | null>(null);

  const commit = () => {
    if (draft === null) return;
    const typed = parseTilt(draft);
    setDraft(null);
    // Not a number: the field goes back to the angle rather than guessing.
    if (typed === null || !enabled) return;
    const degrees = Math.min(Math.max(typed, -STUDIO_TILT_MAX), STUDIO_TILT_MAX);
    if (value !== 'mixed' && Math.abs(degrees - value) < 0.05) return;
    onTilt(degrees, false);
  };

  const onSliderKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!event.shiftKey) return;
    const up = event.key === 'ArrowUp' || event.key === 'ArrowRight';
    const down = event.key === 'ArrowDown' || event.key === 'ArrowLeft';
    if (!up && !down) return;
    // Ours instead of the browser's 0.1°: a Shift run is still one step with the plain nudges around it.
    event.preventDefault();
    const from = value === 'mixed' ? 0 : value;
    const next = Math.min(Math.max(from + (up ? TILT_BIG_STEP : -TILT_BIG_STEP), -STUDIO_TILT_MAX), STUDIO_TILT_MAX);
    onTilt(Math.round(next * 10) / 10, true);
  };

  return (
    <>
      <label htmlFor={sliderId} className={cn('text-sm', enabled ? null : 'text-muted-foreground')}>
        Angle
      </label>
      <div className="flex min-w-0 items-center gap-1.5">
        <input
          id={sliderId}
          type="range"
          className="min-w-0 flex-1 accent-[oklch(0.6_0.17_42)] disabled:opacity-50"
          min={-STUDIO_TILT_MAX}
          max={STUDIO_TILT_MAX}
          step={0.1}
          disabled={!enabled}
          aria-describedby={enabled ? undefined : reasonId}
          // Mixed: the thumb rests at 0 until moved, and moving it sets every photo.
          value={value === 'mixed' ? 0 : value}
          aria-valuetext={value === 'mixed' ? 'Mixed' : formatTilt(value)}
          title={enabled ? 'Shift + arrow keys: 1° at a time' : undefined}
          onKeyDown={onSliderKey}
          onChange={(event) => onTilt(Number(event.target.value), true)}
        />
        <label htmlFor={fieldId} className="sr-only">
          Angle in degrees
        </label>
        <input
          id={fieldId}
          type="text"
          inputMode="decimal"
          disabled={!enabled}
          aria-describedby={enabled ? undefined : reasonId}
          className="h-8 w-16 shrink-0 rounded-lg border border-border bg-background px-1.5 text-right text-xs tabular-nums shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          placeholder={value === 'mixed' ? 'Mixed' : undefined}
          value={draft ?? shown}
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              commit();
            }
          }}
        />
        <button
          type="button"
          aria-label="Reset angle to 0°"
          title="Reset angle to 0°"
          disabled={!enabled || value === 0}
          className={cn(buttonClass('ghost', 'sm'), 'h-8 px-1.5 tabular-nums')}
          onClick={onResetTilt}
        >
          0°
        </button>
      </div>
      {enabled ? null : (
        <p id={reasonId} className="col-span-2 -mt-1 text-xs text-muted-foreground">
          {tilt.blocked}
        </p>
      )}
    </>
  );
}

/** An on/off setting as a labelled button, lit while on, its hint saying what it does. */
function Pressed({
  on,
  label,
  hint,
  onChange,
  children,
}: {
  on: boolean;
  label: string;
  hint: string;
  onChange: (on: boolean) => void;
  children: ReactNode;
}) {
  return (
    <Tooltip text={hint} side="bottom">
      {(trigger) => (
        <button
          {...trigger}
          type="button"
          aria-pressed={on}
          className={cn(
            buttonClass('secondary', 'sm'),
            'min-w-0 px-2',
            on
              ? 'border-[oklch(0.5_0.2_293)] bg-[oklch(0.94_0.04_295)] text-[oklch(0.45_0.2_293)] dark:bg-[oklch(0.33_0.09_293)] dark:text-[oklch(0.85_0.09_293)]'
              : null,
          )}
          onClick={() => onChange(!on)}
        >
          {children}
          <span className="truncate">{label}</span>
        </button>
      )}
    </Tooltip>
  );
}

/** What a button that repeats while it is held spreads onto itself. */
interface HeldRepeatProps {
  onPointerDown: (event: PointerEvent<HTMLElement>) => void;
  onPointerUp: () => void;
  onPointerLeave: () => void;
  onPointerCancel: () => void;
  onClick: (event: MouseEvent<HTMLElement>) => void;
}

/**
 * An act done once on a press and again and again while the press is held, so
 * a small step is still a quick way across a long range.
 *
 * ⚠ THE PRESS ACTS, NOT THE CLICK that follows it, or every press would step
 * twice. A click with no press before it (Enter or Space, a screen reader)
 * says so with `detail` 0, and that one acts.
 *
 * ⚠ IT READS THE LATEST `act` THROUGH A REF: each step re-renders with a new
 * frame, and a repeat holding the first one would step from the same zoom
 * forever.
 */
function useHeldRepeat(act: () => void): HeldRepeatProps {
  const latest = useRef(act);
  latest.current = act;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stop = () => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  };
  // A button that goes away mid-press (the cell emptied by a key) must not keep stepping.
  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );

  return {
    onPointerDown: (event) => {
      if (event.button !== 0) return;
      stop();
      latest.current();
      const again = () => {
        latest.current();
        timer.current = setTimeout(again, HOLD_EVERY_MS);
      };
      timer.current = setTimeout(again, HOLD_DELAY_MS);
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    onClick: (event) => {
      if (event.detail === 0) latest.current();
    },
  };
}

/** A small square button that repeats while held (`useHeldRepeat`). */
function HeldButton({ label, held, children }: { label: string; held: HeldRepeatProps; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className="flex size-7 shrink-0 items-center justify-center rounded-md text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      {...held}
    >
      {children}
    </button>
  );
}
