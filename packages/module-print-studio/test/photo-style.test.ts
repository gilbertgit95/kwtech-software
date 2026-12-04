import { filters } from 'fabric';
import { imageDataRGBA } from 'stackblur-canvas';
import { NEUTRAL_EFFECTS } from '../src/domain/style.js';
import { createStyleEngine, type StudioPixels } from '../src/react/render/photo-style.js';

/*
 * Against the REAL libraries, not fakes: the point of these is to notice when
 * an upgrade changes what the print studio relies on — that Fabric's colour
 * matrix reads only the pixels, and that stackblur blurs them in place, as far
 * as the radius it is given.
 */
const engine = createStyleEngine(filters, imageDataRGBA);

function solid(width: number, height: number, rgba: readonly number[]): StudioPixels {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let at = 0; at < data.length; at += 4) data.set(rgba, at);
  return { data, width, height };
}

function at(pixels: StudioPixels, x: number, y: number): number[] {
  const start = (y * pixels.width + x) * 4;
  return [...pixels.data.slice(start, start + 4)];
}

describe('the style engine, on Fabric and stackblur', () => {
  it('leaves the pixels alone when nothing is chosen', () => {
    const pixels = solid(2, 2, [200, 100, 50, 255]);
    engine.apply(pixels, NEUTRAL_EFFECTS, 300);
    expect(at(pixels, 1, 1)).toEqual([200, 100, 50, 255]);
  });

  it('applies Fabric’s own Sepia at full strength', () => {
    const pixels = solid(1, 1, [200, 100, 50, 255]);
    engine.apply(pixels, { style: 'sepia', strength: 100, sharpness: 0 }, 300);
    expect(at(pixels, 0, 0)).toEqual([165, 147, 114, 255]);
  });

  it('applies half the look at 50 %', () => {
    const pixels = solid(1, 1, [200, 100, 50, 255]);
    engine.apply(pixels, { style: 'sepia', strength: 50, sharpness: 0 }, 300);
    const [red, green, blue] = at(pixels, 0, 0);
    expect(red).toBeCloseTo((200 + 165) / 2, -0.5);
    expect(green).toBeCloseTo((100 + 147) / 2, -0.5);
    expect(blue).toBeCloseTo((50 + 114) / 2, -0.5);
  });

  it('makes black and white grey, and keeps a see-through corner see-through', () => {
    const pixels = solid(1, 1, [200, 100, 50, 0]);
    engine.apply(pixels, { style: 'black_white', strength: 100, sharpness: 0 }, 300);
    const [red, green, blue, alpha] = at(pixels, 0, 0);
    expect(red).toBe(green);
    expect(green).toBe(blue);
    expect(alpha).toBe(0);
  });

  it('runs every style without a canvas', () => {
    for (const style of [
      'noir',
      'vintage',
      'warm',
      'cool',
      'kodachrome',
      'polaroid',
      'technicolor',
      'brownie',
    ] as const) {
      const pixels = solid(1, 1, [120, 130, 140, 255]);
      engine.apply(pixels, { style, strength: 100, sharpness: 0 }, 300);
      expect(at(pixels, 0, 0)).not.toEqual([120, 130, 140, 255]);
    }
  });

  it('blurs as far as the paper size asks', () => {
    // A white line on black, 101 pixels square. At 254 dpi, −100 (1.5 mm) is a radius of 15 pixels.
    const pixels = solid(101, 101, [0, 0, 0, 255]);
    for (let y = 0; y < 101; y += 1) pixels.data.set([255, 255, 255, 255], (y * 101 + 50) * 4);
    engine.apply(pixels, { style: 'none', strength: 100, sharpness: -100 }, 254);
    expect(at(pixels, 50 + 14, 50)[0]).toBeGreaterThan(0);
    expect(at(pixels, 50 + 16, 50)[0]).toBe(0);
    expect(at(pixels, 50 - 14, 50)[0]).toBeGreaterThan(0);
  });

  it('sharpens an edge: the light side lighter, the dark side darker', () => {
    const pixels = solid(20, 20, [100, 100, 100, 255]);
    for (let y = 0; y < 20; y += 1) {
      for (let x = 10; x < 20; x += 1) pixels.data.set([160, 160, 160, 255], (y * 20 + x) * 4);
    }
    engine.apply(pixels, { style: 'none', strength: 100, sharpness: 100 }, 300);
    expect(at(pixels, 9, 10)[0]).toBeLessThan(100);
    expect(at(pixels, 10, 10)[0]).toBeGreaterThan(160);
    // Far from the edge, a flat colour stays as it was.
    expect(at(pixels, 2, 10)[0]).toBe(100);
  });
});
