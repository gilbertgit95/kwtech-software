'use client';

import { applyCalibration, NO_CALIBRATION, type StudioCalibration } from '../../domain/calibration.js';
import { printableArea, type StudioLayoutSpec, type StudioRect, sheetSize } from '../../domain/layout.js';
import {
  overlapBands,
  posterLabelPlace,
  posterSize,
  type StudioPosterSpec,
  type StudioPosterTile,
} from '../../domain/poster.js';
import type { StudioFrame } from '../../domain/slot-fit.js';
import { isNeutralEffects } from '../../domain/style.js';
import { mm, STUDIO_RENDER_DPI, toPixels } from '../../domain/units.js';
import { frameKey, type StudioPhotoEdit } from '../view/work.js';
import { canvasToJpeg, drawSheet, scratchCanvas, sheetPixels } from './draw-sheet.js';
import { loadStyleEngine, type StudioStyleEngine } from './photo-style.js';
import type { StudioPhoto } from './photos.js';
import { bindSheets, type StudioResult } from './result.js';

/**
 * A poster's sheets, drawn (issue #329).
 *
 * ⚠ NO SECOND RENDERER. A poster sheet is a layout sheet with ONE CELL the
 * size of the whole poster, placed so that this sheet's window of it falls on
 * the printable area (`posterSheetSpec`), drawn by `drawSheet` cut to that
 * area. The zoom, the turns, the fine angle, the mirror, the lighting, the
 * style, the calibration: all of it is the layout's own code, so a poster can
 * do nothing a photo in a cell does differently.
 */

type Canvas2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** The marks' grey: seen on white paper, faint enough not to matter where a strip shows. Literal, like the paper. */
const MARK_COLOR = '#9ca3af';
/** The glue line: 0.2 mm, dashed. */
const MARK_WIDTH = mm(0.2);
/** The tallest a label's letters get, however wide the strip. */
const LABEL_MAX = mm(6);
/** A corner label is small: it shows on the finished poster. */
const LABEL_CORNER = mm(2.5);

/** Everything one poster sheet is drawn from. */
export interface PosterSheetInput {
  spec: StudioPosterSpec;
  tile: StudioPosterTile;
  photo: StudioPhoto;
  frame: StudioFrame;
  edit: StudioPhotoEdit;
  calibration: StudioCalibration;
  dpi: number;
  usePreview: boolean;
  styles?: StudioStyleEngine | null | undefined;
}

/**
 * One sheet as a layout: the poster's page with one cell, the whole poster,
 * moved up and left by this sheet's window so the window lands on the
 * printable area. The cell is measured from the printable area's top left,
 * like every cell (`StudioCell`), so it starts at minus the window's corner.
 */
export function posterSheetSpec(spec: StudioPosterSpec, tile: Pick<StudioPosterTile, 'window'>): StudioLayoutSpec {
  const size = posterSize(spec);
  return {
    ...spec.page,
    guides: false,
    cells: [{ x: -tile.window.x, y: -tile.window.y, width: size.width, height: size.height }],
  };
}

/**
 * The whole poster as one sheet with no margin: the on-screen picture of the
 * finished, glued result, which the photo is moved and sized on.
 *
 * ⚠ THE PAPER IS STORED PORTRAIT (`StudioLayoutPaper`), so a wide poster is
 * a portrait paper turned landscape, never a paper wider than it is tall.
 */
export function posterWholeSpec(spec: StudioPosterSpec): StudioLayoutSpec {
  const size = posterSize(spec);
  const wide = size.width > size.height;
  return {
    version: 1,
    paper: {
      key: null,
      label: 'Poster',
      width: Math.min(size.width, size.height),
      height: Math.max(size.width, size.height),
    },
    orientation: wide ? 'landscape' : 'portrait',
    margins: { top: 0, right: 0, bottom: 0, left: 0 },
    cells: [{ x: 0, y: 0, width: size.width, height: size.height }],
    guides: false,
  };
}

/** The one frame a poster has, as the layout renderer looks it up: the first cell of the first page. */
function posterFrames(frame: StudioFrame): Record<string, StudioFrame> {
  return { [frameKey(0, 0)]: frame };
}

/** One sheet: its window of the photo, cut to the printable area, then its label and glue marks. */
export function drawPosterSheet(context: Canvas2D, input: PosterSheetInput): void {
  const page = posterSheetSpec(input.spec, input.tile);
  drawSheet(context, {
    spec: page,
    page: [input.photo.id],
    pageIndex: 0,
    frames: posterFrames(input.frame),
    photos: new Map([[input.photo.id, input.photo]]),
    edits: new Map([[input.photo.id, input.edit]]),
    calibration: input.calibration,
    dpi: input.dpi,
    usePreview: input.usePreview,
    styles: input.styles,
    clip: printableArea(page),
  });
  if (input.spec.marks) drawPosterMarks(context, input.spec, input.tile, input.calibration, input.dpi);
}

