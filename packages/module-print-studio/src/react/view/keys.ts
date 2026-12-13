import {
  STUDIO_KEY_ACTIONS,
  type StudioKeyAction,
  type StudioKeymap,
  studioActionOf,
  studioKeyLabel,
} from '../../domain/keymap.js';
import type { StudioTurn } from '../../domain/slot-fit.js';

/**
 * What a key DOES, right now, on the Print screen and in the layout editor —
 * and what the bar at the bottom shows.
 *
 * The keymap (`domain/keymap.ts`) says which key is bound to which action;
 * this says what each action needs before it can act. A key only acts when it
 * has something to act on: Delete with no photo selected is not a shortcut,
 * and is not shown.
 *
 * ⚠ THE BAR IS DRAWN FROM THE SAME FUNCTIONS THE KEYS ASK, so it can never
 * advertise a key that does something else, or one that does nothing now.
 */

/** One entry on the bar: the key as a person reads it, what it does, and the press that does it when clicked. */
export interface StudioShortcut {
  /** As shown: "Del", "+", "← ↑ → ↓". */
  keys: string;
  label: string;
  /** The key name a click on the entry stands for. Absent for an entry that only explains (the arrows). */
  press?: string;
}

/** What each action is called on the bar — shorter than its name in settings, because the bar is one line. */
const BAR_LABELS: Record<StudioKeyAction, string> = {
  emptyCells: 'Empty',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  turnPhoto: 'Turn right',
  turnPhotoLeft: 'Turn left',
  resetPhoto: 'Reset',
  selectSamePhoto: 'Select same photo',
  selectAll: 'Select every photo',
  arrangeSame: 'Same photo',
  arrangeEach: 'One each',
  arrangePerPage: 'Per page',
  nextPage: 'Next page',
  previousPage: 'Previous page',
  download: 'Download',
  print: 'Print',
  undo: 'Undo',
  redo: 'Redo',
  redoAlt: 'Redo',
  removeCell: 'Remove',
  copyCell: 'Copy',
  turnCell: 'Turn',
  viewZoomIn: 'Zoom in',
  viewZoomOut: 'Zoom out',
  viewFit: 'Fit',
  undoLayout: 'Undo',
  redoLayout: 'Redo',
  redoLayoutAlt: 'Redo',
};

// ── the Print screen ─────────────────────────────────────────────────────────

/** How far an arrow moves a photo inside its cell, as a share of the cell: a nudge, or a push with Shift. */
const PHOTO_NUDGE = 0.02;
const PHOTO_PUSH = 0.1;
/** How much the zoom keys zoom a photo. */
const PHOTO_ZOOM_STEP = 0.1;

export type PrintKeyAction =
  | { kind: 'empty' }
  | { kind: 'zoom'; by: number }
  /** A quarter turn, the way it LOOKS on the sheet (`turnFrame`). */
  | { kind: 'turn'; toward: StudioTurn }
  | { kind: 'reset' }
  /** As shares of the cell: positive `dx` moves the photo right. */
  | { kind: 'move'; dx: number; dy: number }
  | { kind: 'select'; what: 'photo' | 'all' | 'none' }
  | { kind: 'arrange'; mode: 'same' | 'sequence' | 'per_page' }
  | { kind: 'page'; by: 1 | -1 }
  | { kind: 'output'; how: 'download' | 'print' }
  | { kind: 'undo' }
  | { kind: 'redo' };

/** What is on the Print screen right now — all a key needs to know whether it has anything to do. */
export interface PrintKeyContext {
  /** Selected cells. */
  selected: number;
  /** Selected cells that hold a photo. */
  filledSelected: number;
  /** Cells holding a photo, on every page. */
  filled: number;
  /** Photos in the tray. */
  photos: number;
  pages: number;
  /** The page being shown, from 0. */
  pageIndex: number;
  /** Whether there is a change to undo, and one to redo (issue #52). */
  canUndo: boolean;
  canRedo: boolean;
}

