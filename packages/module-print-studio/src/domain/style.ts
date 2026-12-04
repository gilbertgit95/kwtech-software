/**
 * Photo styles and sharpness (#280): a look at a chosen strength, and one
 * slider that softens to the left and sharpens to the right.
 *
 * ⚠ THE FILTERING ITSELF IS DONE BY LIBRARIES (`react/render/photo-style.ts`),
 * by the operator's choice of code whose authors work on nothing but image
 * filters: Fabric.js's colour-matrix styles, and stackblur-canvas's blur.
 * (Fabric's own blur was the first choice; on plain canvas it took about a
 * second per 2 × 2 photo and half a minute per A4, where stackblur takes a
 * quarter of a second for the A4.) What lives here is what neither offers
 * and what this studio must decide for itself, kept pure so it is tested
 * without a browser:
 *
 * - **strength**: a style's matrix mixed with "no change" (`mixColorMatrix`).
 *   A colour matrix is linear, so 60 % of the matrix IS 60 % of the look,
 *   exactly, with no second copy of the pixels;
 * - **sizes on paper**: blur and sharpen are millimetres, turned into pixels
 *   at whatever resolution the sheet is drawn, so the screen and the 300 dpi
 *   PDF show the same softness, and a wallet print and an A4 the same too;
 * - **sharpening**: the blur, taken away from the photo (`unsharpPixels`),
 *   the method every photo program calls "unsharp mask".
 *
 * Like the lighting, a setting on the photo, never a change to its file, and
 * never saved or sent (PRINT-STUDIO-PLAN decisions 8 and 9).
 */

/** Every style a photo can have, in the order the panel shows them. `none` is the photo as it is. */
export const STUDIO_STYLES = [
  'none',
  'black_white',
  'noir',
  'sepia',
  'vintage',
  'warm',
  'cool',
  'kodachrome',
  'polaroid',
  'technicolor',
  'brownie',
] as const;

export type StudioStyleKey = (typeof STUDIO_STYLES)[number];

/** What the panel calls each style. */
export const STUDIO_STYLE_LABEL: Readonly<Record<StudioStyleKey, string>> = {
  none: 'None',
  black_white: 'Black and white',
  noir: 'Noir',
  sepia: 'Sepia',
  vintage: 'Vintage',
  warm: 'Warm',
  cool: 'Cool',
  kodachrome: 'Kodachrome',
  polaroid: 'Polaroid',
  technicolor: 'Technicolor',
  brownie: 'Brownie',
};

/**
 * A colour matrix as Fabric reads it: four rows of five, red, green, blue and
 * alpha, each `r g b a offset`, the offset a fraction of 255.
 */
export type StudioColorMatrix = readonly number[];

/** The matrix that changes nothing. */
export const IDENTITY_COLOR_MATRIX: StudioColorMatrix = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0];

/** Fabric's own preset styles, by the name its `filters` export gives them. */
export type StudioFabricPreset =
  | 'BlackWhite'
  | 'Sepia'
  | 'Vintage'
  | 'Kodachrome'
  | 'Polaroid'
  | 'Technicolor'
  | 'Brownie';

/**
 * Where each style's matrix comes from: one of Fabric's presets, read from
 * Fabric itself so its authors' numbers are used and not a copy of them, or a
 * matrix of ours where Fabric has no such style.
 *
 * - **Black and white** is ours: Fabric's `BlackWhite` is a hard, contrasty
 *   look (here as "Noir"), and its `Grayscale` is not a matrix, so it could not
 *   take a strength. Ours is the Rec. 601 weights the lighting's switch uses.
 * - **Warm** and **Cool** are ours: Fabric has neither. Gentle on purpose,
 *   since the lighting's Warmth slider is there for more.
 */
export const STUDIO_STYLE_SOURCE: Readonly<
  Record<Exclude<StudioStyleKey, 'none'>, { fabric: StudioFabricPreset } | { matrix: StudioColorMatrix }>
> = {
  black_white: {
    matrix: [0.299, 0.587, 0.114, 0, 0, 0.299, 0.587, 0.114, 0, 0, 0.299, 0.587, 0.114, 0, 0, 0, 0, 0, 1, 0],
  },
  noir: { fabric: 'BlackWhite' },
  sepia: { fabric: 'Sepia' },
  vintage: { fabric: 'Vintage' },
  warm: { matrix: [1.1, 0, 0, 0, 0.02, 0, 1.02, 0, 0, 0.01, 0, 0, 0.85, 0, 0, 0, 0, 0, 1, 0] },
  cool: { matrix: [0.88, 0, 0, 0, 0, 0, 0.99, 0, 0, 0.01, 0, 0, 1.12, 0, 0.03, 0, 0, 0, 1, 0] },
  kodachrome: { fabric: 'Kodachrome' },
  polaroid: { fabric: 'Polaroid' },
  technicolor: { fabric: 'Technicolor' },
  brownie: { fabric: 'Brownie' },
};

/** A photo's style and sharpness. Strength 0–100; sharpness −100 (soft) to 100 (sharp), 0 leaving it alone. */
export interface StudioEffects {
  style: StudioStyleKey;
  /** How much of the style, in percent. Kept when the style changes, so a second look is tried at the same strength. */
  strength: number;
  sharpness: number;
}

export const NEUTRAL_EFFECTS: StudioEffects = { style: 'none', strength: 100, sharpness: 0 };