/** The whole poster on screen: the photo on the finished result, before it is cut into sheets. */
export function drawPosterWhole(context: Canvas2D, input: Omit<PosterSheetInput, 'tile' | 'calibration'>): void {
  drawSheet(context, {
    spec: posterWholeSpec(input.spec),
    page: [input.photo.id],
    pageIndex: 0,
    frames: posterFrames(input.frame),
    photos: new Map([[input.photo.id, input.photo]]),
    edits: new Map([[input.photo.id, input.edit]]),
    calibration: NO_CALIBRATION,
    dpi: input.dpi,
    usePreview: input.usePreview,
    styles: input.styles,
  });
}

/**
 * The sheet's name and the dashed line down the middle of each strip the next
 * sheets cover — where the glue goes. ⚠ ON THE COVERED STRIPS ONLY
 * (`overlapBands`): the finished poster hides them. The last sheet's name has
 * no strip to go on and is printed small in its corner (`posterLabelPlace`).
 * Moved by the calibration like everything else on the sheet.
 */
function drawPosterMarks(
  context: Canvas2D,
  spec: StudioPosterSpec,
  tile: StudioPosterTile,
  calibration: StudioCalibration,
  dpi: number,
): void {
  const sheet = sheetSize(spec.page);
  const area = printableArea(spec.page);
  const toPixelsOnSheet = (rect: StudioRect) => {
    const placed = applyCalibration({ ...rect, x: rect.x + area.x, y: rect.y + area.y }, sheet, calibration);
    return {
      x: toPixels(placed.x, dpi),
      y: toPixels(placed.y, dpi),
      width: toPixels(placed.width, dpi),
      height: toPixels(placed.height, dpi),
    };
  };

  context.save();
  context.strokeStyle = MARK_COLOR;
  context.fillStyle = MARK_COLOR;
  const width = Math.max(toPixels(MARK_WIDTH, dpi), 1);
  context.lineWidth = width;
  context.setLineDash([width * 8, width * 6]);
  const bands = overlapBands(spec, tile);
  context.beginPath();
  if (bands.right) {
    const band = toPixelsOnSheet(bands.right);
    context.moveTo(band.x + band.width / 2, band.y);
    context.lineTo(band.x + band.width / 2, band.y + band.height);
  }
  if (bands.bottom) {
    const band = toPixelsOnSheet(bands.bottom);
    context.moveTo(band.x, band.y + band.height / 2);
    context.lineTo(band.x + band.width, band.y + band.height / 2);
  }
  context.stroke();
  context.setLineDash([]);

  const place = posterLabelPlace(spec, tile);
  const letters = place.kind === 'corner' ? LABEL_CORNER : Math.min(place.room * 0.6, LABEL_MAX);
  const centre = toPixelsOnSheet({ x: place.centre.x, y: place.centre.y, width: 0, height: 0 });
  const size = Math.max(toPixels(letters, dpi), 6);
  context.font = `600 ${size}px system-ui, sans-serif`;
  context.textAlign = place.kind === 'corner' ? 'left' : 'center';
  context.textBaseline = 'middle';
  // A white backing, so the name reads on a dark photo too.
  const text = tile.label;
  const measured = context.measureText(text).width;
  const left = place.kind === 'corner' ? centre.x : centre.x - measured / 2;
  context.fillStyle = 'rgba(255, 255, 255, 0.85)';
  context.fillRect(left - size * 0.2, centre.y - size * 0.6, measured + size * 0.4, size * 1.2);
  context.fillStyle = MARK_COLOR;
  context.fillText(text, centre.x, centre.y);
  context.restore();
}

/** What a poster's result is made from: the sheets to print (all, or the selected ones), and the photo. */
export interface PosterResultInput extends Omit<PosterSheetInput, 'tile' | 'dpi' | 'usePreview' | 'styles'> {
  tiles: readonly StudioPosterTile[];
  copies: number;
  onProgress?: (done: number, total: number) => void;
}

/**
 * Every chosen sheet at 300 dpi, bound into a PDF at the paper's exact size,
 * in reading order (A1, A2 … B1 …).
 *
 * ⚠ ONE SHEET AT A TIME, as a layout's result (`makeLayoutResult`): each is
 * drawn, compressed and let go before the next, so the peak is one page.
 * Copies are whole sets: the PDF is the sheets once, each page repeated per
 * copy, as for a layout.
 */
export async function makePosterResult(input: PosterResultInput): Promise<StudioResult> {
  const sheet = sheetSize(input.spec.page);
  const size = sheetPixels(input.spec.page, STUDIO_RENDER_DPI);
  // Fabric only when the photo uses it (#280); then before the first sheet, never a styled photo printed plain.
  const styles = isNeutralEffects(input.edit.effects) ? null : await loadStyleEngine();
  const sheets: Blob[] = [];
  for (const [done, tile] of input.tiles.entries()) {
    const canvas = scratchCanvas(size.width, size.height);
    const context = canvas.getContext('2d') as Canvas2D | null;
    if (!context) throw new Error('This browser could not draw the page.');
    drawPosterSheet(context, { ...input, tile, dpi: STUDIO_RENDER_DPI, usePreview: false, styles });
    sheets.push(await canvasToJpeg(canvas));
    input.onProgress?.(done + 1, input.tiles.length);
  }
  return bindSheets(sheet, sheets, input.copies);
}