/** What a bound action does on the Print screen now, or null when it has nothing to act on. */
function printAction(action: StudioKeyAction, context: PrintKeyContext): PrintKeyAction | null {
  const framing = context.filledSelected > 0;
  switch (action) {
    case 'emptyCells':
      return framing ? { kind: 'empty' } : null;
    case 'zoomIn':
      return framing ? { kind: 'zoom', by: PHOTO_ZOOM_STEP } : null;
    case 'zoomOut':
      return framing ? { kind: 'zoom', by: -PHOTO_ZOOM_STEP } : null;
    case 'turnPhoto':
      return framing ? { kind: 'turn', toward: 'right' } : null;
    case 'turnPhotoLeft':
      return framing ? { kind: 'turn', toward: 'left' } : null;
    case 'resetPhoto':
      return framing ? { kind: 'reset' } : null;
    case 'selectSamePhoto':
      return framing ? { kind: 'select', what: 'photo' } : null;
    case 'selectAll':
      return context.filled > 0 ? { kind: 'select', what: 'all' } : null;
    case 'arrangeSame':
      return context.photos > 0 ? { kind: 'arrange', mode: 'same' } : null;
    case 'arrangeEach':
      return context.photos > 0 ? { kind: 'arrange', mode: 'sequence' } : null;
    case 'arrangePerPage':
      return context.photos > 0 ? { kind: 'arrange', mode: 'per_page' } : null;
    case 'nextPage':
      return context.pageIndex < context.pages - 1 ? { kind: 'page', by: 1 } : null;
    case 'previousPage':
      return context.pageIndex > 0 ? { kind: 'page', by: -1 } : null;
    case 'download':
      return context.filled > 0 ? { kind: 'output', how: 'download' } : null;
    case 'print':
      return context.filled > 0 ? { kind: 'output', how: 'print' } : null;
    case 'undo':
      return context.canUndo ? { kind: 'undo' } : null;
    case 'redo':
    case 'redoAlt':
      return context.canRedo ? { kind: 'redo' } : null;
    // The editor's actions mean nothing on this screen.
    case 'removeCell':
    case 'copyCell':
    case 'turnCell':
    case 'viewZoomIn':
    case 'viewZoomOut':
    case 'viewFit':
    case 'undoLayout':
    case 'redoLayout':
    case 'redoLayoutAlt':
      return null;
  }
}

/** What a key does on the Print screen right now, or null when it has nothing to act on. */
export function printKeyAction(
  key: string | null,
  context: PrintKeyContext,
  keymap: StudioKeymap,
): PrintKeyAction | null {
  if (key === null) return null;
  // The fixed keys first: they are not in the keymap, so no rebinding can take them away.
  if (key === 'Escape') return context.selected > 0 ? { kind: 'select', what: 'none' } : null;
  const move = arrowMove(key, PHOTO_NUDGE, PHOTO_PUSH);
  if (move) return context.filledSelected > 0 ? move : null;
  const action = studioActionOf(key, 'print', keymap);
  return action ? printAction(action, context) : null;
}

/** The order the Print screen's actions take on the bar: what acts on the selection first. */
const PRINT_BAR_ORDER: readonly StudioKeyAction[] = [
  'emptyCells',
  'zoomIn',
  'zoomOut',
  'turnPhotoLeft',
  'turnPhoto',
  'resetPhoto',
  'selectSamePhoto',
  'selectAll',
  'arrangeSame',
  'arrangeEach',
  'arrangePerPage',
  'nextPage',
  'previousPage',
  'download',
  'print',
  'undo',
  'redo',
];

/**
 * The bar shows one Redo, its first key. ⚠ Both keys still work, and settings lists both (`KEYMAP_GROUPS`): the
 * second is only left off the bar, which is one line and would say "Redo" twice.
 */
const BAR_SECOND_KEYS: ReadonlySet<StudioKeyAction> = new Set(['redoAlt', 'redoLayoutAlt']);

