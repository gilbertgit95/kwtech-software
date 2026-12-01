import { CRM_DEFAULT_COUNTRY, crmCountryName } from '../../domain/countries.js';
import { checkCrmBirthday, formatCrmBirthdayValue, parseCrmBirthday } from '../../domain/profile.js';
import { CRM_REFUSAL_MESSAGES } from '../../domain/refusals.js';

/**
 * The screens' rules for the fields beside a name (#268), as plain functions
 * so they are tested without rendering.
 */

/** A birthday as the form holds it: three boxes, each '' until chosen. */
export interface CrmBirthdayDraft {
  day: string;
  month: string;
  year: string;
}

export const EMPTY_BIRTHDAY: CrmBirthdayDraft = { day: '', month: '', year: '' };

/** The boxes for a stored birthday (or empty ones). */
export function birthdayDraftOf(value: string | null | undefined): CrmBirthdayDraft {
  const parts = parseCrmBirthday(value);
  if (!parts) return EMPTY_BIRTHDAY;
  return { day: String(parts.day), month: String(parts.month), year: parts.year === null ? '' : String(parts.year) };
}

/**
 * What the boxes mean: '' when all are empty (no birthday), the stored form
 * when a day and a month are chosen, or the sentence saying what is missing.
 */
export function birthdayFromDraft(draft: CrmBirthdayDraft, todayYear: number): { value: string } | { error: string } {
  const day = draft.day.trim();
  const month = draft.month.trim();
  const year = draft.year.trim();
  if (day === '' && month === '' && year === '') return { value: '' };
  if (day === '' || month === '') return { error: 'Pick both the day and the month, or clear the birthday.' };
  if (year !== '' && !/^\d{4}$/u.test(year)) return { error: 'The year is four digits, like 1990, or left empty.' };
  const parts = { day: Number(day), month: Number(month), year: year === '' ? null : Number(year) };
  const checked = checkCrmBirthday(parts, todayYear);
  return checked ? { value: formatCrmBirthdayValue(checked) } : { error: CRM_REFUSAL_MESSAGES.invalid_birthday };
}

/** How many days the day box offers: 29 for February with no year (a leap-day birthday is real). */
export function birthdayDayCount(month: string, year: string): number {
  const m = Number(month);
  if (m === 2) {
    const y = /^\d{4}$/u.test(year.trim()) ? Number(year) : null;
    return y === null || (y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)) ? 29 : 28;
  }
  return [4, 6, 9, 11].includes(m) ? 30 : 31;
}

/**
 * The country a list row names: only one OTHER than the shops' own. Every row
 * saying "Philippines" would be noise; the one saying "Japan" is the point.
 */
export function listCountry(code: string | null | undefined): string | null {
  if (!code || code === CRM_DEFAULT_COUNTRY) return null;
  return crmCountryName(code);
}

/** The nickname worth showing beside a name: none when it only repeats the name. */
export function shownNickname(name: string, nickname: string | null | undefined): string | null {
  const trimmed = nickname?.trim() ?? '';
  if (trimmed === '' || trimmed.toLowerCase() === name.trim().toLowerCase()) return null;
  return trimmed;
}

/**
 * The country a new contact's form starts with (#268): the company's when one
 * is chosen and it has one, else the shops' own. A company with NO country
 * still gives the default — "none" is something to choose, not to inherit.
 */
export function startingCountry(companyCountry: string | null | undefined): string {
  return companyCountry || CRM_DEFAULT_COUNTRY;
}
