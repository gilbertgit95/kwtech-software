import {
  checkPrintableArea,
  printableArea,
  type StudioLayoutSpec,
  type StudioRect,
  type StudioSize,
} from './layout.js';
import { clampFrame, DEFAULT_FRAME, freeRect, type StudioCrop, type StudioFrame } from './slot-fit.js';
import { mm } from './units.js';

/**
 * A poster: ONE photo printed across many sheets of the same paper, to be
 * trimmed and glued into one picture larger than any sheet (issue #329).
 *
 * ## The poster is one big cell
 *
 * Each sheet prints its PRINTABLE AREA, and the sheets are laid side by side
 * with an overlap. The whole of them is the poster: a rectangle of
 * `posterSize`, which the photo is placed in exactly as a photo is placed in a
 * cell (`StudioFrame`: zoom, move, quarter turns, fine angle, mirror). A sheet
 * is a WINDOW onto that rectangle (`posterTiles`). So every change to the photo
 * is made against the finished poster, and the pieces always join up: there is
 * no per-sheet turn or mirror, which would break the picture at the seams.
 *
 * ## Why an overlap (the operator, 2026-12-13)
 *
 * A printer cannot reach the paper's edge, so sheets butted together leave a
 * white line or need a perfect cut. With an overlap each sheet repeats a strip
 * of its neighbour: the next sheet is cut anywhere inside that strip and laid
 * over it, and a millimetre off does not show.
 *
 * ⚠ THE COVERED STRIPS ARE A SHEET'S RIGHT AND BOTTOM ones. The sheet to the
 * right is laid over the right strip, the sheet below over the bottom strip.
 * Labels and alignment marks go there (`overlapBands`), where the finished
 * poster hides them.
 *
 * Every length is a whole number of hundredths of a millimetre (`units.ts`).
 * Pure: the poster is never saved (print and go), so nothing here is read by
 * the server.
 */

/** What a poster is: the sheet every piece is printed on, how it is divided, and how the pieces join. */
export interface StudioPosterSpec {
  /**
   * The paper, its orientation and its margins: every sheet is the same. A
   * layout spec with NO CELLS, so the paper fields and the renderer of a
   * layout take it as it is.
   */
  page: StudioLayoutSpec;
  rows: number;
  columns: number;
  /** How far each sheet runs under its neighbour, in units. 0 butts them together. */
  overlap: number;
  /** Each sheet's name ("B2") and alignment marks, printed on the strips the next sheets cover. */
  marks: boolean;
}

/** One sheet of a poster: where it sits in the grid, its name, and the window of the poster it prints. */
export interface StudioPosterTile {
  /** Its place in reading order, from 0: the page it is in the result. */
  index: number;
  row: number;
  column: number;
  /** "B2": the row as a letter, the column as a number, as a map is read. */
  label: string;
  /** The part of the poster this sheet prints, in poster coordinates (the poster's top left is 0, 0). */
  window: StudioRect;
}

/** Why a poster cannot be printed as set. A value, never thrown: the screen says it beside the field. */
export type StudioPosterRefusal = 'no_printable_area' | 'invalid_division' | 'too_many_sheets' | 'overlap_too_wide';

/**
 * At most this many rows, and as many columns. Ten letters (A–J) name the
 * rows; ten sheets of A4 across is over two metres, past any wall a shop is
 * asked to cover from one photo.
 */
export const STUDIO_POSTER_SIDE_MAX = 10;

/**
 * At most this many sheets in one poster: the same 50 pages a layout's result
 * may have (`addPage`). Each sheet is a 300 dpi page held in the tab until the
 * PDF is bound, so the cap is memory as much as paper.
 */
export const STUDIO_POSTER_SHEETS_MAX = 50;

/** The overlap a poster starts with: 10 mm, room to glue and to be a little off (the operator, 2026-12-13). */
export const STUDIO_POSTER_OVERLAP_DEFAULT = mm(10);

/** The widest overlap: 5 cm. More is paper printed twice for nothing. */
export const STUDIO_POSTER_OVERLAP_MAX = mm(50);

/**
 * A strip narrower than this has no room for a label, which is then printed
 * small in the sheet's own top left corner instead (`posterLabelPlace`).
 */
export const STUDIO_POSTER_LABEL_BAND_MIN = mm(4);

/** A new poster: 2 × 2 on the given sheet, the default overlap, marks on. */
export function defaultPosterSpec(page: StudioLayoutSpec): StudioPosterSpec {
  return {
    page: { ...page, cells: [], guides: false },
    rows: 2,
    columns: 2,
    overlap: STUDIO_POSTER_OVERLAP_DEFAULT,
    marks: true,
  };
}

/** The size of one piece: the sheet's printable area, which is all a sheet can carry. */
export function posterTileSize(spec: Pick<StudioPosterSpec, 'page'>): StudioSize {
  const area = printableArea(spec.page);
  return { width: area.width, height: area.height };
}

