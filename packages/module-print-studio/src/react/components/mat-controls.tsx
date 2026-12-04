'use client';

import { cn } from '@kwtech/web-ui/react';
import { Link2, Link2Off } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import {
  matSelection,
  STUDIO_MAT_COLOR_PATTERN,
  STUDIO_MAT_SIDES,
  STUDIO_MAT_STYLES,
  STUDIO_MAT_SWATCHES,
  type StudioMat,
  type StudioMatSide,
  type StudioMatted,
} from '../../domain/mat.js';
import { STUDIO_PAPER_MAX } from '../../domain/papers.js';
import type { StudioRefusal } from '../../types.js';
import { lengthText, parseLength, type StudioUnit } from '../view/lengths.js';
import {
  matTooWideMessage,
  matWidthsLinked,
  STUDIO_MAT_STYLE_LABELS,
  type StudioMatWidthTarget,
} from '../view/mat-control.js';
import { INPUT_CLASS } from './controls.js';

const SIDE_LABELS: Record<StudioMatSide, string> = { top: 'Top', right: 'Right', bottom: 'Bottom', left: 'Left' };

const SWATCH_NAMES: Record<(typeof STUDIO_MAT_SWATCHES)[number], string> = {
  '#ffffff': 'White',
  '#000000': 'Black',
  '#f5f0e1': 'Cream',
  '#9ca3af': 'Grey',
};

/**
 * A change to the selected cells' inner border: the patch, the undo step's
 * name, and a gesture joining a colour being dragged into one step. Null when
 * it was made; the refusal when the domain refused it, so the panel can say why.
 */
export type StudioMatChange = (patch: Partial<StudioMat>, label: string, gesture?: string) => StudioRefusal | null;

/**
 * The inner border of the selected cells (#277): a band between each cell's
 * edge and its photo, like the white edge of an instant photo. Each side's
 * width (or all four at once), the colour and the style.
 *
 * ⚠ SEVERAL CELLS SHOW WHAT THEY SHARE. A setting they differ on reads
 * "Mixed" and is left as each cell has it until it is changed here; changing
 * it sets it on all of them, as one undo step.
 */
export function MatControls({
  cells,
  unit,
  onChange,
}: {
  /** The selected cells, as they are now. */
  cells: readonly StudioMatted[];
  unit: StudioUnit;
  onChange: StudioMatChange;
}) {
  const selection = matSelection(cells);
  const [linked, setLinked] = useState(() => matWidthsLinked(selection));
  const [problem, setProblem] = useState<string | null>(null);
  const colorId = useId();
  const hexId = useId();
  // Another selection: start from what it holds, and forget a refusal about the last one.
  const selectionKey = cells.map((cell) => `${cell.x}:${cell.y}`).join(',');
  // biome-ignore lint/correctness/useExhaustiveDependencies: only a new selection resets the panel, not each edit.
  useEffect(() => {
    setLinked(matWidthsLinked(matSelection(cells)));
    setProblem(null);
  }, [selectionKey]);

  function setWidth(target: StudioMatWidthTarget, width: number) {
    const patch: Partial<StudioMat> =
      target === 'all' ? { top: width, right: width, bottom: width, left: width } : { [target]: width };
    const refused = onChange(patch, 'inner border');
    setProblem(refused === 'mat_too_wide' ? matTooWideMessage(cells, target, unit) : null);
  }

  function setColor(color: string, gesture?: string) {
    onChange({ color }, 'inner border colour', gesture);
    setProblem(null);
  }

  const style = selection.style;
  const allWidth = linked && selection.top !== 'mixed' ? selection.top : 'mixed';
  const color = selection.color;
  const anyWidth = [selection.top, selection.right, selection.bottom, selection.left].some(
    (width) => width === 'mixed' || width > 0,
  );

  return (
    <section aria-label="Inner border" className="flex flex-col gap-2.5">
      <p className="text-xs text-muted-foreground">
        A band inside the cell, between its edge and the photo, like the white edge of an instant photo. The photo fills
        what is left.
      </p>
      <div className="flex items-end gap-2">
        {linked ? (
          <div className="min-w-0 flex-1">
            <MatWidthField
              label="Every side"
              unit={unit}
              value={allWidth}
              onCommit={(width) => setWidth('all', width)}
            />
          </div>
        ) : (
          <div className="grid min-w-0 flex-1 grid-cols-2 gap-2">
            {STUDIO_MAT_SIDES.map((side) => (
              <MatWidthField
                key={side}
                label={SIDE_LABELS[side]}
                unit={unit}
                value={selection[side]}
                onCommit={(width) => setWidth(side, width)}
              />
            ))}
          </div>
        )}
        <button
          type="button"
          aria-pressed={linked}
          aria-label={linked ? 'Set each side on its own' : 'Set every side at once'}
          title={linked ? 'Set each side on its own' : 'Set every side at once'}
          className={cn(
            'inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-border text-muted-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            linked ? 'bg-accent text-foreground' : null,
          )}
          onClick={() => setLinked(!linked)}
        >
          {linked ? (
            <Link2 aria-hidden="true" className="size-4" />
          ) : (
            <Link2Off aria-hidden="true" className="size-4" />
          )}
        </button>
      </div>
      {problem ? (
        <p role="alert" className="text-xs text-destructive">
          {problem}
        </p>
      ) : null}

      <fieldset className="flex flex-col gap-1">
        <legend className="text-xs font-medium text-muted-foreground">
          Colour{color === 'mixed' ? ' — mixed' : ''}
        </legend>
        <div className="flex items-center gap-1.5">
          {STUDIO_MAT_SWATCHES.map((swatch) => (
            <button
              key={swatch}
              type="button"
              aria-pressed={swatch === color}
              aria-label={SWATCH_NAMES[swatch]}
              title={SWATCH_NAMES[swatch]}
              className={cn(
                'size-6 shrink-0 rounded-full border border-border shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                swatch === color ? 'ring-2 ring-primary ring-offset-1 ring-offset-background' : null,
              )}
              style={{ backgroundColor: swatch }}
              onClick={() => setColor(swatch)}
            />
          ))}
          <label
            htmlFor={colorId}
            title="Another colour"
            className="relative size-6 shrink-0 cursor-pointer overflow-hidden rounded-full border border-border shadow-xs"
            style={{
              background:
                color !== 'mixed' && !(STUDIO_MAT_SWATCHES as readonly string[]).includes(color)
                  ? color
                  : 'conic-gradient(#ef4444, #eab308, #22c55e, #06b6d4, #3b82f6, #a855f7, #ef4444)',
            }}
          >
            <span className="sr-only">Another colour</span>
            <input
              id={colorId}
              type="color"
              className="absolute inset-0 size-full cursor-pointer opacity-0"
              value={color === 'mixed' ? '#ffffff' : color}
              // A drag across the picker is one undo step, however many colours it passes.
              onChange={(event) => setColor(event.target.value.toLowerCase(), `mat-color:${selectionKey}`)}
            />
          </label>
          <label htmlFor={hexId} className="sr-only">
            Colour as a hex code
          </label>
          <HexField id={hexId} value={color} onCommit={(hex) => setColor(hex)} />
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-1">
        <legend className="text-xs font-medium text-muted-foreground">
          Style{style === 'mixed' ? ' — mixed' : ''}
        </legend>
        <div className="inline-flex w-fit rounded-lg border border-border bg-background p-0.5">
          {STUDIO_MAT_STYLES.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={option === style}
              className={cn(
                'h-7 rounded-md px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                option === style ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent',
              )}
              onClick={() => {
                onChange({ style: option }, 'inner border style');
                setProblem(null);
              }}
            >
              {STUDIO_MAT_STYLE_LABELS[option]}
            </button>
          ))}
        </div>
      </fieldset>
      {style !== 'solid' ? (
        <p className="text-xs text-muted-foreground">
          The gaps in a dashed, dotted or double border show the paper — on white paper, a white border in these styles
          cannot be seen.
        </p>
      ) : null}
      {anyWidth ? null : (
        <p className="text-xs text-muted-foreground">
          No inner border yet: give it a width and the photo moves in from the edge.
        </p>
      )}
    </section>
  );
}

