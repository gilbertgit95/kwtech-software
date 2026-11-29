import {
  clampFrame,
  DEFAULT_FRAME,
  frameAngle,
  NO_FLIP,
  resetFrame,
  STUDIO_TILT_MAX,
  type StudioFrame,
  seenTilt,
  setFreePlacement,
  tiltFrame,
  turnFrame,
} from '../src/domain/slot-fit.js';
import { inches } from '../src/domain/units.js';
import { formatTilt, parseTilt, tiltControl } from '../src/react/view/tilt-control.js';

const SQUARE = { width: inches(2), height: inches(2) };
const WIDE = { width: 4000, height: 3000 };
const FREE: StudioFrame = { ...DEFAULT_FRAME, free: true };
const MIRRORED = { horizontal: true, vertical: false };

describe('the fine angle (#244)', () => {
  it('is kept only on a freely placed frame', () => {
    expect(tiltFrame(FREE, -3, NO_FLIP).tilt).toBe(-3);
    expect(tiltFrame(DEFAULT_FRAME, -3, NO_FLIP)).toBe(DEFAULT_FRAME);
    // A covering frame that somehow carries one loses it the moment it is clamped.
    expect(clampFrame({ ...DEFAULT_FRAME, tilt: 5 }).tilt).toBeUndefined();
    expect(clampFrame({ ...FREE, tilt: 5 }).tilt).toBe(5);
  });

  it('stays within ±45° and to a tenth, and 0 leaves no field', () => {
    expect(tiltFrame(FREE, 80, NO_FLIP).tilt).toBe(STUDIO_TILT_MAX);
    expect(tiltFrame(FREE, -80, NO_FLIP).tilt).toBe(-STUDIO_TILT_MAX);
    expect(tiltFrame(FREE, 2.345, NO_FLIP).tilt).toBe(2.3);
    expect(tiltFrame({ ...FREE, tilt: 4 }, 0, NO_FLIP)).toEqual(FREE);
    expect(tiltFrame(FREE, Number.NaN, NO_FLIP)).toEqual(FREE);
    expect('tilt' in tiltFrame(FREE, -0.01, NO_FLIP)).toBe(false);
  });

  it('is dropped when Free placement is turned off', () => {
    const tilted = tiltFrame(FREE, 2, NO_FLIP);
    const covering = setFreePlacement(WIDE, SQUARE, tilted, false);
    expect(covering.free).toBeUndefined();
    expect(covering.tilt).toBeUndefined();
    // And does not come back when it is turned on again.
    expect(setFreePlacement(WIDE, SQUARE, covering, true).tilt).toBeUndefined();
  });

  it('adds to the quarter turns, which keep it', () => {
    const tilted = tiltFrame(FREE, 2, NO_FLIP);
    const turned = turnFrame(tilted, 'right', NO_FLIP);
    expect(turned.rotation).toBe(90);
    expect(turned.tilt).toBe(2);
    expect(frameAngle(turned)).toBe(92);
    // Covering, the renderer turns by the quarter turn alone.
    expect(frameAngle({ ...DEFAULT_FRAME, rotation: 90, tilt: 2 })).toBe(90);
  });

  it('leans the way it looks on a mirrored photo', () => {
    const tilted = tiltFrame(FREE, 3, MIRRORED);
    expect(tilted.tilt).toBe(-3);
    expect(seenTilt(tilted, MIRRORED)).toBe(3);
    // Mirrored both ways is a half turn: nothing reversed.
    expect(tiltFrame(FREE, 3, { horizontal: true, vertical: true }).tilt).toBe(3);
  });

  it('is cleared by Reset framing, which keeps the frame free', () => {
    expect(resetFrame(tiltFrame(FREE, 3, NO_FLIP))).toEqual(FREE);
  });

  it('reads as 0° on a frame from before it existed', () => {
    expect(seenTilt(FREE, NO_FLIP)).toBe(0);
    expect(frameAngle(DEFAULT_FRAME)).toBe(0);
    expect(clampFrame(FREE)).toEqual(FREE);
  });
});

describe('the fine angle control', () => {
  it('is enabled only when every selected photo is placed freely, and says why not', () => {
    expect(tiltControl([{ frame: FREE, flip: NO_FLIP }])).toEqual({ enabled: true, blocked: null, value: 0 });
    expect(tiltControl([{ frame: DEFAULT_FRAME, flip: NO_FLIP }]).blocked).toBe(
      'Turn on Free placement to straighten the photo by a few degrees.',
    );
    const many = tiltControl([
      { frame: FREE, flip: NO_FLIP },
      { frame: DEFAULT_FRAME, flip: NO_FLIP },
      { frame: DEFAULT_FRAME, flip: NO_FLIP },
      { frame: FREE, flip: NO_FLIP },
      { frame: FREE, flip: NO_FLIP },
    ]);
    expect(many.enabled).toBe(false);
    expect(many.blocked).toMatch(/^2 of 5 selected photos are not placed freely/);
  });

  it('shows one angle, or Mixed when they differ, as each photo looks', () => {
    const a = tiltFrame(FREE, 2, NO_FLIP);
    const b = tiltFrame(FREE, 2, MIRRORED);
    expect(
      tiltControl([
        { frame: a, flip: NO_FLIP },
        { frame: b, flip: MIRRORED },
      ]).value,
    ).toBe(2);
    expect(
      tiltControl([
        { frame: a, flip: NO_FLIP },
        { frame: FREE, flip: NO_FLIP },
      ]).value,
    ).toBe('mixed');
  });

  it('says and reads angles as people type them', () => {
    expect(formatTilt(-2.5)).toBe('−2.5°');
    expect(formatTilt(0)).toBe('0.0°');
    expect(parseTilt('-3')).toBe(-3);
    expect(parseTilt('−2,5°')).toBe(-2.5);
    expect(parseTilt(' 1.5 ° ')).toBe(1.5);
    expect(parseTilt('')).toBeNull();
    expect(parseTilt('abc')).toBeNull();
  });
});
