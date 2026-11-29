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
  type LucideIcon,
  Minus,
  MousePointerClick,
  Move,
  Plus,
  RotateCcw,
  RotateCw,
  SquareDashed,
  SquareDashedMousePointer,
  Trash2,
  TriangleAlert,
  X,
} from 'lucide-react';
import { type KeyboardEvent, type MouseEvent, type PointerEvent, useEffect, useId, useRef, useState } from 'react';
import { STUDIO_TILT_MAX, type StudioFrame, type StudioTurn, zoomFloor, zoomFrameBy } from '../../domain/slot-fit.js';
import { formatTilt, parseTilt, type StudioTiltControl } from '../view/tilt-control.js';
import { sliderAtZoom, ZOOM_SLIDER_STEPS, zoomAtSlider } from '../view/zoom-slider.js';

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

export interface SelectionBarProps {
  /** How many cells are selected; 0 shows the bar's resting hint. */
  count: number;
  /** How many of the selected cells hold a photo. */
  filled: number;
  /** The frame of the cell pressed last, or null when that cell is empty. */
  frame: StudioFrame | null;
  /** Why the pressed photo may print badly, as a sentence; null when it will not. */
  warning: string | null;
  /** What the bar says when nothing is selected. */
  idleHint: string;
  /** The name of the photo picked in the tray, when there is one to put in the selection. */
  pickedPhoto: string | null;
  onZoom: (zoom: number) => void;
  /** A quarter turn of every selected photo, the way it will look. */
  onTurn: (toward: StudioTurn) => void;
  /** The fine angle over the selected photos (#244): its value, and whether and why not it may be used. */
  tilt: StudioTiltControl;
  /**
   * Every selected photo straightened to an angle, as it looks. `live` while the slider moves or its arrow keys
   * nudge (one undo step for the run); not for a typed angle, which is its own step when committed.
   */
  onTilt: (degrees: number, live: boolean) => void;
  /** Every selected photo back to 0°, the quarter turns kept. */
  onResetTilt: () => void;
  /** This cell's mirror on one axis, on or off, for every selected cell holding a photo (not the photo itself). */
  onMirror: (axis: 'horizontal' | 'vertical', on: boolean) => void;
  onReset: () => void;
  onFree: (free: boolean) => void;
  /** Null when the pressed cell is empty: there is no photo to match. */
  onSelectSamePhoto: (() => void) | null;
  onSelectAll: () => void;
  onPut: () => void;
  onClear: () => void;
  onDone: () => void;
}

/**
 * The selection's toolbar: a rail of icons down the LEFT edge of the sheet's
 * card (the operator, 2026-10-07).
 *
 * ## ⚠ A RAIL, NOT A ROW
 *
 * Height is what the sheet is short of: a portrait page in a landscape panel
 * has room to spare on both sides and none above or below. As a strip along
 * the top this toolbar took its height from the sheet; down the side it takes
 * width the sheet was not using. So every control is an icon with its name as
 * a hint to the right of it, and the zoom slider stands upright.
 *
 * ⚠ EVERY ACTION HERE APPLIES TO EVERY SELECTED CELL. The count comes first,
 * as the button the selection is let go from, so nothing moves that the person
 * did not expect. Position is not here: the photo is dragged on the sheet.
 *
 * ⚠ THE SAME WIDTH SELECTED OR NOT. With nothing selected it is the same rail
 * holding one icon whose hint says what to do, so pressing a photo never moves
 * the sheet sideways.
 *
 * The blurry warning is an icon in the rail, with its whole sentence as the
 * hint; floated over the sheet instead, it covered the very photo it was
 * about.
 */
export function SelectionBar(props: SelectionBarProps) {
  const { count } = props;
  const free = props.frame?.free === true;

  return (
    <section
      aria-label="Selected cells"
      className={cn(
        // Scrolls by itself, with no bar drawn, on a panel too short for every control: none is ever out of reach.
        'flex w-12 shrink-0 flex-col items-center gap-1 overflow-y-auto border-r border-border py-2 transition-colors [scrollbar-width:none]',
        count > 0 ? 'bg-primary/5' : null,
      )}
    >
      {count === 0 ? (
        <Tooltip text={props.idleHint} side="right">
          {(trigger) => (
            <button
              {...trigger}
              type="button"
              aria-label="How to work on a photo"
              className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <MousePointerClick aria-hidden="true" className="size-4" />
            </button>
          )}
        </Tooltip>
      ) : (
        <SelectedTools {...props} free={free} />
      )}
    </section>
  );
}

