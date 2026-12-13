'use client';

import { adjustPixels, isNeutralLighting } from '../../domain/adjust.js';
import type { StudioBackground } from '../../domain/background.js';
import { borderSegments } from '../../domain/border.js';
import { applyCalibration, type StudioCalibration } from '../../domain/calibration.js';
import type { StudioPageFill } from '../../domain/fill.js';
import {
  borderOf,
  cellOnSheet,
  printableArea,
  type StudioLayoutSpec,
  type StudioRect,
  sheetSize,
} from '../../domain/layout.js';
import { hasMat, matStrokes, photoArea, photoCell, STUDIO_MAT_MIN_DASH, type StudioMat } from '../../domain/mat.js';
import { clipTarget } from '../../domain/poster.js';
import {
  clampCrop,
  frameAngle,
  frameFlip,
  freeRect,
  type StudioFrame,
  type StudioSourceRect,
  sourceRect,
} from '../../domain/slot-fit.js';
import { isNeutralEffects, mmToPixels, STUDIO_BLUR_MAX_MM } from '../../domain/style.js';
import { toPixels } from '../../domain/units.js';
import { frameOf, NO_PHOTO_EDIT, type StudioFrames, type StudioPhotoEdit } from '../view/work.js';
import type { StudioStyleEngine } from './photo-style.js';
import type { StudioPhoto } from './photos.js';
import { drawTexts } from './texts.js';

/**
 * One sheet, drawn to a canvas.
 *
 * ⚠ THE PREVIEW AND THE RESULT ARE THIS ONE FUNCTION at two resolutions. There
 * is no second renderer for the screen, so there is nothing the screen can
 * show that the paper will not.
 *
 * Every position comes from the domain in hundredths of a millimetre and is
 * turned into pixels here, edge by edge (`pixelRect`).
 */
export interface DrawSheetInput {
  spec: StudioLayoutSpec;
  /** Which photo is in each cell of this page, by the cell's index. */
  page: StudioPageFill;
  /** This page's number among the pages, to look its cells' frames up. */
  pageIndex: number;
  frames: StudioFrames;
  photos: ReadonlyMap<string, StudioPhoto>;
  edits: ReadonlyMap<string, StudioPhotoEdit>;
  calibration: StudioCalibration;
  /** Dots per inch. 300 for the result; whatever fits the screen for the preview. */
  dpi: number;
  /** Draw from each photo's small preview copy. True on screen, false for the result. */
  usePreview: boolean;
  /** A picture behind everything, for this print. Absent or null: plain paper. */
  background?: StudioSheetBackground | null | undefined;
  /**
   * Fabric's filters, for photos with a style or sharpness (#280). Absent on
   * the preview while Fabric is still loading: it draws them plain, and again
   * once it arrives. ⚠ The result must have it: `makeLayoutResult` loads it
   * first, and `drawPhoto` refuses to print a styled photo plain.
   */
  styles?: StudioStyleEngine | null | undefined;
  /**
   * Draw the photos only where they fall inside this rectangle of the sheet,
   * in units (a poster's sheet, #329: its printable area). Absent: each photo
   * is drawn whole, as a layout always was.
   *
   * ⚠ A POSTER'S PHOTO IS ONE CELL THE SIZE OF THE WHOLE POSTER, reaching far
   * past the sheet. Without this its scratch canvas is the whole poster at
   * 300 dpi, past what a browser will make (`clipTarget`).
   */
  clip?: StudioRect | null | undefined;
}

/** A background picture and where it goes: the picture decoded like a photo, and its place and strength. */
export interface StudioSheetBackground {
  photo: StudioPhoto;
  placement: StudioBackground;
}

type Canvas2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Paper. Literal, not a theme token: the sheet is a picture of paper, the same in every theme. */
const PAPER = '#ffffff';
/**
 * The border's two shades. Literal, like the paper: this is ink on a sheet, not a surface of the app.
 * Grey shows on white and disappears under the blade; black is for pale designs.
 */
const BORDER_COLORS = { grey: '#9ca3af', black: '#000000' } as const;

/** The pixel size of a sheet at a resolution — what the canvas must be before `drawSheet`. */
export function sheetPixels(spec: StudioLayoutSpec, dpi: number): { width: number; height: number } {
  const sheet = sheetSize(spec);
  return { width: Math.max(toPixels(sheet.width, dpi), 1), height: Math.max(toPixels(sheet.height, dpi), 1) };
}

