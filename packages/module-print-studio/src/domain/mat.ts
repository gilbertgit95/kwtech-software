import type { StudioRefusal } from '../types.js';
import { STUDIO_PAPER_MAX } from './papers.js';
import { STUDIO_CELL_MIN } from './sizes.js';
import { isWholeNumber } from './units.js';

/**
 * A cell's inner border (#277): a band of colour inside the cell, between its
 * edge and its photo, like the white edge of an instant photo. The photo fills
 * what is left inside it (`photoArea`).
 *
 * Going inwards, a cell with one prints: the cut guide on the cell's edge (the
 * layout's `guides`, as before), the band, the guide again around the photo,
 * and the photo. The second guide follows the layout's guide settings, so a
 * layout without guides shows the band and the photo only.
 *
 * ⚠ NOT THE LAYOUT'S BORDER. That one is a line to cut along, the same for
 * every cell (`StudioBorder`). This one is part of the picture, and each cell
 * has its own.
 *
 * ⚠ ABSENT MEANS NONE. A cell saved before there were inner borders has none,
 * and a border with every side at 0 is stored as absent (`readCellMat`), so
 * the two never differ in a row. Widths are whole hundredths of a millimetre
 * (`units.ts`), and they stay millimetres when a percent layout goes on
 * another paper: a 3 mm white edge is 3 mm on any paper.
 */
export interface StudioMat {
  top: number;
  right: number;
  bottom: number;
  left: number;
  /** The band's colour, `#rrggbb` in lower case. */
  color: string;
  style: StudioMatStyle;
}

/**
 * How the band is drawn.
 *
 *   solid  — the whole band in its colour.
 *   dashed — dashes along each side, the paper showing between them.
 *   dotted — square dots, as wide as the side, the paper between them.
 *   double — two bands a third of the width each, at its outer and inner
 *            edges, with paper between: a frame with a fillet.
 */
export type StudioMatStyle = 'solid' | 'dashed' | 'dotted' | 'double';

export const STUDIO_MAT_STYLES = ['solid', 'dashed', 'dotted', 'double'] as const satisfies readonly StudioMatStyle[];

export type StudioMatSide = 'top' | 'right' | 'bottom' | 'left';

export const STUDIO_MAT_SIDES = ['top', 'right', 'bottom', 'left'] as const satisfies readonly StudioMatSide[];

/** The colour is written like a text's ink, so one colour field reads both. */
export const STUDIO_MAT_COLOR_PATTERN = /^#[0-9a-f]{6}$/u;

/** The quick colours beside the picker: what a framed print is usually given. */
export const STUDIO_MAT_SWATCHES = ['#ffffff', '#000000', '#f5f0e1', '#9ca3af'] as const;

/** The shortest dash of a dashed inner border, in units: 1.5 mm, the same floor as the layout's dashed border. */
export const STUDIO_MAT_MIN_DASH = 150;

/** A cell with no inner border of its own: none at all, white and solid when one is given widths. */
export const DEFAULT_MAT: StudioMat = { top: 0, right: 0, bottom: 0, left: 0, color: '#ffffff', style: 'solid' };

/** The shape these functions read: a cell, or anything placed like one. */
export interface StudioMatted {
  x: number;
  y: number;
  width: number;
  height: number;
  mat?: StudioMat;
}

/** A cell's inner border, its own or the default (none). */
export function matOf(cell: Pick<StudioMatted, 'mat'>): StudioMat {
  return cell.mat ?? DEFAULT_MAT;
}

/** Whether an inner border draws anything: some side is wider than 0. */
export function hasMat(mat: StudioMat | undefined): mat is StudioMat {
  return mat !== undefined && (mat.top > 0 || mat.right > 0 || mat.bottom > 0 || mat.left > 0);
}

/**
 * The part of a cell its photo fills: the cell, less its inner border, in the
 * cell's own coordinates (a cell on the sheet gives a rectangle on the sheet).
 * The whole cell when it has none.
 */
export function photoArea<T extends StudioMatted>(cell: T): { x: number; y: number; width: number; height: number } {
  const mat = cell.mat;
  if (!hasMat(mat)) return { x: cell.x, y: cell.y, width: cell.width, height: cell.height };
  return {
    x: cell.x + mat.left,
    y: cell.y + mat.top,
    width: cell.width - mat.left - mat.right,
    height: cell.height - mat.top - mat.bottom,
  };
}

/** A cell as its photo sees it: the same cell, sized to its photo area (`photoArea`). */
export function photoCell<T extends StudioMatted>(cell: T): T {
  if (!hasMat(cell.mat)) return cell;
  return { ...cell, ...photoArea(cell) };
}

