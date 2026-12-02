/**
 * Full screen on the Apps page (#271): the layout alone, filling the window,
 * with the drawer, the header, the app list and the toolbar out of sight.
 * Pure, so the keyboard rules and the animation's geometry are tested without
 * a DOM; `use-full-screen.ts` is the browser side.
 */

/**
 * Where the toggle is offered: a desktop. Wide, and driven by a mouse or a
 * trackpad.
 *
 * Desktop only, at the owner's choice (#271). A phone or a tablet has no
 * drawer worth hiding — the mobile layout already gives the page the screen —
 * and its browser's own full screen is unreliable (iPhone Safari has none for
 * a page). `hover` and `pointer` keep out a tablet held sideways, which is
 * wide enough to pass on width alone.
 */
export const FULL_SCREEN_MEDIA = '(min-width: 1024px) and (hover: hover) and (pointer: fine)';

/**
 * How long the layout takes to grow into the window, or shrink back.
 * Milliseconds. Long enough to be seen as a movement, short enough that
 * nobody waits for it.
 */
export const FULL_SCREEN_TRANSITION_MS = 250;

/**
 * How long the exit button stays visible after the mouse last moved.
 * Milliseconds. It hides so it does not sit over the app's own top corner.
 */
export const FULL_SCREEN_EXIT_IDLE_MS = 2500;

/** A key press, reduced to what decides it. */
export interface FullScreenKeyPress {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  /** Held down: one press, one toggle, never a flicker. */
  repeat: boolean;
  /** Something inside an app already handled it. */
  defaultPrevented: boolean;
  /** The focus is in a text field, an editor or anything else that types. */
  typing: boolean;
  /** A menu, a list or a dialog is open, and Esc belongs to it. */
  popupOpen: boolean;
}

export type FullScreenKeyAction = 'enter' | 'leave' | null;

/**
 * What a key press does to full screen: `F` toggles, `Esc` leaves.
 *
 * ⚠ Every refusal here is a press that belongs to somebody else. An app
 * inside the layout is a whole program — notes, a document editor, a POS — and
 * an `f` typed into it, or an `Esc` that closes its menu, must never also
 * throw the page out of full screen. So a press that was handled, typed, held,
 * or chorded with Ctrl / ⌘ / Alt (the browser's and the app's own shortcuts)
 * is left alone.
 */
export function fullScreenKeyAction(press: FullScreenKeyPress, on: boolean): FullScreenKeyAction {
  if (press.defaultPrevented || press.repeat || press.typing) return null;
  if (press.ctrlKey || press.metaKey || press.altKey) return null;
  if (press.key === 'Escape') return on && !press.popupOpen ? 'leave' : null;
  if (press.key === 'f' || press.key === 'F') return on ? 'leave' : 'enter';
  return null;
}

/** The distance of each edge of a box from the same edge of the window, in pixels. */
export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

/**
 * Where the layout sits on the page, as insets from the window's edges: the
 * start of the animation into full screen and the end of the one out of it.
 *
 * Insets rather than a scale: the layout really resizes through the movement,
 * so every app inside lays itself out at each size (its container queries
 * included) instead of being stretched like a picture and snapping at the end.
 */
export function insetsOf(
  box: { top: number; right: number; bottom: number; left: number },
  window: { width: number; height: number },
): Insets {
  return {
    top: Math.max(0, Math.round(box.top)),
    left: Math.max(0, Math.round(box.left)),
    right: Math.max(0, Math.round(window.width - box.right)),
    bottom: Math.max(0, Math.round(window.height - box.bottom)),
  };
}