export function drawSheet(context: Canvas2D, input: DrawSheetInput): void {
  const { spec, dpi } = input;
  const sheet = sheetSize(spec);
  const size = sheetPixels(spec, dpi);

  context.save();
  context.fillStyle = PAPER;
  context.fillRect(0, 0, size.width, size.height);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';

  if (input.background) drawBackground(context, input, input.background);

  const onPaper = (rect: StudioRect) =>
    pixelRect(applyCalibration(cellOnSheet(spec, rect), sheet, input.calibration), dpi);
  const rects = spec.cells.map(onPaper);
  /*
   * Where each cell's PHOTO goes: the cell less its inner border (#277), or the whole cell without one. Every
   * photo is placed, zoomed and cut against this rectangle, so the border is never drawn over a photo.
   */
  const photoRects = spec.cells.map((cell) => (hasMat(cell.mat) ? onPaper(photoArea(cell)) : onPaper(cell)));

  for (let index = 0; index < spec.cells.length; index += 1) {
    const cell = spec.cells[index];
    const outer = rects[index];
    const inner = photoRects[index];
    if (!cell?.mat || !outer || !inner || !hasMat(cell.mat)) continue;
    drawMat(context, outer, inner, cell.mat.color, cell.mat.style, toPixels(STUDIO_MAT_MIN_DASH, dpi));
  }

  for (let index = 0; index < spec.cells.length; index += 1) {
    const cell = spec.cells[index];
    const rect = photoRects[index];
    const photoId = input.page[index];
    const photo = photoId ? input.photos.get(photoId) : undefined;
    if (!cell || !rect || !photo || rect.width < 1 || rect.height < 1) continue;
    drawPhoto(context, input, photo, index, photoCell(cell), rect);
  }

  if (spec.guides) {
    const border = borderOf(spec);
    context.strokeStyle = BORDER_COLORS[border.color];
    // Never thinner than a pixel: a hairline must still show on screen.
    const width = Math.max(toPixels(border.width, dpi), 1);
    context.lineWidth = width;
    // Dashes as long as six lines and gaps of four — but never under 1.5 mm, or a hairline's dashes read as dots.
    const dash = Math.max(width * 6, toPixels(150, dpi));
    context.setLineDash(border.style === 'dashed' ? [dash, dash * 0.66] : []);
    /*
     * ⚠ CENTRED ON THE CELL'S EDGE: half the line falls inside the photo and
     * half outside. A blade down the middle of the line then cuts the photo
     * to its exact size, whatever the line's thickness.
     */
    // Each edge once (`borderSegments`): a shared edge drawn twice turns a dashed line solid.
    context.lineCap = 'butt';
    context.beginPath();
    /*
     * The cells' edges, and the edges of their photos inside an inner border (#277): the guide again between the
     * band and the photo. One list, so a side with no border, whose photo edge IS the cell's edge, is drawn once.
     */
    const matted = spec.cells.flatMap((cell, index) => (hasMat(cell.mat) ? (photoRects[index] ?? []) : []));
    for (const segment of borderSegments([...rects, ...matted])) {
      context.moveTo(segment.x1, segment.y1);
      context.lineTo(segment.x2, segment.y2);
    }
    context.stroke();
    context.setLineDash([]);
  }
  // Last, over the photos and the border: a caption laid over a photo must be read, not covered.
  drawTexts(context, spec, dpi, input.calibration);
  context.restore();
}

/**
 * The background picture, first, so the photos, the border and the texts are
 * drawn over it. Moved by the calibration profile like a cell, so it keeps its
 * place among them. ⚠ CUT AT THE PRINTABLE AREA: what lies in the margin
 * would not print, and the screen must not show what the paper will not.
 */
function drawBackground(context: Canvas2D, input: DrawSheetInput, background: StudioSheetBackground): void {
  const { spec, dpi } = input;
  const { photo, placement } = background;
  if (placement.opacity <= 0) return;
  const area = pixelRect(printableArea(spec), dpi);
  const rect = pixelRect(applyCalibration(placement.rect, sheetSize(spec), input.calibration), dpi);
  if (rect.width < 1 || rect.height < 1 || area.width < 1 || area.height < 1) return;
  const bitmap = input.usePreview ? photo.preview : photo.bitmap;
  context.save();
  context.beginPath();
  context.rect(area.x, area.y, area.width, area.height);
  context.clip();
  context.globalAlpha = placement.opacity / 100;
  context.drawImage(bitmap, rect.x, rect.y, rect.width, rect.height);
  context.restore();
}

/**
 * A cell's inner border, between its rectangle and its photo's, in pixels: the
 * same strokes the editor draws (`matStrokes`), from the same rounded edges
 * as the photo, so no hairline of paper shows between the band and the photo.
 */
