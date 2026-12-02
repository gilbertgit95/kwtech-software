'use client';

import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useWideScreen } from './components/ui.js';
import {
  FULL_SCREEN_MEDIA,
  FULL_SCREEN_TRANSITION_MS,
  fullScreenKeyAction,
  type Insets,
  insetsOf,
  NO_INSETS,
} from './view/full-screen.js';

/** What the Apps page needs to offer full screen (#271). */
export interface FullScreenControl {
  /** Offered here at all: a desktop (`FULL_SCREEN_MEDIA`). False on the server and the first render. */
  available: boolean;
  /** The layout is drawn over the whole window. */
  on: boolean;
  enter(): void;
  leave(): void;
}

/**
 * Full screen for the Apps page's layout.
 *
 * HOW IT HIDES WHAT IT CANNOT REACH. The drawer and the header are the app's,
 * and a module cannot touch them (PLAN §9). So nothing is hidden at all: the
 * `frame` — the box around the layout — becomes `position: fixed` over the
 * whole window, above the drawer, the header, the app list and the toolbar,
 * and they are simply covered. The `slot` it sits in stays in the page, which
 * is what the layout grows from and shrinks back to.
 *
 * ⚠ THE APPS ARE NEVER REMOUNTED. Only the frame's class changes; the subtree
 * under it is the same elements throughout, so an open note, a half-typed
 * order and a live subscription all survive the trip.
 *
 * The browser's own full screen is asked for as well, on the WHOLE document,
 * not the frame: menus and popovers portal into `<body>`, and an element in
 * full screen would leave them outside it, invisible. Refused (no gesture, an
 * iframe, a policy), the page still fills the window, which is the part that
 * matters.
 */
export function useFullScreen(
  frame: RefObject<HTMLDivElement | null>,
  slot: RefObject<HTMLDivElement | null>,
): FullScreenControl {
  const available = useWideScreen(FULL_SCREEN_MEDIA);
  const [on, setOn] = useState(false);
  /** The browser's full screen is ours to undo: entered by `enter`, not by the person's F11. */
  const ownsBrowser = useRef(false);
  /** A shrink back is running; a second leave must not start another. */
  const leaving = useRef(false);
  /** Where the next render's grow starts from, measured before the frame left the page. */
  const growFrom = useRef<Insets | null>(null);

  const enter = useCallback(() => {
    if (!available || on) return;
    const box = slot.current?.getBoundingClientRect();
    growFrom.current = box ? insetsOf(box, viewport()) : null;
    setOn(true);
    /*
     * Here and not in an effect: the browser grants full screen only inside the
     * click or key press that asked for it.
     */
    const root = document.documentElement;
    if (document.fullscreenElement || typeof root.requestFullscreen !== 'function') return;
    root.requestFullscreen().then(
      () => {
        ownsBrowser.current = true;
      },
      () => {
        // Refused: the window-filling layout is the fallback, and nothing else needs to know.
      },
    );
  }, [available, on, slot]);

  const leave = useCallback(() => {
    if (!on || leaving.current) return;
    leaving.current = true;
    const finish = () => {
      leaving.current = false;
      setOn(false);
    };
    void (async () => {
      if (ownsBrowser.current) {
        ownsBrowser.current = false;
        /*
         * Awaited, so the shrink is measured in the window it ends in: the slot's
         * place on the page moves when the browser's bars come back.
         */
        if (document.fullscreenElement) await document.exitFullscreen().catch(() => undefined);
      }
      const element = frame.current;
      const box = slot.current?.getBoundingClientRect();
      if (!element || !box || reducedMotion()) {
        finish();
        return;
      }
      await nextFrame();
      const animation = element.animate([insetFrame(NO_INSETS), insetFrame(insetsOf(box, viewport()))], {
        duration: FULL_SCREEN_TRANSITION_MS,
        easing: 'cubic-bezier(0.32, 0.72, 0, 1)',
      });
      animation.onfinish = finish;
      animation.oncancel = finish;
    })();
  }, [on, frame, slot]);

  // The grow, once the frame is fixed: from where the layout was to the window's edges.
  useLayoutEffect(() => {
    const from = growFrom.current;
    growFrom.current = null;
    if (!on || !from || reducedMotion()) return;
    frame.current?.animate([insetFrame(from), insetFrame(NO_INSETS)], {
      duration: FULL_SCREEN_TRANSITION_MS,
      easing: 'cubic-bezier(0.32, 0.72, 0, 1)',
    });
  }, [on, frame]);

  /*
   * ⚠ THE TWO NEVER DISAGREE. The browser's Esc (or F11) leaves its full
   * screen without a key event reaching the page; following it here is what
   * stops the layout staying over a window that is no longer full screen.
   */
  useEffect(() => {
    if (!on) return;
    const follow = () => {
      if (document.fullscreenElement || !ownsBrowser.current) return;
      ownsBrowser.current = false;
      leave();
    };
    document.addEventListener('fullscreenchange', follow);
    return () => document.removeEventListener('fullscreenchange', follow);
  }, [on, leave]);

  // F toggles, Esc leaves — unless the press belongs to an app inside (see `fullScreenKeyAction`).
  useEffect(() => {
    if (!available) return;
    const onKey = (event: KeyboardEvent) => {
      const action = fullScreenKeyAction(
        {
          key: event.key,
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          altKey: event.altKey,
          repeat: event.repeat,
          defaultPrevented: event.defaultPrevented,
          typing: isTyping(event.target),
          popupOpen: popupOpen(),
        },
        on,
      );
      if (!action) return;
      event.preventDefault();
      if (action === 'enter') enter();
      else leave();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [available, on, enter, leave]);

  // A window narrowed past a desktop's width, mid full screen: out at once, nothing to animate towards.
  useEffect(() => {
    if (available || !on) return;
    if (ownsBrowser.current && document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    ownsBrowser.current = false;
    setOn(false);
  }, [available, on]);

  // Leaving the page (the browser's Back) must not leave the browser in full screen behind it.
  useEffect(
    () => () => {
      if (ownsBrowser.current && document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    },
    [],
  );

  return { available, on, enter, leave };
}

function viewport(): { width: number; height: number } {
  return { width: window.innerWidth, height: window.innerHeight };
}

function insetFrame(insets: Insets): Keyframe {
  return {
    top: `${insets.top}px`,
    right: `${insets.right}px`,
    bottom: `${insets.bottom}px`,
    left: `${insets.left}px`,
  };
}

/** People who turned animations off get the change at once (#271). */
function reducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

/** Focus in something that takes typing: there, `f` is a letter. */
function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT';
}

/**
 * A menu, list, popover or dialog is open somewhere, so Esc is closing IT.
 *
 * Read from the page rather than tracked: the popups belong to the apps inside
 * and to `web-ui`, and Radix closes its own on a capture-phase listener that
 * runs before this one, while its element is still in the page.
 */
function popupOpen(): boolean {
  return (
    document.querySelector('dialog[open], [role="menu"], [role="listbox"], [data-radix-popper-content-wrapper]') !==
    null
  );
}
