/**
 * The five groups every option of the Layout and Print tabs belongs to
 * (issue #245), in their one order: from the paper down to the photo, then
 * what comes out.
 *
 * ## ⚠ ONE GROUP PER OPTION, THE SAME PLACE ON BOTH TABS
 *
 * Before, paper settings were in two places, cut lines in two, and a photo's
 * zoom sat on the sheet's edge while its brightness sat in the left column, so
 * nobody could tell what a control changed — the whole sheet, the selected
 * cells, or the photo. Each group now says what it applies to, has a colour
 * and an icon of its own, and sits in the same panel on both tabs:
 *
 *   left   the sheet:         Paper, Layout (always shown, whatever is selected)
 *   right  what you clicked:  Cell, then Image (or Text)
 *   right, at the foot:       Output, always in view
 *
 * The sheet repeats the colours: selected cells are outlined in the Cell
 * colour (`STUDIO_GROUP_INK`).
 */

export type StudioGroupKey = 'paper' | 'layout' | 'cell' | 'image' | 'output';

export interface StudioGroup {
  key: StudioGroupKey;
  /** Its place in the order, 1 to 5. */
  order: number;
  name: string;
  /** What it changes, said under its name. A group may say it more exactly for the moment ("The 2 selected cells"). */
  appliesTo: string;
}

export const STUDIO_GROUPS: Readonly<Record<StudioGroupKey, StudioGroup>> = {
  paper: { key: 'paper', order: 1, name: 'Paper', appliesTo: 'The whole sheet' },
  layout: { key: 'layout', order: 2, name: 'Layout', appliesTo: 'Every cell on the sheet' },
  cell: { key: 'cell', order: 3, name: 'Cell', appliesTo: 'The selected cells' },
  image: { key: 'image', order: 4, name: 'Image', appliesTo: 'The photo in these cells' },
  output: { key: 'output', order: 5, name: 'Output', appliesTo: 'What is printed' },
};

/** The groups in their order. */
export const STUDIO_GROUP_ORDER: readonly StudioGroupKey[] = ['paper', 'layout', 'cell', 'image', 'output'];

/**
 * Each group's colour as drawn ON THE SHEET (outlines, handles). Literal, like
 * the paper itself: the sheet is a picture of paper, the same in every theme.
 * The panels draw the same hues from their own classes (`group-card.tsx`).
 */
export const STUDIO_GROUP_INK: Readonly<Record<StudioGroupKey, string>> = {
  paper: '#2563eb',
  layout: '#0d9488',
  cell: '#7c3aed',
  image: '#ea580c',
  output: '#6b7280',
};

/** "The selected cell" or "The 3 selected cells": what the Cell group applies to now. */
export function selectedCellsLabel(count: number): string {
  return count === 1 ? 'The selected cell' : `The ${count} selected cells`;
}

/** "1 cell selected" or "3 cells selected", the right panel's header. */
export function selectionTitle(count: number): string {
  return count === 1 ? '1 cell selected' : `${count} cells selected`;
}

/** One line from the parts that say something, for a folded group (`A4 portrait · margins 5 mm · no background`). */
export function groupSummary(parts: readonly (string | null | false | undefined)[]): string {
  return parts.filter((part): part is string => typeof part === 'string' && part.length > 0).join(' · ');
}
