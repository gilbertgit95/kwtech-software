import { isCrmCountryCode } from './countries.js';
import { crmNameKey } from './names.js';

/**
 * THE FIELDS BESIDE A NAME (#268): a country for both, a nickname and a
 * birthday for a person, an org number and a TIN for a company. Each one
 * optional; each with ONE validator the form runs under its field and the
 * server runs again.
 *
 * In an edit, `null`/absent means "unchanged" and an EMPTY string means
 * "clear it" — so a form can take a value away without a second operation.
 */

/** "Gigi", "Tita Tina". */
export const CRM_NICKNAME_MAX = 60;
/** SEC "CS201912345", DTI "1234567", a foreign "HRB 12345 B": long enough for any, short enough for a line. */
export const CRM_COMPANY_NUMBER_MAX = 40;
/** Born after this, or the year is a typo. */
export const CRM_BIRTH_YEAR_MIN = 1900;

// biome-ignore lint/suspicious/noControlCharactersInRegex: these are exactly the characters refused.
const INVISIBLE = /[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁠-⁤﻿]/u;

type Prepared<T> = T | { refused: 'invalid' };

/** A country code from the list, or null for none ('' clears). */
export function prepareCrmCountry(raw: string): Prepared<{ countryCode: string | null }> {
  const code = raw.trim().toUpperCase();
  if (code === '') return { countryCode: null };
  return isCrmCountryCode(code) ? { countryCode: code } : { refused: 'invalid' };
}

/** A nickname, tidied, with the key search compares. Empty is fine. */
export function prepareCrmNickname(raw: string): Prepared<{ nickname: string; nicknameKey: string }> {
  if (INVISIBLE.test(raw)) return { refused: 'invalid' };
  const nickname = raw.replace(/\s+/gu, ' ').trim();
  if ([...nickname].length > CRM_NICKNAME_MAX) return { refused: 'invalid' };
  return { nickname, nicknameKey: crmNameKey(nickname) };
}

/**
 * An org number or a TIN, tidied, with the KEY the duplicate hints compare:
 * letters and digits only, upper case — "123-456-789-000" and "123456789000"
 * are one TIN. Letters, digits, spaces and `- / .` only; empty is none.
 */
export function prepareCrmCompanyNumber(raw: string): Prepared<{ value: string | null; key: string | null }> {
  const value = raw.replace(/\s+/gu, ' ').trim();
  if (value === '') return { value: null, key: null };
  if ([...value].length > CRM_COMPANY_NUMBER_MAX) return { refused: 'invalid' };
  if (!/^[\p{L}\p{N} ./-]+$/u.test(value)) return { refused: 'invalid' };
  const key = value.replace(/[^\p{L}\p{N}]/gu, '').toUpperCase();
  return key === '' ? { refused: 'invalid' } : { value, key };
}

/** A birthday as stored: `YYYY-MM-DD`, or `--MM-DD` when the year is not known (ISO 8601). */
export interface CrmBirthday {
  year: number | null;
  month: number;
  day: number;
}

function daysIn(month: number, year: number | null): number {
  if (month === 2) return year === null || (year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

/** A birthday's parts, checked: a real day of a real month (29 February only in a leap year, or with no year). */
export function checkCrmBirthday(parts: CrmBirthday, todayYear: number): CrmBirthday | null {
  const { year, month, day } = parts;
  if (!Number.isInteger(month) || month < 1 || month > 12) return null;
  if (year !== null && (!Number.isInteger(year) || year < CRM_BIRTH_YEAR_MIN || year > todayYear)) return null;
  if (!Number.isInteger(day) || day < 1 || day > daysIn(month, year)) return null;
  return parts;
}

/** The stored text: `1990-03-05` or `--03-05`. */
export function formatCrmBirthdayValue(parts: CrmBirthday): string {
  const mm = String(parts.month).padStart(2, '0');
  const dd = String(parts.day).padStart(2, '0');
  return parts.year === null ? `--${mm}-${dd}` : `${String(parts.year).padStart(4, '0')}-${mm}-${dd}`;
}

/** The parts of a stored birthday, or null for one that is not in either form. */
export function parseCrmBirthday(value: string | null | undefined): CrmBirthday | null {
  if (!value) return null;
  const withYear = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(value);
  if (withYear) return { year: Number(withYear[1]), month: Number(withYear[2]), day: Number(withYear[3]) };
  const noYear = /^--(\d{2})-(\d{2})$/u.exec(value);
  if (noYear) return { year: null, month: Number(noYear[1]), day: Number(noYear[2]) };
  return null;
}

/**
 * A birthday as sent, checked and in its stored form; null for none ('' clears).
 * `todayYear` is passed in: a birthday in a later year is a typo.
 */
export function prepareCrmBirthday(raw: string, todayYear: number): Prepared<{ birthday: string | null }> {
  const value = raw.trim();
  if (value === '') return { birthday: null };
  const parts = parseCrmBirthday(value);
  const checked = parts ? checkCrmBirthday(parts, todayYear) : null;
  return checked ? { birthday: formatCrmBirthdayValue(checked) } : { refused: 'invalid' };
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

/** The month names, for a birthday's month choice and for reading one. */
export const CRM_MONTH_NAMES: readonly string[] = MONTHS;

/** "5 March" or "5 March 1990"; '' for none. */
export function crmBirthdayText(value: string | null | undefined): string {
  const parts = parseCrmBirthday(value);
  if (!parts) return '';
  const month = MONTHS[parts.month - 1] ?? '';
  return parts.year === null ? `${parts.day} ${month}` : `${parts.day} ${month} ${parts.year}`;
}