function drawMat(
  context: Canvas2D,
  outer: StudioRect,
  inner: StudioRect,
  color: string,
  style: StudioMat['style'],
  minDash: number,
): void {
  context.save();
  context.strokeStyle = color;
  context.lineCap = 'butt';
  for (const stroke of matStrokes(outer, inner, style, minDash)) {
    context.lineWidth = stroke.width;
    context.setLineDash(stroke.dash ? [...stroke.dash] : []);
    context.beginPath();
    context.moveTo(stroke.x1, stroke.y1);
    context.lineTo(stroke.x2, stroke.y2);
    context.stroke();
  }
  context.restore();
}

/**
 * A rectangle in units as whole pixels.
 *
 * ⚠ EACH EDGE IS ROUNDED ON ITS OWN, and the width is the difference. Rounding
 * the width instead lets two cells that touch in units end up a pixel apart or
 * a pixel over each other.
 */
function pixelRect(rect: StudioRect, dpi: number): StudioRect {
  const left = toPixels(rect.x, dpi);
  const top = toPixels(rect.y, dpi);
  return {
    x: left,
    y: top,
    width: toPixels(rect.x + rect.width, dpi) - left,
    height: toPixels(rect.y + rect.height, dpi) - top,
  };
}

/**
 * One photo into one cell: cut the source rectangle, turn and flip it, light
 * it, and place it.
 *
 * Drawn on a scratch canvas first, because lighting is arithmetic on pixels
 * (`adjustPixels`) and must touch this photo's pixels only. Covering, the
 * scratch is the cell. Placed freely, it is the part of the cell the photo
 * covers: the cell still cuts it, and a photo shrunk inside it leaves the
 * rest of the cell white paper.
 */
function drawPhoto(
  context: Canvas2D,
  input: DrawSheetInput,
  photo: StudioPhoto,
  index: number,
  cell: { width: number; height: number },
  rect: StudioRect,
): void {
  const frame = frameOf(input.frames, input.pageIndex, index);
  const edit = input.edits.get(photo.id) ?? NO_PHOTO_EDIT;
  const placement = frame.free
    ? freePlacement(photo, frame, edit, rect)
    : coverPlacement(photo, frame, edit, cell, rect);
  if (!placement) return;
  const { size, source } = placement;
  /*
   * Cut to the sheet when asked (a poster, #329), with a pad for the sharpness filter so the seams match; the
   * photo's centre is then measured from the cut rectangle's corner instead of the whole one's.
   */
  const clipPixels = input.clip
    ? pixelRect(applyCalibration(input.clip, sheetSize(input.spec), input.calibration), input.dpi)
    : null;
  const target = clipPixels
    ? clipTarget(placement.target, clipPixels, Math.ceil(mmToPixels(STUDIO_BLUR_MAX_MM * 2, input.dpi)) + 2)
    : placement.target;
  if (!target) return;
  const centre = {
    x: placement.centre.x - (target.x - placement.target.x),
    y: placement.centre.y - (target.y - placement.target.y),
  };
  const bitmap = input.usePreview ? photo.preview : photo.bitmap;
  // The preview copy is smaller: the same rectangle, in its pixels.
  const shrink = bitmap.width / photo.width;

  const scratch = scratchCanvas(target.width, target.height);
  const draw = scratch.getContext('2d', { willReadFrequently: true }) as Canvas2D | null;
  if (!draw) return;
  draw.imageSmoothingEnabled = true;
  draw.imageSmoothingQuality = 'high';

  draw.save();
  draw.translate(centre.x, centre.y);
  /*
   * Flips mirror what the cell shows, so they come first; then the quarter turn and, placed freely, the fine
   * angle (`frameAngle`, #244). The photo's own flips and this cell's mirror combined (`frameFlip`): the screen,
   * the print and the PDF all come through here, so they match.
   */
  const flip = frameFlip({ horizontal: edit.flipH, vertical: edit.flipV }, frame);
  draw.scale(flip.horizontal ? -1 : 1, flip.vertical ? -1 : 1);
  draw.rotate((frameAngle(frame) * Math.PI) / 180);
  draw.drawImage(
    bitmap,
    source.x * shrink,
    source.y * shrink,
    source.width * shrink,
    source.height * shrink,
    -size.across / 2,
    -size.down / 2,
    size.across,
    size.down,
  );
  draw.restore();

  const lit = !isNeutralLighting(edit.lighting);
  const styled = !isNeutralEffects(edit.effects);
  if (styled && !input.styles && !input.usePreview) {
    throw new Error('A photo has a style, but the filters were not loaded. makeLayoutResult loads them first.');
  }
  // One read and one write of the pixels for both: the lighting first, so a style is laid on the corrected photo.
  if (lit || (styled && input.styles)) {
    const pixels = draw.getImageData(0, 0, target.width, target.height);
    if (lit) adjustPixels(pixels.data, edit.lighting);
    if (styled) input.styles?.apply(pixels, edit.effects, input.dpi);
    draw.putImageData(pixels, 0, 0);
  }
  if (!clipPixels) {
    context.drawImage(scratch, target.x, target.y);
    return;
  }
  // The pad was for the filter only: what reaches the sheet stops at its edge.
  context.save();
  context.beginPath();
  context.rect(clipPixels.x, clipPixels.y, clipPixels.width, clipPixels.height);
  context.clip();
  context.drawImage(scratch, target.x, target.y);
  context.restore();
}