/**
 * The finished poster's size once glued: every piece, less one overlap at
 * each seam. `columns × piece − (columns − 1) × overlap`, and the same down.
 */
export function posterSize(spec: StudioPosterSpec): StudioSize {
  const tile = posterTileSize(spec);
  return {
    width: spec.columns * tile.width - (spec.columns - 1) * spec.overlap,
    height: spec.rows * tile.height - (spec.rows - 1) * spec.overlap,
  };
}

/**
 * Whether the poster can be printed as set, or why not.
 *
 * ⚠ THE OVERLAP MUST LEAVE MORE THAN HALF OF EACH PIECE ITS OWN. At half or
 * more, a sheet's left and right strips would meet, and the sheet beyond its
 * neighbour would cover it entirely.
 */
export function checkPosterSpec(spec: StudioPosterSpec): StudioPosterRefusal | null {
  if (checkPrintableArea(spec.page)) return 'no_printable_area';
  const whole = (value: number) => Number.isInteger(value) && value >= 1 && value <= STUDIO_POSTER_SIDE_MAX;
  if (!whole(spec.rows) || !whole(spec.columns)) return 'invalid_division';
  if (spec.rows * spec.columns > STUDIO_POSTER_SHEETS_MAX) return 'too_many_sheets';
  if (!Number.isInteger(spec.overlap) || spec.overlap < 0 || spec.overlap > STUDIO_POSTER_OVERLAP_MAX) {
    return 'overlap_too_wide';
  }
  const tile = posterTileSize(spec);
  if (spec.overlap * 2 >= Math.min(tile.width, tile.height)) return 'overlap_too_wide';
  return null;
}

/** A refusal as a sentence for the person, naming the limit. */
export function posterRefusalMessage(refusal: StudioPosterRefusal): string {
  switch (refusal) {
    case 'no_printable_area':
      return 'The margins leave no room to print on this paper. Make them smaller.';
    case 'invalid_division':
      return `Rows and columns are each a whole number from 1 to ${STUDIO_POSTER_SIDE_MAX}.`;
    case 'too_many_sheets':
      return `A poster can have at most ${STUDIO_POSTER_SHEETS_MAX} sheets. Use fewer rows or columns, or a bigger paper.`;
    case 'overlap_too_wide':
      return 'The overlap is too wide for this paper. It must be less than half of each piece, and at most 50 mm.';
  }
}

/** "A" for the first row, "B" for the second: a sheet is named as a square on a map is. */
export function posterRowLetter(row: number): string {
  return String.fromCharCode(65 + row);
}

/**
 * Every sheet of the poster, in reading order (left to right, then down): the
 * order they are printed in and the order of the result's pages.
 *
 * A sheet's window starts one piece LESS ONE OVERLAP after the last, so it
 * repeats the last's right (or bottom) strip.
 */
export function posterTiles(spec: StudioPosterSpec): StudioPosterTile[] {
  const tile = posterTileSize(spec);
  const tiles: StudioPosterTile[] = [];
  for (let row = 0; row < spec.rows; row += 1) {
    for (let column = 0; column < spec.columns; column += 1) {
      tiles.push({
        index: row * spec.columns + column,
        row,
        column,
        label: `${posterRowLetter(row)}${column + 1}`,
        window: {
          x: column * (tile.width - spec.overlap),
          y: row * (tile.height - spec.overlap),
          width: tile.width,
          height: tile.height,
        },
      });
    }
  }
  return tiles;
}

/**
 * The strips of one sheet that the next sheets cover, in the sheet's own
 * PRINTABLE-AREA coordinates (its top left is 0, 0): the right one when there
 * is a sheet to its right, the bottom one when there is a sheet below. None
 * on the last column, the last row, or with no overlap.
 */
export function overlapBands(
  spec: StudioPosterSpec,
  tile: Pick<StudioPosterTile, 'row' | 'column'>,
): { right: StudioRect | null; bottom: StudioRect | null } {
  const size = posterTileSize(spec);
  const o = spec.overlap;
  if (o <= 0) return { right: null, bottom: null };
  return {
    right: tile.column < spec.columns - 1 ? { x: size.width - o, y: 0, width: o, height: size.height } : null,
    bottom: tile.row < spec.rows - 1 ? { x: 0, y: size.height - o, width: size.width, height: o } : null,
  };
}

/**
 * Where a sheet's label is printed, in its printable-area coordinates.
 *
 *   bottom strip  — the first choice: it is long, and the sheet below hides it.
 *   right strip   — on the last row, where there is no bottom strip.
 *   corner        — the last sheet, or strips too narrow for a label: small,
 *                   in the top left corner, where it shows on the poster.
 *                   ⚠ That is why the labels can be turned off.
 *
 * `centre` is where the text's middle goes, `room` the strip's width across
 * the text, so the renderer can size the letters to fit.
 */
