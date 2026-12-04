import {
  largestMatSide,
  type StudioMatSelection,
  type StudioMatSide,
  type StudioMatStyle,
  type StudioMatted,
} from '../../domain/mat.js';
import { STUDIO_CELL_MIN } from '../../domain/sizes.js';
import { lengthText, type StudioUnit } from './lengths.js';

/**
 * The inner border's panel, as rules (#277): what it says folded, how wide a
 * side may be over the selected cells, and why a width was refused.
 */

export const STUDIO_MAT_STYLE_LABELS: Record<StudioMatStyle, string> = {
  solid: 'Solid',
  dashed: 'Dashed',
  dotted: 'Dotted',
  double: 'Double',
};

/** Which width a field sets: one side, or every side at once. */
export type StudioMatWidthTarget = StudioMatSide | 'all';

const SIDE_NAMES: Record<StudioMatSide, string> = {
  top: 'the top',
  right: 'the right',
  bottom: 'the bottom',
  left: 'the left',
};

/**
 * The widest a width may be over every selected cell, with each cell's other
 * sides as they are: the smallest of their answers, so the one width fits all
 * of them. For every side at once, half of what each cell has beyond the
 * smallest photo, across and down.
 */
export function matWidthLimit(cells: readonly StudioMatted[], target: StudioMatWidthTarget): number {
  if (cells.length === 0) return 0;
  const limits = cells.map((cell) => {
    if (target !== 'all') return largestMatSide(cell, target);
    const room = Math.min(cell.width, cell.height) - STUDIO_CELL_MIN;
    // Whole units, rounded down: a half unit more would leave the photo a unit short.
    return Math.max(Math.floor(room / 2), 0);
  });
  return Math.min(...limits);
}

/**
 * Why a width was refused, with the largest that fits, in the editor's unit:
 * "That leaves the photo too little room: the left can be at most 15 mm in
 * this cell." Several
 * cells: the most for all of them.
 */
export function matTooWideMessage(
  cells: readonly StudioMatted[],
  target: StudioMatWidthTarget,
  unit: StudioUnit,
): string {
  const most = `${lengthText(matWidthLimit(cells, target), unit)} ${unit}`;
  const where = cells.length > 1 ? 'for every selected cell' : 'in this cell';
  const what = target === 'all' ? 'each side' : SIDE_NAMES[target];
  return `That leaves the photo too little room: ${what} can be at most ${most} ${where}.`;
}

/** Whether the four widths start linked (one field for all): they are, and they are the same. */
export function matWidthsLinked(selection: StudioMatSelection): boolean {
  const { top } = selection;
  return top !== 'mixed' && selection.right === top && selection.bottom === top && selection.left === top;
}

/**
 * The inner border in a few words, for the folded row: "None", "3 mm, solid",
 * "3 / 3 / 10 / 3 mm, double" (top, right, bottom, left), or "Mixed".
 */
export function matSummary(selection: StudioMatSelection, unit: StudioUnit): string {
  const sides = [selection.top, selection.right, selection.bottom, selection.left];
  if (sides.some((side) => side === 'mixed')) return 'Mixed';
  const widths = sides as number[];
  if (widths.every((width) => width === 0)) return 'None';
  const style = selection.style === 'mixed' ? 'mixed styles' : STUDIO_MAT_STYLE_LABELS[selection.style].toLowerCase();
  if (matWidthsLinked(selection)) return `${lengthText(widths[0] ?? 0, unit)} ${unit}, ${style}`;
  return `${widths.map((width) => lengthText(width, unit)).join(' / ')} ${unit}, ${style}`;
}
