'use client';

import type { filters as FabricFilters } from 'fabric';
import type { imageDataRGBA } from 'stackblur-canvas';
import { adjustPixels, isNeutralLighting, type StudioLighting } from '../../domain/adjust.js';
import {
  hasStyle,
  isNeutralEffects,
  mixColorMatrix,
  planSharpness,
  STUDIO_STYLE_SOURCE,
  type StudioColorMatrix,
  type StudioEffects,
  type StudioStyleKey,
  unsharpPixels,
} from '../../domain/style.js';

/**
 * The bridge to the filter libraries (#280): a photo's style by Fabric.js's
 * colour matrices, its blur and sharpening by stackblur-canvas, on the
 * photo's own pixels.
 *
 * ⚠ NOT FABRIC'S BLUR: on plain canvas it samples 29 neighbours twice per
 * pixel, about a second per 2 × 2 photo and half a minute for a full A4 —
 * a frozen tab at the counter. stackblur's cost does not grow with the
 * radius (0.3 s for the A4).
 *
 * ⚠ ONLY FABRIC'S PLAIN-CANVAS FILTERS, NEVER ITS WEBGL ONES, AND NEVER ITS
 * EDITOR. Each filter's `applyTo2d` is called straight on the pixels the
 * sheet renderer already holds. WebGL would give the screen and the PDF two
 * different routes (it is chosen per device, and gives up on large images),
 * and the screen would then show what the paper does not; the 2d path is the
 * same arithmetic everywhere, and runs in a test.
 *
 * ⚠ BOTH ARE LOADED ONLY WHEN A PHOTO HAS A STYLE (`loadStyleEngine`), like
 * pdf-lib: Fabric is a large library, and most prints never use it.
 */

/** RGBA pixels and their size — an `ImageData`, or the same shape in a test. */
export interface StudioPixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/** Applies a photo's effects to its pixels. Built once Fabric is loaded. */
export interface StudioStyleEngine {
  /**
   * Style, then sharpness, on these pixels at this resolution (dots per
   * inch: the sheet's, so blur and sharpening are the same size on paper at
   * every resolution). In place.
   */
  apply(pixels: StudioPixels, effects: StudioEffects, dpi: number): void;
}

type Filters = typeof FabricFilters;
type Blur = typeof imageDataRGBA;

/**
 * The engine over Fabric's `filters` export and stackblur's `imageDataRGBA`.
 * Exported for the tests, which hand it the real libraries; the app goes
 * through `loadStyleEngine`.
 */
export function createStyleEngine(filters: Filters, blur: Blur): StudioStyleEngine {
  // ⚠ A narrowing cast: stackblur reads `data`, `width` and `height` only, and its test runs it on this very shape.
  const blurInPlace = (pixels: StudioPixels, radius: number) =>
    blur(pixels as ImageData, 0, 0, pixels.width, pixels.height, radius);

  const presetMatrix = (key: Exclude<StudioStyleKey, 'none'>): StudioColorMatrix => {
    const source = STUDIO_STYLE_SOURCE[key];
    // Read from Fabric's own class, so its authors' numbers are used and an upgrade brings theirs.
    return 'matrix' in source ? source.matrix : new filters[source.fabric]().matrix;
  };

  return {
    apply(pixels, effects, dpi) {
      if (isNeutralEffects(effects)) return;
      if (hasStyle(effects) && effects.style !== 'none') {
        // colorsOnly: alpha stays what the drawing made it, so a tilted photo's see-through corners stay see-through.
        const filter = new filters.ColorMatrix({
          matrix: mixColorMatrix(presetMatrix(effects.style), effects.strength),
          colorsOnly: true,
        });
        filter.applyTo2d(pipeline(pixels));
      }

      const plan = planSharpness(effects.sharpness, dpi);
      switch (plan.kind) {
        case 'none':
          return;
        case 'blur': {
          blurInPlace(pixels, plan.radius);
          return;
        }
        case 'sharpen': {
          // The blur on a copy: sharpening is the photo moved away from its own blur.
          const blurred: StudioPixels = {
            data: new Uint8ClampedArray(pixels.data),
            width: pixels.width,
            height: pixels.height,
          };
          blurInPlace(blurred, plan.radius);
          unsharpPixels(pixels.data, blurred.data, plan.amount);
          return;
        }
      }
    },
  };
}

/**
 * The pipeline state Fabric's 2d filters take, holding only the pixels.
 *
 * ⚠ A NARROWING CAST, checked by reading fabric 7's source: `ColorMatrix`, the
 * only filter used here, reads `imageData` and nothing else of the state (its
 * canvas, context and backend are for filters that redraw, like `Resize`, or
 * chain through WebGL). `test/photo-style.test.ts` runs it against the real
 * library, so a version that starts reading more fails there.
 */
function pipeline(pixels: StudioPixels): FabricPipeline {
  return { imageData: pixels } as unknown as FabricPipeline;
}

type FabricPipeline = Parameters<InstanceType<Filters['ColorMatrix']>['applyTo2d']>[0];

let loading: Promise<StudioStyleEngine> | null = null;
let loaded: StudioStyleEngine | null = null;

/**
 * Fabric, loaded once for the page and kept: a module-level promise, not
 * React state, because both the preview and the result need the same one.
 * A failed load is forgotten, so the next asks again.
 */
export function loadStyleEngine(): Promise<StudioStyleEngine> {
  loading ??= importEngine();
  return loading;
}

async function importEngine(): Promise<StudioStyleEngine> {
  try {
    const [fabric, stackblur] = await Promise.all([import('fabric'), import('stackblur-canvas')]);
    loaded = createStyleEngine(fabric.filters, stackblur.imageDataRGBA);
    return loaded;
  } catch (error) {
    loading = null;
    throw error;
  }
}

/** The engine if Fabric has arrived, else null — for the preview, which draws now and again when it arrives. */
export function loadedStyleEngine(): StudioStyleEngine | null {
  return loaded;
}

/** A swatch's side, in pixels: small enough that eleven redraw at once without a pause. */
export const STYLE_SWATCH_PIXELS = 64;

/**
 * A style's swatch on the panel: the photo's middle square, with its lighting
 * and the style at full strength, so the operator picks a look by seeing it
 * on THIS photo. Without an engine yet, the plain photo; drawn again when it
 * arrives.
 */
export function drawStyleSwatch(
  canvas: HTMLCanvasElement,
  photo: CanvasImageSource & { width: number; height: number },
  lighting: StudioLighting,
  style: StudioStyleKey,
  engine: StudioStyleEngine | null,
): void {
  const side = STYLE_SWATCH_PIXELS;
  canvas.width = side;
  canvas.height = side;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return;
  const square = Math.min(photo.width, photo.height);
  context.imageSmoothingQuality = 'high';
  context.drawImage(photo, (photo.width - square) / 2, (photo.height - square) / 2, square, square, 0, 0, side, side);
  const lit = !isNeutralLighting(lighting);
  const styled = engine !== null && style !== 'none';
  if (!lit && !styled) return;
  const pixels = context.getImageData(0, 0, side, side);
  if (lit) adjustPixels(pixels.data, lighting);
  // Sharpness is left out: at this size it shows nothing, and the sheet beside it shows it.
  if (styled) engine.apply(pixels, { style, strength: 100, sharpness: 0 }, STYLE_SWATCH_PIXELS);
  context.putImageData(pixels, 0, 0);
}
