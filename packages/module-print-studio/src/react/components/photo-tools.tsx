'use client';

import { cn } from '@kwtech/web-ui/react';
import { ChevronDown, FlipHorizontal2, FlipVertical2, RotateCcw } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { isNeutralLighting, type StudioLighting } from '../../domain/adjust.js';
import { FULL_CROP, type StudioCrop } from '../../domain/slot-fit.js';
import {
  isNeutralEffects,
  STUDIO_SHARPNESS_MAX,
  STUDIO_SHARPNESS_MIN,
  STUDIO_STRENGTH_MAX,
  STUDIO_STRENGTH_MIN,
  STUDIO_STYLE_LABEL,
  STUDIO_STYLES,
  type StudioEffects,
  type StudioStyleKey,
} from '../../domain/style.js';
import { drawStyleSwatch, type StudioStyleEngine } from '../render/photo-style.js';
import { useStyleEngine } from '../use-style-engine.js';
import { NO_PHOTO_EDIT, type StudioPhotoEdit } from '../view/work.js';
import { buttonClass } from './controls.js';
import { groupTextClass } from './group-card.js';

/*
 * The basic image tools (PRINT-STUDIO-PLAN decision 9): framing a photo in its
 * cell, and cropping, flipping, lighting and styling the photo itself (styles
 * and sharpness since #280).
 *
 * Deliberately basic. Retouching, backgrounds and text are done in other
 * software, by the operator's decision — these are what a counter needs to fix
 * a photo that is slightly dark or slightly off-centre.
 */

function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format = String,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-0.5">
      <div className="flex items-center justify-between text-xs">
        <label htmlFor={id} className="font-medium text-muted-foreground">
          {label}
        </label>
        <span className="tabular-nums text-muted-foreground">{format(value)}</span>
      </div>
      <input
        id={id}
        type="range"
        className="w-full accent-primary"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  );
}

const signed = (value: number) => (value > 0 ? `+${value}` : String(value));
const percent = (value: number) => `${Math.round(value * 100)}%`;

/**
 * What was done to THE PHOTO: its crop, flips and lighting — the Image
 * group's "Every cell with this photo" (#245). Every cell holding this photo
 * follows: fixing a dark photo once fixes all eight copies of it.
 *
 * ⚠ THE ORIGINAL FILE IS NEVER CHANGED. These are settings, applied when the
 * sheet is drawn.
 *
 * The lighting most photos need (brightness, contrast, warmth) is open; the
 * colour, the style and the trim, needed less, are each a press away.
 */
