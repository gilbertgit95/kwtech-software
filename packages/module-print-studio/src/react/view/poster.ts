import type { StudioLayoutSpec, StudioSize } from '../../domain/layout.js';
import { posterSize, type StudioPosterSpec } from '../../domain/poster.js';
import { STUDIO_BLURRY_DPI, UNITS_PER_INCH, UNITS_PER_MM } from '../../domain/units.js';
import { paperName, plural } from './summary.js';
import { previewDpi } from './work.js';

/*
 * The poster screen's words and numbers (issue #329), pure so they are tested
 * as functions rather than through a rendered screen.
 */

/**
 * The longest side, in pixels, the whole poster is drawn at on screen. Safari
 * makes no canvas past about 16.7 million pixels; 4096 on the long side stays
 * under it at any shape, and is sharp enough zoomed in on a monitor.
 */
export const POSTER_PREVIEW_MAX_PIXELS = 4096;

/** How a length on the poster is said: centimetres, or inches when the rulers are in inches. */
export type PosterLengthUnit = 'cm' | 'in';

/** The poster's lengths in the rulers' unit: inches when they read inches, centimetres otherwise. */
export function posterLengthUnit(rulerUnit: 'mm' | 'cm' | 'in' | null): PosterLengthUnit {
  return rulerUnit === 'in' ? 'in' : 'cm';
}

/**
 * The resolution the whole poster is drawn at on screen: as fine as the view
 * asks (`previewDpi`), but never past `POSTER_PREVIEW_MAX_PIXELS` on its long
 * side, which a poster two metres wide zoomed in would otherwise be.
 */
export function posterPreviewDpi(poster: StudioSize, targetPixels: number): number {
  const asked = previewDpi(poster, targetPixels);
  const longInches = Math.max(poster.width, poster.height) / UNITS_PER_INCH;
  if (!(longInches > 0)) return asked;
  return Math.min(asked, POSTER_PREVIEW_MAX_PIXELS / longInches);
}

/** A length for a person, to a tenth: "59.5 cm", "23.4 in", no trailing ".0". */
export function posterLength(units: number, unit: PosterLengthUnit): string {
  const value = unit === 'in' ? units / UNITS_PER_INCH : units / (UNITS_PER_MM * 10);
  const rounded = Math.round(value * 10) / 10;
  return `${rounded}`;
}

/** "59.5 × 55 cm": a size, with its unit once at the end. */
export function posterDimensions(size: StudioSize, unit: PosterLengthUnit): string {
  return `${posterLength(size.width, unit)} × ${posterLength(size.height, unit)} ${unit}`;
}

/** "59.5 × 55 cm on 6 sheets of A4": what the finished poster is, said once the sheets are glued. */
export function posterSummary(spec: StudioPosterSpec, unit: PosterLengthUnit): string {
  const sheets = spec.rows * spec.columns;
  return `${posterDimensions(posterSize(spec), unit)} on ${plural(sheets, 'sheet')} of ${paperName(spec.page, 'mm')}`;
}

/** "2 rows × 3 columns": the division, said as the person set it. */
export function posterDivision(spec: Pick<StudioPosterSpec, 'rows' | 'columns'>): string {
  return `${plural(spec.rows, 'row')} × ${plural(spec.columns, 'column')}`;
}

/**
 * The name a poster has in the print history and its file: "Poster 2 × 3".
 * Rows first, as the sheets are named (A1, A2 … are the first row).
 */
export function posterName(spec: Pick<StudioPosterSpec, 'rows' | 'columns'>): string {
  return `Poster ${spec.rows} × ${spec.columns}`;
}

/**
 * How large the photo prints on the finished poster and how sharp: "84 × 56
 * cm · about 120 dpi". The size is the photo's own, before the poster cuts it.
 */
export function posterImageLine(image: StudioSize, dpi: number, unit: PosterLengthUnit): string {
  return `${posterDimensions(image, unit)} · about ${Math.round(dpi)} dpi`;
}

/**
 * The warning under a poster photo that will print soft, or null. ⚠ ONLY A
 * WARNING: printing goes ahead (the operator, 2026-12-13). A poster is seen
 * from further away than a photo in the hand, and the shop knows its customer.
 */
export function posterBlurryWarning(dpi: number): string | null {
  if (!(dpi < STUDIO_BLURRY_DPI)) return null;
  return `At this size the photo has about ${Math.round(dpi)} dots per inch, so it may look soft up close. It can still be printed; a poster is usually seen from further away.`;
}

/**
 * The page a new poster starts on: A4, portrait, 5 mm on every side, the
 * least most office printers leave. Given a layout spec to keep the paper
 * fields' shape; its cells are dropped.
 */
export function posterStartPage(page: StudioLayoutSpec): StudioLayoutSpec {
  const side = 5 * UNITS_PER_MM;
  return { ...page, cells: [], guides: false, margins: { top: side, right: side, bottom: side, left: side } };
}