/** The bar on the Print screen: the keys that do something RIGHT NOW, the most useful first. */
export function printShortcutBar(context: PrintKeyContext, keymap: StudioKeymap): StudioShortcut[] {
  const bar: StudioShortcut[] = [];
  for (const action of PRINT_BAR_ORDER) {
    if (BAR_SECOND_KEYS.has(action) || printAction(action, context) === null) continue;
    bar.push({ keys: studioKeyLabel(keymap[action]), label: BAR_LABELS[action], press: keymap[action] });
    // The arrows are four keys with one meaning: one entry, after the framing keys, that only explains.
    if (action === 'resetPhoto') bar.push({ keys: '← ↑ → ↓', label: 'Move photo' });
  }
  if (context.selected > 0) bar.push({ keys: 'Esc', label: 'Deselect', press: 'Escape' });
  return bar;
}

// ── the poster (#329) ────────────────────────────────────────────────────────

/**
 * What the poster screen has right now. ⚠ THE PRINT SCREEN'S KEYS, not a
 * keymap of their own: zoom, turn, reset and the arrows mean the same on one
 * photo across many sheets as on a photo in a cell, so a shop's rebinding
 * reaches both. What has no meaning here (empty, arrange, pages) does nothing
 * and is not on the bar.
 */
export interface PosterKeyContext {
  /** Whether a photo is on the poster. */
  photo: boolean;
  /** Sheets selected (for printing only those). */
  selected: number;
  /** Sheets in the poster. */
  sheets: number;
  canUndo: boolean;
  canRedo: boolean;
}

/** What a poster key does: the photo's framing (a move is a share of the POSTER), the sheets, the output. */
export type PosterKeyAction =
  | Extract<PrintKeyAction, { kind: 'zoom' | 'turn' | 'reset' | 'move' | 'output' | 'undo' | 'redo' }>
  | { kind: 'select'; what: 'all' | 'none' };

function posterAction(action: StudioKeyAction, context: PosterKeyContext): PosterKeyAction | null {
  const photo = context.photo;
  switch (action) {
    case 'zoomIn':
      return photo ? { kind: 'zoom', by: PHOTO_ZOOM_STEP } : null;
    case 'zoomOut':
      return photo ? { kind: 'zoom', by: -PHOTO_ZOOM_STEP } : null;
    case 'turnPhoto':
      return photo ? { kind: 'turn', toward: 'right' } : null;
    case 'turnPhotoLeft':
      return photo ? { kind: 'turn', toward: 'left' } : null;
    case 'resetPhoto':
      return photo ? { kind: 'reset' } : null;
    case 'selectAll':
      return context.sheets > 1 ? { kind: 'select', what: 'all' } : null;
    case 'download':
      return photo ? { kind: 'output', how: 'download' } : null;
    case 'print':
      return photo ? { kind: 'output', how: 'print' } : null;
    case 'undo':
      return context.canUndo ? { kind: 'undo' } : null;
    case 'redo':
    case 'redoAlt':
      return context.canRedo ? { kind: 'redo' } : null;
    // One photo, one page of sheets: nothing to empty, arrange or page through.
    case 'emptyCells':
    case 'selectSamePhoto':
    case 'arrangeSame':
    case 'arrangeEach':
    case 'arrangePerPage':
    case 'nextPage':
    case 'previousPage':
    case 'removeCell':
    case 'copyCell':
    case 'turnCell':
    case 'viewZoomIn':
    case 'viewZoomOut':
    case 'viewFit':
    case 'undoLayout':
    case 'redoLayout':
    case 'redoLayoutAlt':
      return null;
  }
}

/** What a key does on the poster screen right now, or null when it has nothing to act on. */
export function posterKeyAction(
  key: string | null,
  context: PosterKeyContext,
  keymap: StudioKeymap,
): PosterKeyAction | null {
  if (key === null) return null;
  if (key === 'Escape') return context.selected > 0 ? { kind: 'select', what: 'none' } : null;
  const move = arrowMove(key, PHOTO_NUDGE, PHOTO_PUSH);
  if (move) return context.photo ? move : null;
  const action = studioActionOf(key, 'print', keymap);
  return action ? posterAction(action, context) : null;
}