export function PhotoAdjustments({
  name,
  edit,
  preview,
  onChange,
}: {
  name: string;
  edit: StudioPhotoEdit;
  /** The photo's small copy, for the style swatches. */
  preview: ImageBitmap;
  onChange: (edit: StudioPhotoEdit) => void;
}) {
  const light = (patch: Partial<StudioLighting>) => onChange({ ...edit, lighting: { ...edit.lighting, ...patch } });
  const effect = (patch: Partial<StudioEffects>) => onChange({ ...edit, effects: { ...edit.effects, ...patch } });
  const changed = isEdited(edit);
  const [open, setOpen] = useState<'colour' | 'style' | 'trim' | null>(null);
  const [styleError, setStyleError] = useState<string | null>(null);
  // Fabric loads when the styles are first opened, so the swatches can show each look (#280).
  const engine = useStyleEngine(open === 'style', setStyleError);
  const partId = useId();
  const toggle = (which: 'colour' | 'style' | 'trim') => setOpen(open === which ? null : which);

  return (
    <fieldset
      aria-labelledby={partId}
      className="m-0 flex min-w-0 flex-col gap-2.5 border-0 border-t border-border p-0 pt-3"
    >
      <div className="flex items-center justify-between gap-2">
        <p id={partId} className={cn('min-w-0 truncate text-xs font-medium', groupTextClass('image'))} title={name}>
          Every cell with this photo
        </p>
        {changed ? (
          <button
            type="button"
            className={cn(buttonClass('ghost', 'sm'), 'h-7')}
            title={`Undo every change to ${name}`}
            onClick={() => onChange(NO_PHOTO_EDIT)}
          >
            <RotateCcw aria-hidden="true" className="size-3.5" />
            Reset photo
          </button>
        ) : null}
      </div>

      <Slider
        label="Brightness"
        min={-100}
        max={100}
        value={edit.lighting.brightness}
        format={signed}
        onChange={(brightness) => light({ brightness })}
      />
      <Slider
        label="Contrast"
        min={-100}
        max={100}
        value={edit.lighting.contrast}
        format={signed}
        onChange={(contrast) => light({ contrast })}
      />
      <Slider
        label="Warmth"
        min={-100}
        max={100}
        value={edit.lighting.warmth}
        format={signed}
        onChange={(warmth) => light({ warmth })}
      />

      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          aria-expanded={open === 'colour'}
          className={buttonClass(open === 'colour' ? 'primary' : 'secondary', 'sm')}
          onClick={() => toggle('colour')}
        >
          Colour
          <ChevronDown aria-hidden="true" className={cn('size-3.5', open === 'colour' ? 'rotate-180' : null)} />
        </button>
        <button
          type="button"
          aria-expanded={open === 'style'}
          className={buttonClass(open === 'style' ? 'primary' : 'secondary', 'sm')}
          onClick={() => toggle('style')}
        >
          Style
          <ChevronDown aria-hidden="true" className={cn('size-3.5', open === 'style' ? 'rotate-180' : null)} />
        </button>
        <button
          type="button"
          aria-expanded={open === 'trim'}
          className={buttonClass(open === 'trim' ? 'primary' : 'secondary', 'sm')}
          onClick={() => toggle('trim')}
        >
          Trim
          <ChevronDown aria-hidden="true" className={cn('size-3.5', open === 'trim' ? 'rotate-180' : null)} />
        </button>
      </div>
      {open === 'colour' ? (
        <div className="flex flex-col gap-2.5 rounded-lg bg-muted/40 p-2.5">
          <Slider
            label="Colour"
            min={-100}
            max={100}
            value={edit.lighting.saturation}
            format={signed}
            onChange={(saturation) => light({ saturation })}
          />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={edit.lighting.grayscale}
              onChange={(event) => light({ grayscale: event.target.checked })}
            />
            Black and white
          </label>
        </div>
      ) : null}
      {open === 'style' ? (
        <div className="flex flex-col gap-2.5 rounded-lg bg-muted/40 p-2.5">
          <StylePicker
            preview={preview}
            lighting={edit.lighting}
            engine={engine}
            value={edit.effects.style}
            onPick={(style) => effect({ style })}
          />
          {styleError ? (
            <p role="alert" className="text-xs text-destructive">
              {styleError}
            </p>
          ) : null}
          {edit.effects.style === 'none' ? null : (
            <Slider
              label="Strength"
              min={STUDIO_STRENGTH_MIN}
              max={STUDIO_STRENGTH_MAX}
              value={edit.effects.strength}
              format={(value) => `${value}%`}
              onChange={(strength) => effect({ strength })}
            />
          )}
          <Slider
            label="Sharpness"
            min={STUDIO_SHARPNESS_MIN}
            max={STUDIO_SHARPNESS_MAX}
            value={edit.effects.sharpness}
            format={sharpnessLabel}
            onChange={(sharpness) => effect({ sharpness })}
          />
          <p className="text-xs text-muted-foreground">
            Left softens, right sharpens. Sized on paper, so it prints as seen.
          </p>
        </div>
      ) : null}
      {open === 'trim' ? (
        <div className="rounded-lg bg-muted/40 p-2.5">
          <CropSliders crop={edit.crop} onChange={(crop) => onChange({ ...edit, crop })} />
        </div>
      ) : null}

      {/* The photo's own flips, in every cell: the Cell group's mirror is this cell's alone. */}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          aria-pressed={edit.flipH}
          className={cn(buttonClass(edit.flipH ? 'primary' : 'secondary', 'sm'), 'min-w-0 px-2')}
          onClick={() => onChange({ ...edit, flipH: !edit.flipH })}
        >
          <FlipHorizontal2 aria-hidden="true" className="size-3.5" />
          <span className="truncate">Flip sideways</span>
        </button>
        <button
          type="button"
          aria-pressed={edit.flipV}
          className={cn(buttonClass(edit.flipV ? 'primary' : 'secondary', 'sm'), 'min-w-0 px-2')}
          onClick={() => onChange({ ...edit, flipV: !edit.flipV })}
        >
          <FlipVertical2 aria-hidden="true" className="size-3.5" />
          <span className="truncate">Flip upside down</span>
        </button>
      </div>
    </fieldset>
  );
}

/** The most that can be trimmed from one side: 45%, so two opposite sides always leave something. */
const TRIM_MAX = 0.45;

/**
 * Cropping, as how much to trim from each side. Four sliders rather than a box
 * dragged over the photo: it is exact, it works in a panel of any width, and
 * the preview on the sheet shows the effect as it is moved.
 */
