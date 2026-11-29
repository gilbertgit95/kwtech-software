import { type StudioFlip, type StudioFrame, seenTilt } from '../../domain/slot-fit.js';

/**
 * What the fine-angle control shows for the selected photos (issue #244),
 * worked out apart from React so it is tested.
 *
 * ⚠ THE ANGLE NEEDS FREE PLACEMENT (`StudioFrame.tilt`). The control is shown
 * either way, and disabled until EVERY selected photo is placed freely: one
 * covering photo among them could not take the angle, and a slider that moved
 * only some of the photos it was over would be a lie. `blocked` says why, with
 * the next step, as every refusal in the app does.
 */
export interface StudioTiltControl {
  /** Whether the slider, the field and Reset angle may be used. */
  enabled: boolean;
  /** Why they may not, and what to do: null when enabled. */
  blocked: string | null;
  /**
   * The angle the selection shows, as it LOOKS on the sheet (clockwise
   * positive); `mixed` when the photos differ. The slider rests at 0 then.
   */
  value: number | 'mixed';
}

/** One selected photo: its cell's frame, and how it is mirrored there (`frameFlip`). */
export interface StudioTiltTarget {
  frame: StudioFrame;
  flip: StudioFlip;
}

export function tiltControl(targets: readonly StudioTiltTarget[]): StudioTiltControl {
  const covering = targets.filter((target) => !target.frame.free).length;
  const angles = new Set(targets.map((target) => seenTilt(target.frame, target.flip)));
  const value = angles.size > 1 ? 'mixed' : ([...angles][0] ?? 0);
  if (targets.length === 0) return { enabled: false, blocked: 'Select a photo to straighten it.', value: 0 };
  if (covering === 0) return { enabled: true, blocked: null, value };
  const blocked =
    targets.length === 1
      ? 'Turn on Free placement to straighten the photo by a few degrees.'
      : `${covering} of ${targets.length} selected photos are not placed freely. Turn on Free placement to straighten them by a few degrees.`;
  return { enabled: false, blocked, value };
}

/** An angle as the field says it: to a tenth, with a real minus sign and the degree sign (`−2.5°`). */
export function formatTilt(degrees: number): string {
  const text = (Math.round(degrees * 10) / 10).toFixed(1);
  return `${text.replace('-', '−')}°`;
}

/**
 * What the person typed in the field, as degrees: a minus sign of either kind,
 * a comma for the decimal point, a trailing degree sign. Null when it is not a
 * number, so the field puts its value back rather than guessing.
 */
export function parseTilt(typed: string): number | null {
  const cleaned = typed.trim().replace(/[−–]/g, '-').replace(',', '.').replace(/°$/, '').trim();
  if (cleaned === '' || !/^[-+]?(\d+\.?\d*|\.\d+)$/.test(cleaned)) return null;
  return Number(cleaned);
}