const POSTER_BAR_ORDER: readonly StudioKeyAction[] = [
  'zoomIn',
  'zoomOut',
  'turnPhotoLeft',
  'turnPhoto',
  'resetPhoto',
  'selectAll',
  'download',
  'print',
  'undo',
  'redo',
];

/** The poster's bar: the keys that do something now. "Select every sheet", not "every photo": there is one. */
export function posterShortcutBar(context: PosterKeyContext, keymap: StudioKeymap): StudioShortcut[] {
  const bar: StudioShortcut[] = [];
  for (const action of POSTER_BAR_ORDER) {
    if (posterAction(action, context) === null) continue;
    const label = action === 'selectAll' ? 'Select every sheet' : BAR_LABELS[action];
    bar.push({ keys: studioKeyLabel(keymap[action]), label, press: keymap[action] });
    if (action === 'resetPhoto') bar.push({ keys: '← ↑ → ↓', label: 'Move photo' });
  }
  if (context.selected > 0) bar.push({ keys: 'Esc', label: 'Deselect', press: 'Escape' });
  return bar;
}

// ── the layout editor ────────────────────────────────────────────────────────

export type EditorKeyAction =
  /** In whole steps: the editor decides how long a step is (1 mm, or 5 with Shift). */
  | { kind: 'move'; dx: number; dy: number }
  | { kind: 'remove' }
  | { kind: 'copy' }
  | { kind: 'turn' }
  | { kind: 'deselect' }
  | { kind: 'view'; zoom: 'in' | 'out' | 'fit' }
  | { kind: 'undo' }
  | { kind: 'redo' };

/** Whether the editor has a change to undo, and one to redo (issue #52). */
export interface StudioUndoAvailable {
  canUndo: boolean;
  canRedo: boolean;
}

/** Nothing to undo or redo: an editor just opened. */
export const NOTHING_TO_UNDO: StudioUndoAvailable = { canUndo: false, canRedo: false };

function editorAction(action: StudioKeyAction, selected: boolean, undo: StudioUndoAvailable): EditorKeyAction | null {
  switch (action) {
    case 'undoLayout':
      return undo.canUndo ? { kind: 'undo' } : null;
    case 'redoLayout':
    case 'redoLayoutAlt':
      return undo.canRedo ? { kind: 'redo' } : null;
    case 'viewZoomIn':
      return { kind: 'view', zoom: 'in' };
    case 'viewZoomOut':
      return { kind: 'view', zoom: 'out' };
    case 'viewFit':
      return { kind: 'view', zoom: 'fit' };
    case 'removeCell':
      return selected ? { kind: 'remove' } : null;
    case 'copyCell':
      return selected ? { kind: 'copy' } : null;
    case 'turnCell':
      return selected ? { kind: 'turn' } : null;
    default:
      // The Print screen's actions mean nothing here.
      return null;
  }
}

/** What a key does in the layout editor right now. `selected`: whether a cell is. */
export function editorKeyAction(
  key: string | null,
  selected: boolean,
  keymap: StudioKeymap,
  undo: StudioUndoAvailable = NOTHING_TO_UNDO,
): EditorKeyAction | null {
  if (key === null) return null;
  if (key === 'Escape') return selected ? { kind: 'deselect' } : null;
  // One step, or five with Shift: the editor turns steps into millimetres.
  const move = arrowMove(key, 1, 5);
  if (move) return selected ? move : null;
  const action = studioActionOf(key, 'editor', keymap);
  return action ? editorAction(action, selected, undo) : null;
}

