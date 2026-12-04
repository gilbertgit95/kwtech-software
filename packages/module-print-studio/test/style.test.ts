import {
  clampEffects,
  hasStyle,
  IDENTITY_COLOR_MATRIX,
  isNeutralEffects,
  mixColorMatrix,
  mmToPixels,
  NEUTRAL_EFFECTS,
  planSharpness,
  STUDIO_STYLE_LABEL,
  STUDIO_STYLE_SOURCE,
  STUDIO_STYLES,
  unsharpPixels,
} from '../src/domain/style.js';

describe('the style list', () => {
  it('names every style, and says where each matrix comes from', () => {
    for (const style of STUDIO_STYLES) {
      expect(STUDIO_STYLE_LABEL[style]).toBeTruthy();
      if (style !== 'none') expect(STUDIO_STYLE_SOURCE[style]).toBeDefined();
    }
  });

  it('keeps every matrix of ours at twenty numbers, alpha untouched', () => {
    for (const source of Object.values(STUDIO_STYLE_SOURCE)) {
      if (!('matrix' in source)) continue;
      expect(source.matrix).toHaveLength(20);
      expect(source.matrix.slice(15)).toEqual([0, 0, 0, 1, 0]);
    }
  });
});

describe('clampEffects and the neutral checks', () => {
  it('keeps values whole and in range, and an unknown style is none', () => {
    expect(clampEffects({ style: 'sepia', strength: 140.4, sharpness: -300 })).toEqual({
      style: 'sepia',
      strength: 100,
      sharpness: -100,
    });
    expect(clampEffects({ style: 'glitter' as 'sepia', strength: Number.NaN, sharpness: 12.6 })).toEqual({
      style: 'none',
      strength: 0,
      sharpness: 13,
    });
  });

  it('treats a style at 0 % as no style', () => {
    expect(isNeutralEffects(NEUTRAL_EFFECTS)).toBe(true);
    expect(isNeutralEffects({ style: 'vintage', strength: 0, sharpness: 0 })).toBe(true);
    expect(hasStyle({ style: 'vintage', strength: 1, sharpness: 0 })).toBe(true);
    expect(isNeutralEffects({ style: 'none', strength: 100, sharpness: -1 })).toBe(false);
  });
});

describe('mixColorMatrix', () => {
  const matrix = [2, 0, 0, 0, 0.5, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0];

  it('is the identity at 0 % and the matrix at 100 %', () => {
    expect(mixColorMatrix(matrix, 0)).toEqual([...IDENTITY_COLOR_MATRIX]);
    expect(mixColorMatrix(matrix, 100)).toEqual(matrix);
  });

  it('goes the share of the way between them', () => {
    const half = mixColorMatrix(matrix, 50);
    expect(half[0]).toBeCloseTo(1.5);
    expect(half[4]).toBeCloseTo(0.25);
    expect(half[6]).toBeCloseTo(0.5);
    expect(half[11]).toBeCloseTo(0.5);
  });
});

describe('planSharpness', () => {
  it('turns millimetres on paper into pixels at the resolution drawn', () => {
    expect(mmToPixels(25.4, 300)).toBe(300);
    const print = planSharpness(-100, 300);
    const screen = planSharpness(-100, 100);
    expect(print).toEqual({ kind: 'blur', radius: 18 });
    // The same blur on paper is a third of the pixels at a third of the resolution.
    expect(screen).toEqual({ kind: 'blur', radius: 6 });
  });

  it('does nothing at 0, or for a blur under a pixel', () => {
    expect(planSharpness(0, 300)).toEqual({ kind: 'none' });
    expect(planSharpness(-1, 72)).toEqual({ kind: 'none' });
  });

  it('sharpens over at least one pixel, so a small preview still shows it', () => {
    expect(planSharpness(100, 50)).toEqual({ kind: 'sharpen', radius: 1, amount: 1.5 });
    expect(planSharpness(50, 300)).toEqual({ kind: 'sharpen', radius: 3, amount: 0.75 });
  });
});

describe('unsharpPixels', () => {
  it('moves each channel away from its blur, and leaves alpha', () => {
    const pixels = new Uint8ClampedArray([120, 200, 10, 90]);
    unsharpPixels(pixels, new Uint8ClampedArray([100, 220, 10, 0]), 1);
    expect([...pixels]).toEqual([140, 180, 10, 90]);
  });

  it('changes nothing at amount 0', () => {
    const pixels = new Uint8ClampedArray([120, 200, 10, 255]);
    unsharpPixels(pixels, new Uint8ClampedArray([0, 0, 0, 255]), 0);
    expect([...pixels]).toEqual([120, 200, 10, 255]);
  });
});
