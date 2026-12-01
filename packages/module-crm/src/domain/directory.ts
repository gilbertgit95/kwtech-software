import type { CrmDetailKind } from '../types.js';
import { CRM_PHONE_KINDS } from './details.js';
import type { CrmPickEntry } from './entries.js';

/**
 * THE DIRECTORY: what other apps (POS, books, booking, stock) see of the CRM
 * through their own ports (#252). Shapes only, and the decisions the server
 * and every picker share, so "which number does this entry use" has one
 * answer everywhere.
 *
 * ⚠ The other apps never import this package: their ports COPY these shapes
 * structurally, and the app's adapter maps one onto the other.
 */

/** One detail an entry can be reached by, with its id so a record can hold the exact one picked. */
export interface CrmDirectoryDetail {
  id: string;
  kind: CrmDetailKind;
  value: string;
  label: string;
  primary: boolean;
}

/** One way to pick a contact — "Mark (Personal)", "Mark (Company A)" — with the details that come with it. */
export interface CrmDirectoryEntry extends CrmPickEntry {
  /**
   * The entry's own details: the personal ones for "Personal"; for a company
   * entry, the ones Mark uses there, else his personal ones (#250: "falling
   * back to his personal ones when the relationship has none").
   */
  details: readonly CrmDirectoryDetail[];
}

/** One contact and every way to pick them, as a picker groups its results. */
export interface CrmDirectoryGroup {
  contactId: string;
  name: string;
  entries: readonly CrmDirectoryEntry[];
}

/** A possible duplicate of a quick add, laid out as the picker lays out a contact (#250). */
export interface CrmDirectoryDuplicate extends CrmDirectoryGroup {
  /** `same_name`, `similar_name`, `same_phone`, `same_email`, `same_detail`. */
  reasons: readonly string[];
}

/** What a linked record points at. */
export interface CrmDirectoryRef {
  contactId: string;
  companyId: string | null;
  detailId: string | null;
}

/**
 * What a reference reads as TODAY, for a screen, a report or a reprinted
 * receipt. Archived records still answer (marked): a linked id always
 * resolves (#250, "Records never lose their contact").
 */
export interface CrmDirectoryCurrent {
  contactId: string;
  companyId: string | null;
  detailId: string | null;
  contactName: string;
  contactArchived: boolean;
  companyName: string | null;
  companyArchived: boolean;
  /**
   * The picked detail's value; when it is archived or none was picked, the
   * entry's own contact line (`crmContactLine`). Null when the entry has none.
   */
  contact: string | null;
}

/** What a quick add from another app's picker sends. */
export interface CrmDirectoryDraft {
  name: string;
  phone?: string | null | undefined;
  email?: string | null | undefined;
  /** "Mark (Company A)": an existing company by name, or a new one. Blank for a personal contact. */
  companyName?: string | null | undefined;
}

/** How many groups one directory search answers: a picker, not a report. */
export const CRM_DIRECTORY_SEARCH_MAX = 20;
/** How many recently used contacts a picker offers before anything is typed. */
export const CRM_DIRECTORY_RECENT_MAX = 8;
/** How many references one lookup resolves: a page of a list, never a whole table. */
export const CRM_DIRECTORY_LOOKUP_MAX = 500;

/**
 * The kinds a record's ONE contact line may come from, in the order a counter
 * reaches for them: a phone, an e-mail, then a messaging account. An address
 * is never a contact line — nobody pays later "at 12 Rizal St."
 */
export const CRM_CONTACT_LINE_KINDS: readonly CrmDetailKind[] = [
  ...CRM_PHONE_KINDS,
  'email',
  'messenger',
  'facebook',
  'viber',
  'whatsapp',
  'telegram',
  'instagram',
];

/** Whether a detail can be an order's contact line (`CRM_CONTACT_LINE_KINDS`). */
export function isCrmContactLineKind(kind: CrmDetailKind): boolean {
  return CRM_CONTACT_LINE_KINDS.includes(kind);
}

/**
 * The detail a record uses: the one picked when it is still among the
 * entry's live details, else the entry's primary contact line. Null when the
 * entry has nothing to reach them by.
 */
export function crmChosenDetail(
  details: readonly CrmDirectoryDetail[],
  detailId: string | null,
): CrmDirectoryDetail | null {
  const usable = details.filter((detail) => isCrmContactLineKind(detail.kind));
  const picked = detailId ? usable.find((detail) => detail.id === detailId) : undefined;
  if (picked) return picked;
  for (const kind of CRM_CONTACT_LINE_KINDS) {
    const ofKind = usable.filter((detail) => detail.kind === kind);
    const chosen = ofKind.find((detail) => detail.primary) ?? ofKind[0];
    if (chosen) return chosen;
  }
  return null;
}

/**
 * The details that come with one entry: a company entry's own, or — when the
 * relationship has no contact line of its own — the person's personal ones.
 */
export function crmEntryDetails(
  personal: readonly CrmDirectoryDetail[],
  atCompany: readonly CrmDirectoryDetail[] | null,
): readonly CrmDirectoryDetail[] {
  if (atCompany === null) return personal;
  return atCompany.some((detail) => isCrmContactLineKind(detail.kind)) ? atCompany : personal;
}