/**
 * Whether the inner border leaves room for a photo: what is left inside is at
 * least the smallest cell (`STUDIO_CELL_MIN`), across and down. The same rule
 * as a cell's own size, so a photo is never given less room than a cell may
 * have.
 */
export function checkMat(cell: StudioMatted): StudioRefusal | null {
  if (!hasMat(cell.mat)) return null;
  const inside = photoArea(cell);
  if (inside.width < STUDIO_CELL_MIN || inside.height < STUDIO_CELL_MIN) return 'mat_too_wide';
  return null;
}

/**
 * The widest one side of a cell's inner border may be, with the opposite side
 * as it is: what the editor says when a width is refused ("left and right
 * together can be at most…"). Never under 0.
 */
export function largestMatSide(cell: StudioMatted, side: StudioMatSide): number {
  const mat = matOf(cell);
  const across = side === 'left' || side === 'right';
  const length = across ? cell.width : cell.height;
  const opposite = mat[OPPOSITE[side]];
  return Math.max(length - opposite - STUDIO_CELL_MIN, 0);
}

const OPPOSITE: Record<StudioMatSide, StudioMatSide> = { top: 'bottom', right: 'left', bottom: 'top', left: 'right' };

/**
 * A change to the inner border of several cells: only what the patch names,
 * each cell keeping the rest of its own. ONE answer for all of them: when any
 * would be left too small for its photo, none changes and the refusal says so
 * (a group is never half changed).
 *
 * A border left with every side at 0 is taken off the cell, so an emptied
 * border and no border are one state.
 */
export function withMats<T extends StudioMatted>(
  cells: readonly T[],
  indexes: readonly number[],
  patch: Partial<StudioMat>,
): { cells: T[] } | { refused: StudioRefusal } {
  const changing = new Set(indexes);
  if (!cells.some((_cell, at) => changing.has(at))) return { refused: 'invalid_spec' };
  const next: T[] = [];
  for (const [at, cell] of cells.entries()) {
    if (!changing.has(at)) {
      next.push(cell);
      continue;
    }
    const mat = readMat({ ...matOf(cell), ...patch });
    if (!mat) return { refused: 'invalid_spec' };
    const changed = withMat(cell, mat);
    const refusal = checkMat(changed);
    if (refusal) return { refused: refusal };
    next.push(changed);
  }
  return { cells: next };
}

/** A cell with this inner border, or without one when it draws nothing. Keeps a colour or style only with a width. */
function withMat<T extends StudioMatted>(cell: T, mat: StudioMat): T {
  if (hasMat(mat)) return { ...cell, mat };
  const { mat: _dropped, ...rest } = cell;
  return rest as T;
}

/**
 * An inner border turned a quarter with its cell, the way `rotateCell` turns
 * it (clockwise, the width and height trading places): what was on the left
 * is now on top. A wider bottom edge, as on an instant photo, stays at the
 * bottom of the picture as the person sees it turn.
 */
export function turnMat(mat: StudioMat): StudioMat {
  return { ...mat, top: mat.left, right: mat.top, bottom: mat.right, left: mat.bottom };
}

/**
 * What the selected cells hold for each setting: the value they share, or
 * `mixed` when they differ. The editor shows "Mixed" in that field and leaves
 * each cell's own until it is changed.
 */
export type StudioMatSelection = { [K in keyof StudioMat]: StudioMat[K] | 'mixed' };

export function matSelection(cells: readonly Pick<StudioMatted, 'mat'>[]): StudioMatSelection {
  const mats = cells.map(matOf);
  const first = mats[0] ?? DEFAULT_MAT;
  const shared = <K extends keyof StudioMat>(key: K): StudioMat[K] | 'mixed' =>
    mats.every((mat) => mat[key] === first[key]) ? first[key] : 'mixed';
  return {
    top: shared('top'),
    right: shared('right'),
    bottom: shared('bottom'),
    left: shared('left'),
    color: shared('color'),
    style: shared('style'),
  };
}

/**
 * An inner border as it arrives (JSON from a client, a row read back): a clean
 * one, or null when it is not one. Widths are whole, not negative, and no
 * longer than the largest paper; whether they fit their cell is `checkMat`.
 */
export function readMat(value: unknown): StudioMat | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const { top, right, bottom, left, color, style } = value as Record<string, unknown>;
  if (!isMatWidth(top) || !isMatWidth(right) || !isMatWidth(bottom) || !isMatWidth(left)) return null;
  const ink = typeof color === 'string' ? color.toLowerCase() : null;
  if (ink === null || !STUDIO_MAT_COLOR_PATTERN.test(ink)) return null;
  if (!(STUDIO_MAT_STYLES as readonly unknown[]).includes(style)) return null;
  return { top, right, bottom, left, color: ink, style: style as StudioMatStyle };
}