function SelectedTools({
  count,
  filled,
  frame,
  free,
  warning,
  pickedPhoto,
  onZoom,
  onTurn,
  tilt,
  onTilt,
  onResetTilt,
  onMirror,
  onReset,
  onFree,
  onSelectSamePhoto,
  onSelectAll,
  onPut,
  onClear,
  onDone,
}: SelectionBarProps & { free: boolean }) {
  const zoomId = useId();
  const zoom = frame?.zoom ?? 1;
  const sliderMin = frame && !free ? zoomFloor(frame) : SLIDER_FREE_ZOOM_MIN;
  const step = (by: number) => {
    if (frame) onZoom(Math.min(zoomFrameBy(frame, by).zoom, SLIDER_ZOOM_MAX));
  };
  const zoomOut = useHeldRepeat(() => step(-BUTTON_ZOOM_STEP));
  const zoomIn = useHeldRepeat(() => step(BUTTON_ZOOM_STEP));
  const selected = count === 1 ? '1 cell selected' : `${count} cells selected`;

  return (
    <>
      {/* The count, and the way to let go of the selection: under the pointer or the focus, the number becomes the ×. */}
      <Tooltip text={`${selected}. Press to deselect (Esc)`} side="right" describes={false}>
        {(trigger) => (
          <button
            {...trigger}
            type="button"
            aria-label={`${selected}. Deselect`}
            className="group flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold tabular-nums text-primary transition-colors hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={onDone}
          >
            <span aria-hidden="true" className="group-hover:hidden group-focus-visible:hidden">
              {count}
            </span>
            <X aria-hidden="true" className="hidden size-4 group-hover:block group-focus-visible:block" />
          </button>
        )}
      </Tooltip>

      {frame ? (
        <>
          <Divider />
          {/* + above −, as the slider between them reads: up is larger. */}
          <IconButton icon={Plus} label="Zoom in" held={zoomIn} />
          <label htmlFor={zoomId} className="sr-only">
            Zoom
          </label>
          <input
            id={zoomId}
            type="range"
            // Upright, its larger end at the top: the two properties together are how a browser draws a range that way.
            className="h-16 w-4 shrink-0 accent-primary [direction:rtl] [writing-mode:vertical-lr]"
            min={0}
            max={ZOOM_SLIDER_STEPS}
            step={1}
            value={sliderAtZoom(zoom, sliderMin, SLIDER_ZOOM_MAX)}
            // The thumb's place is not the zoom (the scale is proportional): say the zoom.
            aria-valuetext={`${Math.round(zoom * 100)}%`}
            onChange={(event) => onZoom(zoomAtSlider(Number(event.target.value), sliderMin, SLIDER_ZOOM_MAX))}
          />
          <IconButton icon={Minus} label="Zoom out" held={zoomOut} />
          <span className="text-[0.6875rem] font-medium tabular-nums text-muted-foreground">
            {Math.round(zoom * 100)}%
          </span>
          <Divider />
          {/* Left, then right, as the arrows read. Reset is apart from them and no arrow: it once sat beside the turn
              with a counter-clockwise arrow, and was taken for "turn left" (issue #51). */}
          <IconButton icon={RotateCcw} label="Turn left a quarter" onClick={() => onTurn('left')} />
          <IconButton icon={RotateCw} label="Turn right a quarter" onClick={() => onTurn('right')} />
          <Toggle
            on={frame.mirrorH === true}
            icon={FlipHorizontal2}
            label="Mirror sideways"
            hint="Mirror sideways in this cell only. The photo panel’s Flip changes the photo in every cell holding it."
            onChange={(on) => onMirror('horizontal', on)}
          />
          <Toggle
            on={frame.mirrorV === true}
            icon={FlipVertical2}
            label="Mirror upside down"
            hint="Mirror upside down in this cell only. The photo panel’s Flip changes the photo in every cell holding it."
            onChange={(on) => onMirror('vertical', on)}
          />
          <IconButton icon={Eraser} label="Reset: centred, 100%, upright, not mirrored" onClick={onReset} />
          <Divider />
          <Toggle
            on={free}
            icon={Move}
            label="Free placement"
            hint={
              free
                ? 'Free placement is on: drag the photo anywhere in its cell, and zoom below 100% to make it smaller. What falls outside the cell is not printed.'
                : 'Free placement is off: drag the photo on the sheet to move it inside its cell. Turn this on to move it freely and make it smaller than the cell.'
            }
            onChange={onFree}
          />
          {/* Right under Free placement: the angle needs it, and the reason it is off points at that toggle. */}
          <TiltTools tilt={tilt} onTilt={onTilt} onResetTilt={onResetTilt} />
        </>
      ) : null}

      {warning ? (
        // Not the icon's description as well: the status inside it already says the sentence once.
        <Tooltip text={warning} side="right" describes={false}>
          {(trigger) => (
            <button
              {...trigger}
              type="button"
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-status-warning text-status-warning-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <TriangleAlert aria-hidden="true" className="size-4" />
              {/* Said as it appears, in full, to somebody who cannot hover over the icon. */}
              <span role="status" className="sr-only">
                {warning}
              </span>
            </button>
          )}
        </Tooltip>
      ) : null}

      {/* mt-auto: what acts on the cells themselves sits at the rail's foot, apart from what acts on the photo. */}
      <div className="mt-auto flex flex-col items-center gap-1 pt-1">
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label="Select more cells"
            title="Select more cells"
            className={cn(
              'flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-accent',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            )}
          >
            <SquareDashedMousePointer aria-hidden="true" className="size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="right" className="min-w-60">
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
            {pickedPhoto ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={onPut}>
                  <ImagePlus aria-hidden="true" />
                  <span className="max-w-56 truncate">
                    Put “{pickedPhoto}” in {count === 1 ? 'this cell' : `these ${count} cells`}
                  </span>
                </DropdownMenuItem>
              </>
            ) : null}
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
              Or hold Ctrl (⌘ on a Mac) or Shift and press cells one by one.
            </DropdownMenuLabel>
          </DropdownMenuContent>
        </DropdownMenu>
        {filled > 0 ? (
          <IconButton
            icon={Trash2}
            label={count === 1 ? 'Empty this cell' : `Empty these ${count} cells`}
            danger
            onClick={onClear}
          />
        ) : null}
      </div>
    </>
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
 * ⚠ IT READS THE LATEST `act` THROUGH A REF: each step re-renders the bar with
 * a new frame, and a repeat holding the first one would step from the same
 * zoom forever.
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

/** A square icon button with its name as a themed hint. Given `held`, it repeats while pressed instead of clicking once. */
function IconButton({
  icon: Icon,
  label,
  danger = false,
  onClick,
  held,
}: {
  icon: LucideIcon;
  label: string;
  danger?: boolean;
  onClick?: () => void;
  held?: HeldRepeatProps;
}) {
  return (
    <Tooltip text={label} side="right" describes={false}>
      {(trigger) => (
        <button
          {...trigger}
          type="button"
          aria-label={label}
          className={cn(
            'flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            danger ? 'text-destructive hover:bg-destructive/10' : 'text-foreground hover:bg-accent',
          )}
          onClick={held ? held.onClick : onClick}
          // The hint's own handlers for the same events still run: a later prop replaces the one spread above.
          onPointerDown={(event) => {
            trigger.onPointerDown();
            held?.onPointerDown(event);
          }}
          onPointerLeave={() => {
            trigger.onPointerLeave();
            held?.onPointerLeave();
          }}
          onPointerUp={held?.onPointerUp}
          onPointerCancel={held?.onPointerCancel}
        >
          <Icon aria-hidden="true" className="size-4" />
        </button>
      )}
    </Tooltip>
  );
}

/**
 * An on/off setting as one icon: lit while it is on. Still a `switch` to a
 * screen reader — it is a setting, not an action — and its hint says which
 * way it is now, since an icon alone cannot.
 */
function Toggle({
  on,
  icon: Icon,
  label,
  hint,
  onChange,
}: {
  on: boolean;
  icon: LucideIcon;
  label: string;
  hint: string;
  onChange: (on: boolean) => void;
}) {
  return (
    <Tooltip text={hint} side="right">
      {(trigger) => (
        <button
          {...trigger}
          type="button"
          role="switch"
          aria-checked={on}
          aria-label={label}
          className={cn(
            'flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            on ? 'bg-primary text-primary-foreground shadow-sm' : 'text-foreground hover:bg-accent',
          )}
          onClick={() => onChange(!on)}
        >
          <Icon aria-hidden="true" className="size-4" />
        </button>
      )}
    </Tooltip>
  );
}

/** Shift + an arrow on the angle slider moves this far; the arrows alone move the slider's own step, 0.1°. */
const TILT_BIG_STEP = 1;

/**
 * The fine angle (#244): an upright slider from −45° at the foot to +45° at
 * the top, the exact angle as a field to type into, and Reset angle.
 *
 * ⚠ SHOWN DISABLED, NEVER HIDDEN, without free placement, and saying why with
 * the next step. The hint hangs on the whole group, not on the disabled
 * controls: a disabled input gets no pointer events, so its own hint would
 * never open. Reset angle is a "0°" and no arrow: a reset beside a turn arrow
 * was taken for "turn left" (#51).
 */
function TiltTools({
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

  const hint = enabled ? 'Straighten the photo by a few degrees. Shift + arrow keys: 1° at a time.' : tilt.blocked;
  return (
    <Tooltip text={hint} side="right" describes={false}>
      {(trigger) => (
        <fieldset
          {...trigger}
          aria-label="Fine angle"
          aria-describedby={enabled ? undefined : reasonId}
          className={cn(
            'm-0 flex min-w-0 shrink-0 flex-col items-center gap-1 border-0 p-0',
            enabled ? null : 'opacity-50',
          )}
        >
          {enabled ? null : (
            <span id={reasonId} hidden>
              {tilt.blocked}
            </span>
          )}
          <label htmlFor={sliderId} className="sr-only">
            Fine angle
          </label>
          <input
            id={sliderId}
            type="range"
            // Upright, +45° at the top, as the zoom slider above reads; pointer-events off when disabled so the group's hint opens.
            className={cn(
              'h-16 w-4 shrink-0 accent-primary [direction:rtl] [writing-mode:vertical-lr]',
              enabled ? null : 'pointer-events-none',
            )}
            min={-STUDIO_TILT_MAX}
            max={STUDIO_TILT_MAX}
            step={0.1}
            disabled={!enabled}
            // Mixed: the thumb rests at 0 until moved, and moving it sets every photo.
            value={value === 'mixed' ? 0 : value}
            aria-valuetext={value === 'mixed' ? 'Mixed' : formatTilt(value)}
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
            className={cn(
              'h-6 w-10 shrink-0 rounded border border-input bg-background px-0.5 text-center text-[0.6875rem] tabular-nums',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              enabled ? null : 'pointer-events-none',
            )}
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
              if (event.key === 'Escape' && draft !== null) {
                // Only the typing: an Escape with nothing typed still lets go of the selection.
                event.stopPropagation();
                setDraft(null);
              }
            }}
          />
          <button
            type="button"
            aria-label="Reset angle to 0°"
            title="Reset angle to 0°"
            disabled={!enabled || value === 0}
            className={cn(
              'flex h-6 w-8 shrink-0 items-center justify-center rounded-md border border-border text-[0.6875rem] font-medium tabular-nums transition-colors',
              'hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50',
              enabled ? null : 'pointer-events-none',
            )}
            onClick={onResetTilt}
          >
            0°
          </button>
        </fieldset>
      )}
    </Tooltip>
  );
}

/** A short rule across the rail, between two groups of controls. */
function Divider() {
  return <span aria-hidden="true" className="my-0.5 h-px w-5 shrink-0 bg-border" />;
}