export const STUDIO_STRENGTH_MIN = 0;
export const STUDIO_STRENGTH_MAX = 100;
export const STUDIO_SHARPNESS_MIN = -100;
export const STUDIO_SHARPNESS_MAX = 100;

/**
 * How soft −100 is: a blur reaching this far on paper, in millimetres. Enough
 * for a dreamy portrait, not so much that a face is lost.
 */
export const STUDIO_BLUR_MAX_MM = 1.5;

/**
 * How far sharpening looks for an edge, on paper, in millimetres: about
 * three dots at 300 dpi, where a print's fine detail lives.
 */
export const STUDIO_SHARPEN_RADIUS_MM = 0.25;

/**
 * How strongly +100 sharpens: the edge's difference from its blur, added 1.5
 * times over. Strong, but short of the white halos that say "over-sharpened".
 */
export const STUDIO_SHARPEN_MAX_AMOUNT = 1.5;

const MM_PER_INCH = 25.4;

/** Effects as they arrive from the panel, with each value whole, in range, and a known style. */
export function clampEffects(effects: StudioEffects): StudioEffects {
  return {
    style: (STUDIO_STYLES as readonly string[]).includes(effects.style) ? effects.style : 'none',
    strength: clampWhole(effects.strength, STUDIO_STRENGTH_MIN, STUDIO_STRENGTH_MAX),
    sharpness: clampWhole(effects.sharpness, STUDIO_SHARPNESS_MIN, STUDIO_SHARPNESS_MAX),
  };
}

/** Whether the style draws anything: a style at 0 % is no style. */
export function hasStyle(effects: StudioEffects): boolean {
  const clean = clampEffects(effects);
  return clean.style !== 'none' && clean.strength > 0;
}

/** Whether the effects change nothing, so the renderer neither loads Fabric nor touches a pixel. */
export function isNeutralEffects(effects: StudioEffects): boolean {
  return !hasStyle(effects) && clampEffects(effects).sharpness === 0;
}

/**
 * A matrix at a strength: `identity + strength × (matrix − identity)`.
 *
 * Exact because a colour matrix is linear: mixing the matrices is mixing the
 * colours they make. 0 is the identity, 100 the matrix itself.
 */
export function mixColorMatrix(matrix: StudioColorMatrix, strength: number): number[] {
  const share = clampWhole(strength, STUDIO_STRENGTH_MIN, STUDIO_STRENGTH_MAX) / 100;
  return IDENTITY_COLOR_MATRIX.map((rest, at) => rest + ((matrix[at] ?? rest) - rest) * share);
}

/** Millimetres on paper as pixels at a resolution. */
export function mmToPixels(mm: number, dpi: number): number {
  return (mm * dpi) / MM_PER_INCH;
}

/**
 * What sharpness asks for at a resolution: a blur of so many whole pixels
 * (stackblur's radius), a sharpening of so much over so many pixels, or
 * nothing.
 *
 * ⚠ SHARPENING NEVER LOOKS CLOSER THAN ONE PIXEL. A small on-screen preview
 * would otherwise ask for a fraction of a pixel and show nothing while the
 * PDF sharpens: one pixel there is the closest the screen can show it.
 */
export type StudioSharpnessPlan =
  | { kind: 'none' }
  | { kind: 'blur'; radius: number }
  | { kind: 'sharpen'; radius: number; amount: number };

export function planSharpness(sharpness: number, dpi: number): StudioSharpnessPlan {
  const clean = clampWhole(sharpness, STUDIO_SHARPNESS_MIN, STUDIO_SHARPNESS_MAX);
  if (clean === 0) return { kind: 'none' };
  if (clean < 0) {
    const radius = Math.round(mmToPixels((-clean / 100) * STUDIO_BLUR_MAX_MM, dpi));
    // Under a pixel, a blur moves nothing a person could see.
    return radius < 1 ? { kind: 'none' } : { kind: 'blur', radius };
  }
  return {
    kind: 'sharpen',
    radius: Math.max(Math.round(mmToPixels(STUDIO_SHARPEN_RADIUS_MM, dpi)), 1),
    amount: (clean / 100) * STUDIO_SHARPEN_MAX_AMOUNT,
  };
}

/**
 * Sharpen RGBA pixels by their blur: each channel moves away from its blurred
 * self by `amount` (unsharp mask). Alpha is left alone.
 *
 * ⚠ IN PLACE, like `adjustPixels`: the pixels are the caller's scratch, and a
 * copy per slider movement is memory a full sheet does not have.
 */
export function unsharpPixels(pixels: Uint8ClampedArray, blurred: Uint8ClampedArray, amount: number): void {
  if (amount <= 0) return;
  // ⚠ CLAMPED ARRAYS ONLY: writing 300 to one stores 255, which is the clamp this needs; a plain Uint8Array would
  // wrap it to 44, a bright edge turned dark. The array's own rounding is the rounding.
  const length = Math.min(pixels.length, blurred.length);
  for (let at = 0; at + 3 < length; at += 4) {
    for (let channel = at; channel < at + 3; channel += 1) {
      const value = pixels[channel] ?? 0;
      pixels[channel] = value + (value - (blurred[channel] ?? value)) * amount;
    }
  }
}

function clampWhole(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.min(Math.max(Math.round(value), min), max);
}