/**
 * A cell's `mat` as `prepareLayoutSpec` reads it: `undefined` for none (absent,
 * null, or every side 0), the border, or null when it is not one, which
 * refuses the spec.
 */
export function readCellMat(value: unknown): StudioMat | undefined | null {
  if (value === undefined || value === null) return undefined;
  const mat = readMat(value);
  if (!mat) return null;
  return hasMat(mat) ? mat : undefined;
}

function isMatWidth(value: unknown): value is number {
  return isWholeNumber(value) && value >= 0 && value <= STUDIO_PAPER_MAX;
}

/**
 * One stroke of an inner border: a straight line from (x1, y1) to (x2, y2),
 * `width` thick, centred on that line, solid or broken. In the units the
 * rectangles were given in: the editor draws in hundredths of a millimetre,
 * the sheet's canvas in pixels.
 */
export interface StudioMatStroke {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  /** The dash and the gap after it, along the line; null for an unbroken line. */
  dash: readonly [number, number] | null;
}

/**
 * The strokes that draw an inner border: the band between a cell's rectangle
 * (`outer`) and its photo's (`inner`), in one style. `minDash` is the shortest
 * a dash may be, in the same units (1.5 mm), or a thin side's dashes read as
 * dots.
 *
 * ⚠ TAKES BOTH RECTANGLES, NOT THE WIDTHS. The canvas rounds each rectangle to
 * whole pixels edge by edge; drawing the band from those same numbers leaves
 * no hairline of paper between the band and the photo.
 *
 * ⚠ THE BAND IS ITS FOUR SIDES, EACH ITS OWN WIDTH, and they tile it without
 * overlapping: two strokes over one corner would break a dashed side's
 * rhythm. So the top and bottom run the whole width, corners included, and
 * the left and right run only between them. With butt ends nothing is drawn
 * twice.
 *
 * A double border is two such rings, the outer and inner thirds of each side.
 */
export function matStrokes(
  outer: StudioMatRect,
  inner: StudioMatRect,
  style: StudioMatStyle,
  minDash: number,
): StudioMatStroke[] {
  if (style === 'double') {
    return [...ring(outer, inner, 0, 1 / 3, null, minDash), ...ring(outer, inner, 2 / 3, 1, null, minDash)];
  }
  return ring(outer, inner, 0, 1, style, minDash);
}

/** A rectangle, in whatever units the caller draws in. */
export interface StudioMatRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The strokes of the band between `from` and `to` of each side's width (0 is the cell's edge, 1 the photo's). */
function ring(
  cell: StudioMatRect,
  photo: StudioMatRect,
  from: number,
  to: number,
  style: 'solid' | 'dashed' | 'dotted' | null,
  minDash: number,
): StudioMatStroke[] {
  const edges = (rect: StudioMatRect) => ({
    left: rect.x,
    top: rect.y,
    right: rect.x + rect.width,
    bottom: rect.y + rect.height,
  });
  const a = edges(cell);
  const b = edges(photo);
  const at = (share: number) => ({
    left: a.left + (b.left - a.left) * share,
    top: a.top + (b.top - a.top) * share,
    right: a.right + (b.right - a.right) * share,
    bottom: a.bottom + (b.bottom - a.bottom) * share,
  });
  const out = at(from);
  const inside = at(to);
  const strokes: StudioMatStroke[] = [];
  const add = (x1: number, y1: number, x2: number, y2: number, width: number) => {
    if (!(width > 0) || (x1 === x2 && y1 === y2)) return;
    strokes.push({ x1, y1, x2, y2, width, dash: dashFor(style, width, minDash) });
  };
  const top = (out.top + inside.top) / 2;
  const bottom = (out.bottom + inside.bottom) / 2;
  const left = (out.left + inside.left) / 2;
  const right = (out.right + inside.right) / 2;
  add(out.left, top, out.right, top, inside.top - out.top);
  add(out.left, bottom, out.right, bottom, out.bottom - inside.bottom);
  add(left, inside.top, left, inside.bottom, inside.left - out.left);
  add(right, inside.top, right, inside.bottom, out.right - inside.right);
  return strokes;
}

/**
 * The dash of a broken side, from its width: dashes three widths long with
 * gaps of two (never shorter than `minDash`), and dots as long as the side is
 * wide, so they come out square.
 */
function dashFor(
  style: 'solid' | 'dashed' | 'dotted' | null,
  width: number,
  minDash: number,
): readonly [number, number] | null {
  switch (style) {
    case 'dashed': {
      const dash = Math.max(width * 3, minDash);
      return [dash, dash * 0.66];
    }
    case 'dotted':
      return [width, width];
    case 'solid':
    case null:
      return null;
  }
}
