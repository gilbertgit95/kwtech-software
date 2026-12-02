import { type FullScreenKeyPress, fullScreenKeyAction, insetsOf } from '../src/react/view/full-screen.js';

function press(key: string, extra: Partial<FullScreenKeyPress> = {}): FullScreenKeyPress {
  return {
    key,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    repeat: false,
    defaultPrevented: false,
    typing: false,
    popupOpen: false,
    ...extra,
  };
}

/** Full screen on the Apps page (#271): which key presses are the page's, and the animation's geometry. */
describe('full screen keys', () => {
  it('F enters, and F again leaves', () => {
    expect(fullScreenKeyAction(press('f'), false)).toBe('enter');
    expect(fullScreenKeyAction(press('F'), true)).toBe('leave');
  });

  it('Esc leaves full screen, and does nothing outside it', () => {
    expect(fullScreenKeyAction(press('Escape'), true)).toBe('leave');
    expect(fullScreenKeyAction(press('Escape'), false)).toBeNull();
  });

  it('⚠ leaves an f typed into an app alone', () => {
    expect(fullScreenKeyAction(press('f', { typing: true }), false)).toBeNull();
    expect(fullScreenKeyAction(press('f', { typing: true }), true)).toBeNull();
  });

  it('⚠ leaves an Esc that closes an app’s menu or dialog alone', () => {
    expect(fullScreenKeyAction(press('Escape', { popupOpen: true }), true)).toBeNull();
    expect(fullScreenKeyAction(press('Escape', { defaultPrevented: true }), true)).toBeNull();
  });

  it('leaves shortcuts with Ctrl, ⌘ or Alt to the browser and the apps', () => {
    expect(fullScreenKeyAction(press('f', { ctrlKey: true }), false)).toBeNull();
    expect(fullScreenKeyAction(press('f', { metaKey: true }), false)).toBeNull();
    expect(fullScreenKeyAction(press('f', { altKey: true }), false)).toBeNull();
  });

  it('toggles once for a key held down, never flickering', () => {
    expect(fullScreenKeyAction(press('f', { repeat: true }), true)).toBeNull();
  });

  it('ignores every other key', () => {
    expect(fullScreenKeyAction(press('g'), false)).toBeNull();
    expect(fullScreenKeyAction(press('Enter'), true)).toBeNull();
  });
});

describe('where the layout grows from', () => {
  it('measures each edge from the same edge of the window, in whole pixels', () => {
    expect(insetsOf({ top: 56.4, left: 240, right: 1900, bottom: 1060.6 }, { width: 1920, height: 1080 })).toEqual({
      top: 56,
      left: 240,
      right: 20,
      bottom: 19,
    });
  });

  it('never goes negative for a box that runs past the window', () => {
    expect(insetsOf({ top: -10, left: -5, right: 2000, bottom: 1200 }, { width: 1920, height: 1080 })).toEqual({
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
    });
  });
});