/**
 * One width, typed in the editor's unit. Holds its own text while typed, like
 * the cell's own length fields; "Mixed" when the selected cells differ, until
 * a width is typed.
 */
function MatWidthField({
  label,
  unit,
  value,
  onCommit,
}: {
  label: string;
  unit: StudioUnit;
  value: number | 'mixed';
  onCommit: (value: number) => void;
}) {
  const id = useId();
  const shown = value === 'mixed' ? '' : lengthText(value, unit);
  const [text, setText] = useState(shown);
  const [bad, setBad] = useState(false);
  useEffect(() => {
    setText(shown);
    setBad(false);
  }, [shown]);

  function commit() {
    if (text.trim() === '' && value === 'mixed') return;
    const parsed = parseLength(text, unit);
    if (parsed === null || parsed < 0 || parsed > STUDIO_PAPER_MAX) {
      setBad(true);
      return;
    }
    setBad(false);
    if (parsed !== value) onCommit(parsed);
    else setText(shown);
  }

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-xs font-medium text-muted-foreground">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          inputMode="decimal"
          placeholder={value === 'mixed' ? 'Mixed' : undefined}
          aria-invalid={bad ? true : undefined}
          className={cn(INPUT_CLASS, 'h-9 pr-8', bad ? 'border-destructive' : null)}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') commit();
          }}
        />
        <span className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-xs text-muted-foreground">
          {unit}
        </span>
      </div>
    </div>
  );
}

/** The colour typed as `#rrggbb`. A `#` is added when left out; anything else is marked, not sent. */
function HexField({ id, value, onCommit }: { id: string; value: string | 'mixed'; onCommit: (hex: string) => void }) {
  const shown = value === 'mixed' ? '' : value;
  const [text, setText] = useState(shown);
  const [bad, setBad] = useState(false);
  useEffect(() => {
    setText(shown);
    setBad(false);
  }, [shown]);

  function commit() {
    const typed = text.trim().toLowerCase();
    if (typed === '' && value === 'mixed') return;
    const hex = typed.startsWith('#') ? typed : `#${typed}`;
    if (!STUDIO_MAT_COLOR_PATTERN.test(hex)) {
      setBad(true);
      return;
    }
    setBad(false);
    if (hex !== value) onCommit(hex);
    else setText(shown);
  }

  return (
    <input
      id={id}
      spellCheck={false}
      placeholder={value === 'mixed' ? 'Mixed' : '#ffffff'}
      aria-invalid={bad ? true : undefined}
      className={cn(INPUT_CLASS, 'h-8 w-24 font-mono text-xs', bad ? 'border-destructive' : null)}
      value={text}
      onChange={(event) => setText(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') commit();
      }}
    />
  );
}