function CropSliders({ crop, onChange }: { crop: StudioCrop; onChange: (crop: StudioCrop) => void }) {
  const left = crop.x;
  const top = crop.y;
  const right = 1 - crop.x - crop.width;
  const bottom = 1 - crop.y - crop.height;
  const set = (next: { left?: number; top?: number; right?: number; bottom?: number }) => {
    const l = next.left ?? left;
    const t = next.top ?? top;
    const r = next.right ?? right;
    const b = next.bottom ?? bottom;
    onChange({ x: l, y: t, width: 1 - l - r, height: 1 - t - b });
  };
  return (
    <fieldset className="flex flex-col gap-1.5 border-t border-border pt-2.5">
      <legend className="sr-only">Crop</legend>
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold">Crop</span>
        {isFullCrop(crop) ? null : (
          <button
            type="button"
            className={cn(buttonClass('ghost', 'sm'), 'h-6 px-1.5')}
            onClick={() => onChange(FULL_CROP)}
          >
            Whole photo
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-1">
        <Slider
          label="Trim left"
          min={0}
          max={TRIM_MAX}
          step={0.01}
          value={left}
          format={percent}
          onChange={(value) => set({ left: value })}
        />
        <Slider
          label="Trim right"
          min={0}
          max={TRIM_MAX}
          step={0.01}
          value={right}
          format={percent}
          onChange={(value) => set({ right: value })}
        />
        <Slider
          label="Trim top"
          min={0}
          max={TRIM_MAX}
          step={0.01}
          value={top}
          format={percent}
          onChange={(value) => set({ top: value })}
        />
        <Slider
          label="Trim bottom"
          min={0}
          max={TRIM_MAX}
          step={0.01}
          value={bottom}
          format={percent}
          onChange={(value) => set({ bottom: value })}
        />
      </div>
    </fieldset>
  );
}

function isFullCrop(crop: StudioCrop): boolean {
  return crop.x === 0 && crop.y === 0 && crop.width === 1 && crop.height === 1;
}

/** Whether an edit is the untouched one — used to mark an edited photo in the tray. */
export function isEdited(edit: StudioPhotoEdit | undefined): boolean {
  if (!edit) return false;
  return (
    !isNeutralLighting(edit.lighting) ||
    !isNeutralEffects(edit.effects) ||
    edit.flipH ||
    edit.flipV ||
    !isFullCrop(edit.crop)
  );
}

/** Sharpness as the slider shows it: which way, and how far. */
function sharpnessLabel(value: number): string {
  if (value < 0) return `${-value} softer`;
  if (value > 0) return `${value} sharper`;
  return 'As taken';
}

/**
 * The styles as a grid of this photo in each (#280). One press chooses; the
 * chosen one is outlined and pressed. Every swatch is a real button with the
 * style's name, so the grid reads as a list to a screen reader.
 */
function StylePicker({
  preview,
  lighting,
  engine,
  value,
  onPick,
}: {
  preview: ImageBitmap;
  lighting: StudioLighting;
  engine: StudioStyleEngine | null;
  value: StudioStyleKey;
  onPick: (style: StudioStyleKey) => void;
}) {
  return (
    <fieldset className="m-0 grid min-w-0 grid-cols-[repeat(auto-fill,minmax(4.75rem,1fr))] gap-1.5 border-0 p-0">
      <legend className="sr-only">Style</legend>
      {STUDIO_STYLES.map((style) => (
        <button
          key={style}
          type="button"
          aria-pressed={value === style}
          title={STUDIO_STYLE_LABEL[style]}
          className={cn(
            'flex min-w-0 flex-col items-center justify-start gap-1 rounded-md border p-1 text-[11px] leading-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            value === style ? 'border-primary bg-primary/10 font-medium' : 'border-transparent hover:bg-muted',
          )}
          onClick={() => onPick(style)}
        >
          <StyleSwatch preview={preview} lighting={lighting} engine={engine} style={style} />
          <span className="w-full text-center">{STUDIO_STYLE_LABEL[style]}</span>
        </button>
      ))}
    </fieldset>
  );
}

function StyleSwatch({
  preview,
  lighting,
  engine,
  style,
}: {
  preview: ImageBitmap;
  lighting: StudioLighting;
  engine: StudioStyleEngine | null;
  style: StudioStyleKey;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (canvas.current) drawStyleSwatch(canvas.current, preview, lighting, style, engine);
  }, [preview, lighting, style, engine]);
  // No label of its own: the button around it is named by the style's name beneath.
  return <canvas ref={canvas} className="aspect-square w-full rounded-sm" />;
}