export function posterLabelPlace(
  spec: StudioPosterSpec,
  tile: Pick<StudioPosterTile, 'row' | 'column'>,
): { kind: 'bottom' | 'right' | 'corner'; centre: { x: number; y: number }; room: number } {
  const bands = overlapBands(spec, tile);
  const wide = (band: StudioRect | null, side: number): band is StudioRect =>
    band !== null && side >= STUDIO_POSTER_LABEL_BAND_MIN;
  // The label sits a third of the way along the strip, away from the corner where two strips cross.
  if (wide(bands.bottom, bands.bottom?.height ?? 0)) {
    const band = bands.bottom;
    return { kind: 'bottom', centre: { x: band.x + band.width / 3, y: band.y + band.height / 2 }, room: band.height };
  }
  if (wide(bands.right, bands.right?.width ?? 0)) {
    const band = bands.right;
    return { kind: 'right', centre: { x: band.x + band.width / 2, y: band.y + band.height / 3 }, room: band.width };
  }
  return {
    kind: 'corner',
    centre: { x: STUDIO_POSTER_LABEL_BAND_MIN, y: STUDIO_POSTER_LABEL_BAND_MIN / 2 },
    room: STUDIO_POSTER_LABEL_BAND_MIN,
  };
}

/** The tiles whose index is in the selection, or every tile when the selection is empty: what a print sends. */
export function posterTilesToPrint(
  tiles: readonly StudioPosterTile[],
  selected: ReadonlySet<number>,
  only: boolean,
): StudioPosterTile[] {
  if (!only || selected.size === 0) return [...tiles];
  return tiles.filter((tile) => selected.has(tile.index));
}

// ── the photo on the poster ─────────────────────────────────────────────────

/**
 * The frame a poster's photo starts with, or goes back to: ALWAYS FREE, so it
 * may be smaller than the poster (fit, with white paper around it), turned by
 * a fine angle, and moved past the edge. Covering would allow none of those.
 */
export function posterFrame(frame: Partial<StudioFrame> = {}): StudioFrame {
  return clampFrame({ ...DEFAULT_FRAME, ...frame, free: true });
}

/**
 * The zoom at which the whole photo just FITS the poster (all of it shows,
 * with white paper on two sides when the shapes differ). A free frame's zoom
 * 1 is the size at which it just COVERS the poster (`freeRect`), so this is
 * at most 1.
 */
export function posterFitZoom(
  image: StudioSize,
  poster: StudioSize,
  frame: Pick<StudioFrame, 'rotation'>,
  crop?: StudioCrop,
): number {
  const covering = freeRect(image, { x: 0, y: 0, ...poster }, posterFrame({ rotation: frame.rotation }), crop);
  if (!(covering.width > 0) || !(covering.height > 0)) return 1;
  return Math.min(poster.width / covering.width, poster.height / covering.height, 1);
}

/**
 * The photo's own size on the finished poster, upright, in units: what the
 * customer will see once the sheets are glued. Before the poster cuts it, so
 * a photo hanging past the edge reads larger than the poster.
 */
export function posterImageSize(
  image: StudioSize,
  poster: StudioSize,
  frame: StudioFrame,
  crop?: StudioCrop,
): StudioSize {
  const placed = freeRect(image, { x: 0, y: 0, ...poster }, posterFrame(frame), crop);
  return { width: placed.width, height: placed.height };
}

/**
 * The part of a photo's drawing rectangle worth drawing for one sheet, in
 * pixels: the rectangle cut to the sheet's printable area grown by `pad` on
 * every side, or null when the photo misses it.
 *
 * ⚠ WHY THIS EXISTS. A photo is drawn on a scratch canvas the size of its
 * cell before its lighting and style are laid on (`drawPhoto`). A poster's
 * cell is the WHOLE POSTER: 3 × 3 sheets of A4 at 300 dpi is about 7,400 ×
 * 10,500 pixels, past what Safari will make a canvas of. Cut to the sheet, the
 * scratch is never larger than one page, however large the poster.
 *
 * ⚠ THE PAD IS FOR THE SHARPNESS FILTER, which reads the pixels around each
 * pixel. Cut exactly at the sheet's edge, the pixels next to the cut would be
 * softened or sharpened against nothing, and the same strip printed on two
 * neighbouring sheets would not match at the seam.
 */
export function clipTarget(target: StudioRect, clip: StudioRect, pad: number): StudioRect | null {
  const left = Math.max(target.x, Math.floor(clip.x - pad));
  const top = Math.max(target.y, Math.floor(clip.y - pad));
  const right = Math.min(target.x + target.width, Math.ceil(clip.x + clip.width + pad));
  const bottom = Math.min(target.y + target.height, Math.ceil(clip.y + clip.height + pad));
  if (right - left < 1 || bottom - top < 1) return null;
  return { x: left, y: top, width: right - left, height: bottom - top };
}