const EDITOR_CELL_ORDER: readonly StudioKeyAction[] = ['removeCell', 'copyCell', 'turnCell'];
const EDITOR_VIEW_ORDER: readonly StudioKeyAction[] = ['viewZoomIn', 'viewZoomOut', 'viewFit'];
const EDITOR_UNDO_ORDER: readonly StudioKeyAction[] = ['undoLayout', 'redoLayout', 'redoLayoutAlt'];

/** The bar in the layout editor. */
export function editorShortcutBar(
  selected: boolean,
  keymap: StudioKeymap,
  undo: StudioUndoAvailable = NOTHING_TO_UNDO,
): StudioShortcut[] {
  const entry = (action: StudioKeyAction): StudioShortcut => ({
    keys: studioKeyLabel(keymap[action]),
    label: BAR_LABELS[action],
    press: keymap[action],
  });
  // Only what can be done now: Undo once there is a change, Redo once there is an undo.
  const history = EDITOR_UNDO_ORDER.filter(
    (action) => !BAR_SECOND_KEYS.has(action) && editorAction(action, selected, undo) !== null,
  ).map(entry);
  const view = [...EDITOR_VIEW_ORDER.map(entry), ...history];
  if (!selected) return view;
  return [
    { keys: '← ↑ → ↓', label: 'Move 1 mm' },
    { keys: 'Shift ← →', label: 'Move 5 mm' },
    ...EDITOR_CELL_ORDER.map(entry),
    { keys: 'Esc', label: 'Deselect', press: 'Escape' },
    ...view,
  ];
}

/** An arrow key as a move: `small` a step, `large` with Shift. Null for any other key. */
function arrowMove(key: string, small: number, large: number): { kind: 'move'; dx: number; dy: number } | null {
  const far = key.startsWith('Shift+');
  const step = far ? large : small;
  switch (far ? key.slice('Shift+'.length) : key) {
    case 'ArrowLeft':
      return { kind: 'move', dx: -step, dy: 0 };
    case 'ArrowRight':
      return { kind: 'move', dx: step, dy: 0 };
    case 'ArrowUp':
      return { kind: 'move', dx: 0, dy: -step };
    case 'ArrowDown':
      return { kind: 'move', dx: 0, dy: step };
    default:
      return null;
  }
}

/** Inputs nobody types text into: a slider, a tick box, a colour. */
const UNTYPED_INPUTS: ReadonlySet<string> = new Set(['range', 'checkbox', 'radio', 'color', 'button', 'file']);

/**
 * Whether a press should be left alone because somebody is typing or choosing
 * in a field: a "D" in the copies box is a letter, and an arrow on a slider
 * moves the slider. Escape is the exception — it means "let go" everywhere.
 *
 * ⚠ CTRL ON A FIELD WITH NO TEXT IS THE SCREEN'S. After a slider is dragged
 * the focus stays on it, and Ctrl+Z there must undo the slider's change: the
 * browser has nothing of its own to undo in a slider. In a text field Ctrl+Z
 * stays the field's own, and undoes the typing (issue #52).
 */
export function isTypingTarget(tagName: string, key: string | null, inputType?: string): boolean {
  if (key === 'Escape') return false;
  const untyped = tagName === 'SELECT' || (tagName === 'INPUT' && UNTYPED_INPUTS.has(inputType ?? ''));
  if (untyped && key?.startsWith('Ctrl+')) return false;
  return tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT';
}

/** The settings screen's groups: each screen's actions, in the order its bar shows them. */
export const KEYMAP_GROUPS: readonly { zone: string; title: string; actions: readonly StudioKeyAction[] }[] = [
  { zone: 'print', title: 'Printing photos', actions: [...PRINT_BAR_ORDER, 'redoAlt'] },
  {
    zone: 'editor',
    title: 'Making a layout',
    actions: [...EDITOR_CELL_ORDER, ...EDITOR_VIEW_ORDER, ...EDITOR_UNDO_ORDER],
  },
];

/** An action's full name, as the settings screen lists it. */
export function actionLabel(action: StudioKeyAction): string {
  return STUDIO_KEY_ACTIONS[action].label;
}