/**
 * Where one photo goes on the sheet, in pixels: the whole-pixel `target` it is
 * drawn into, its centre inside that target, its size along its OWN width
 * (`across`) and height (`down`) before the turn, and the source pixels cut.
 */
interface PhotoPlacement {
  target: StudioRect;
  centre: { x: number; y: number };
  size: { across: number; down: number };
  source: StudioSourceRect;
}

/** Covering: the source rectangle the frame chose, filling the cell. */
function coverPlacement(
  photo: StudioPhoto,
  frame: StudioFrame,
  edit: StudioPhotoEdit,
  cell: { width: number; height: number },
  rect: StudioRect,
): PhotoPlacement {
  const sideways = frame.rotation === 90 || frame.rotation === 270;
  return {
    target: rect,
    centre: { x: rect.width / 2, y: rect.height / 2 },
    size: { across: sideways ? rect.height : rect.width, down: sideways ? rect.width : rect.height },
    source: sourceRect(photo, cell, frame, edit.crop),
  };
}

/**
 * Free: the whole kept part of the photo, measured from the cell's PIXEL
 * rectangle (so calibration moves it with its cell), and ⚠ CUT AT THE CELL'S
 * EDGE — only the photo is free, never the layout. Null when none of it is in
 * the cell.
 */
function freePlacement(
  photo: StudioPhoto,
  frame: StudioFrame,
  edit: StudioPhotoEdit,
  rect: StudioRect,
): PhotoPlacement | null {
  const placed = freeRect(photo, rect, frame, edit.crop);
  /*
   * ⚠ A TILTED PHOTO REACHES PAST ITS UPRIGHT RECTANGLE: its corners swing out
   * (#244). It is drawn on a scratch the size of the whole cell instead, which
   * cuts it at the cell's edge as before; upright, the smaller overlap is
   * enough and keeps the lighting pass to the photo's own pixels.
   */
  const tilted = frameAngle(frame) % 90 !== 0;
  const left = tilted ? rect.x : Math.max(Math.floor(placed.x), rect.x);
  const top = tilted ? rect.y : Math.max(Math.floor(placed.y), rect.y);
  const right = tilted ? rect.x + rect.width : Math.min(Math.ceil(placed.x + placed.width), rect.x + rect.width);
  const bottom = tilted ? rect.y + rect.height : Math.min(Math.ceil(placed.y + placed.height), rect.y + rect.height);
  if (right - left < 1 || bottom - top < 1) return null;

  const sideways = frame.rotation === 90 || frame.rotation === 270;
  const crop = clampCrop(edit.crop);
  return {
    target: { x: left, y: top, width: right - left, height: bottom - top },
    centre: { x: placed.x + placed.width / 2 - left, y: placed.y + placed.height / 2 - top },
    size: { across: sideways ? placed.height : placed.width, down: sideways ? placed.width : placed.height },
    source: {
      x: crop.x * photo.width,
      y: crop.y * photo.height,
      width: crop.width * photo.width,
      height: crop.height * photo.height,
    },
  };
}

/** A canvas nobody sees. `OffscreenCanvas` where there is one; an unattached element otherwise. */
export function scratchCanvas(width: number, height: number): OffscreenCanvas | HTMLCanvasElement {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(width, height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/** A canvas as a JPEG. Near-lossless: these are photographs about to be printed. */
export async function canvasToJpeg(canvas: OffscreenCanvas | HTMLCanvasElement): Promise<Blob> {
  const quality = 0.95;
  if ('convertToBlob' in canvas) return canvas.convertToBlob({ type: 'image/jpeg', quality });
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('The page could not be drawn.'))),
      'image/jpeg',
      quality,
    );
  });
}
