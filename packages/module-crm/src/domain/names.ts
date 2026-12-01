/**
 * Names, notes and titles: what a contact or company may be called, and the
 * key that search and the duplicate hints compare.
 */

/** Long enough for "Ma. Cristina Dela Cruz-Santos (Tita Tina)", short enough for a receipt line. */
export const CRM_NAME_MAX = 120;
export const CRM_NOTE_MAX = 2000;
/** "Purchasing manager", "Owner". */
export const CRM_TITLE_MAX = 80;

/**
 * Control characters and the invisible formatting marks (zero-width spaces,
 * direction overrides): a name that LOOKS like "Mark" but is not would defeat
 * every duplicate hint, and a direction override reverses what a receipt prints.
 */
// biome-ignore lint/suspicious/noControlCharactersInRegex: these are exactly the characters refused.
const INVISIBLE = /[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁠-⁤﻿]/u;

export type PrepareResult<T> = T | { refused: 'invalid' };

/** A name tidied: spaces collapsed and trimmed. Refused when empty, too long or carrying invisible marks. */
export function prepareCrmName(raw: string): PrepareResult<{ name: string; nameKey: string }> {
  if (INVISIBLE.test(raw)) return { refused: 'invalid' };
  const name = raw.replace(/\s+/gu, ' ').trim();
  if (name === '' || [...name].length > CRM_NAME_MAX) return { refused: 'invalid' };
  return { name, nameKey: crmNameKey(name) };
}

/**
 * What two names are compared by: lower case, accents gone ("José" finds
 * "Jose"), spaces collapsed. ⚠ For search and hints only — two people with the
 * same key are still two people.
 */
export function crmNameKey(name: string): string {
  return name.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/gu, ' ').trim();
}

/** A note keeps its line breaks; only its ends are trimmed. Empty is fine. */
export function prepareCrmNote(raw: string): PrepareResult<{ note: string }> {
  const note = raw.trim();
  if ([...note].length > CRM_NOTE_MAX) return { refused: 'invalid' };
  // Line breaks and tabs are a note's own; every other control character is not.
  // biome-ignore lint/suspicious/noControlCharactersInRegex: these are exactly the characters refused.
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f‪-‮]/u.test(note)) return { refused: 'invalid' };
  return { note };
}

/** A title at a company. Empty is fine. */
export function prepareCrmTitle(raw: string): PrepareResult<{ title: string }> {
  if (INVISIBLE.test(raw)) return { refused: 'invalid' };
  const title = raw.replace(/\s+/gu, ' ').trim();
  if ([...title].length > CRM_TITLE_MAX) return { refused: 'invalid' };
  return { title };
}

/** Two or three letters for an avatar: "Mark Santos" → "MS", "Ünal" → "Ü". */
export function crmInitials(name: string): string {
  const words = name.trim().split(/\s+/u).filter(Boolean);
  const first = words[0];
  if (!first) return '?';
  const last = words.length > 1 ? words[words.length - 1] : undefined;
  const initials = [first, last].filter((word): word is string => word !== undefined).map((word) => [...word][0]);
  return initials.join('').toUpperCase();
}
