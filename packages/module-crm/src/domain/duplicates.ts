import { crmNameKey } from './names.js';

/**
 * POSSIBLE DUPLICATES — a hint, never a rule (#250). Two people may share a
 * name; the list only puts the likely ones in front of a person who can judge.
 * Nothing is blocked and nothing is stored.
 */

/** Why a record is offered as a possible duplicate. */
export type CrmDuplicateReason =
  | 'same_name'
  | 'similar_name'
  | 'same_phone'
  | 'same_email'
  | 'same_detail'
  /** A company's org number or TIN, in the same country (#268). */
  | 'same_registration'
  | 'same_tax_id';

export const CRM_DUPLICATE_REASON_LABELS: Readonly<Record<CrmDuplicateReason, string>> = {
  same_name: 'Same name',
  similar_name: 'Similar name',
  same_phone: 'Same phone',
  same_email: 'Same e-mail',
  same_detail: 'Same detail',
  same_registration: 'Same org number',
  same_tax_id: 'Same TIN',
};

/** At most this many records in a duplicates list: past that it is a search, not a hint. */
export const CRM_DUPLICATES_MAX = 6;

/** A name is only compared when it has something to compare: "A" matches half the list. */
export const CRM_DUPLICATE_NAME_MIN = 3;

/**
 * The name keys worth looking up for a candidate name: the whole key, and its
 * first word when that is long enough to mean something. Sent to the server
 * as `startsWith` conditions.
 */
export function crmDuplicateNameProbes(name: string): readonly string[] {
  const key = crmNameKey(name);
  if (key.length < CRM_DUPLICATE_NAME_MIN) return [];
  const first = key.split(' ')[0] ?? '';
  return first.length >= CRM_DUPLICATE_NAME_MIN && first !== key ? [key, first] : [key];
}

/**
 * How a found name compares with the candidate's: the same key, or one whose
 * words all appear in the other ("Mark Santos" and "Mark A. Santos").
 */
export function crmNameLikeness(candidate: string, found: string): 'same_name' | 'similar_name' | null {
  const a = crmNameKey(candidate);
  const b = crmNameKey(found);
  if (a.length < CRM_DUPLICATE_NAME_MIN || b === '') return null;
  if (a === b) return 'same_name';
  const wordsA = words(a);
  const wordsB = words(b);
  const [shorter, longer] = wordsA.length <= wordsB.length ? [wordsA, wordsB] : [wordsB, wordsA];
  if (shorter.length === 0) return null;
  // "mark" against "mark santos": one shared first word is similar enough to show.
  if (shorter.every((word) => longer.includes(word))) return 'similar_name';
  return null;
}

function words(key: string): string[] {
  return key
    .replace(/[^\p{L}\p{N} ]/gu, '')
    .split(' ')
    .filter((word) => word.length > 0);
}

/** How strongly each reason says "same person": a shared phone or e-mail most. */
const REASON_WEIGHT: Readonly<Record<CrmDuplicateReason, number>> = {
  same_phone: 4,
  same_email: 4,
  same_detail: 3,
  // An org number or a TIN is the company's own id: the strongest sign there is.
  same_registration: 5,
  same_tax_id: 5,
  same_name: 2,
  similar_name: 1,
};

/** A record found by name or detail, with what matched. */
export interface CrmDuplicateHit {
  id: string;
  name: string;
  reasons: readonly CrmDuplicateReason[];
}

/**
 * Ranks the hits: shared phones and e-mails first (the strongest sign), then
 * the same name, then a similar one; alphabetical within a rank. Capped.
 */
export function rankCrmDuplicates(hits: readonly CrmDuplicateHit[]): readonly CrmDuplicateHit[] {
  const weight = (hit: CrmDuplicateHit): number => Math.max(...hit.reasons.map((reason) => REASON_WEIGHT[reason]));
  return [...hits]
    .filter((hit) => hit.reasons.length > 0)
    .sort((a, b) => weight(b) - weight(a) || a.name.localeCompare(b.name))
    .slice(0, CRM_DUPLICATES_MAX);
}
