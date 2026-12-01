import { isEmailShaped } from '@kwtech/module-kit';
import type { CrmDetailKind, CrmDetailOwner } from '../types.js';

/**
 * Phones, e-mails, addresses and messaging accounts: what each kind accepts,
 * how it is tidied, and the KEY that search and duplicate hints compare.
 */

/** In the order a form offers them. Mirrors `enum CrmDetailKind`. */
export const CRM_DETAIL_KINDS: readonly CrmDetailKind[] = [
  'mobile',
  'telephone',
  'email',
  'address',
  'facebook',
  'messenger',
  'instagram',
  'whatsapp',
  'viber',
  'telegram',
  'website',
];

export const CRM_DETAIL_KIND_LABELS: Readonly<Record<CrmDetailKind, string>> = {
  mobile: 'Mobile',
  telephone: 'Telephone',
  email: 'E-mail',
  address: 'Address',
  facebook: 'Facebook',
  messenger: 'Messenger',
  instagram: 'Instagram',
  whatsapp: 'WhatsApp',
  viber: 'Viber',
  telegram: 'Telegram',
  website: 'Website',
};

/** The kinds a phone number goes in — what a picker shows to tell people apart, and what dialling means. */
export const CRM_PHONE_KINDS: readonly CrmDetailKind[] = ['mobile', 'telephone'];

/** A label ("Home", "Office") is a word or two. */
export const CRM_DETAIL_LABEL_MAX = 40;
export const CRM_ADDRESS_MAX = 300;
export const CRM_ACCOUNT_MAX = 200;
/** A web address — long enough for a shop's page with its path. */
export const CRM_WEBSITE_MAX = 300;
/** RFC 5321's limit on a whole address. */
export const CRM_EMAIL_MAX = 254;
/** How many details one owner may carry — a form, not a database. */
export const CRM_DETAILS_PER_OWNER_MAX = 30;

export function isCrmDetailKind(value: unknown): value is CrmDetailKind {
  return (CRM_DETAIL_KINDS as readonly unknown[]).includes(value);
}

export type CrmDetailRefusal =
  | 'invalid_kind'
  | 'empty'
  | 'too_long'
  | 'not_a_phone'
  | 'not_an_email'
  | 'not_a_website'
  | 'bad_label';

/** The sentence for each, as the form shows it under the field. */
export const CRM_DETAIL_REFUSAL_MESSAGES: Readonly<Record<CrmDetailRefusal, string>> = {
  invalid_kind: 'That is not one of the kinds of detail on offer.',
  empty: 'Type the detail, or remove the line.',
  too_long: 'That is too long to keep.',
  not_a_phone: 'A phone number needs 4 to 15 digits; spaces, dashes, brackets and a leading + are fine.',
  not_an_email: 'That does not look like an e-mail address (name@example.com).',
  not_a_website: 'That does not look like a web address (example.com or https://example.com/page).',
  bad_label: `A label is at most ${CRM_DETAIL_LABEL_MAX} characters.`,
};

export interface PreparedCrmDetail {
  kind: CrmDetailKind;
  value: string;
  valueKey: string;
  label: string;
}

/**
 * A detail as typed, tidied and checked, with its key. The ONE validator: the
 * form runs it under each field and the server runs it again.
 */
export function prepareCrmDetail(
  kind: unknown,
  rawValue: string,
  rawLabel = '',
): PreparedCrmDetail | { refused: CrmDetailRefusal } {
  if (!isCrmDetailKind(kind)) return { refused: 'invalid_kind' };
  const label = rawLabel.replace(/\s+/gu, ' ').trim();
  if ([...label].length > CRM_DETAIL_LABEL_MAX) return { refused: 'bad_label' };
  const value = rawValue.replace(/\s+/gu, ' ').trim();
  if (value === '') return { refused: 'empty' };

  switch (kind) {
    case 'mobile':
    case 'telephone': {
      if (!isPhoneLike(value)) return { refused: 'not_a_phone' };
      return { kind, value, valueKey: crmPhoneKey(value), label };
    }
    case 'email': {
      if (value.length > CRM_EMAIL_MAX) return { refused: 'too_long' };
      // module-kit's `isEmailShaped`: no regex to backtrack on what anybody adding a contact types.
      if (!isEmailShaped(value)) return { refused: 'not_an_email' };
      return { kind, value, valueKey: value.toLowerCase(), label };
    }
    case 'address': {
      if ([...value].length > CRM_ADDRESS_MAX) return { refused: 'too_long' };
      return { kind, value, valueKey: value.toLowerCase(), label };
    }
    case 'whatsapp':
    case 'viber':
    case 'telegram':
    case 'facebook':
    case 'messenger':
    case 'instagram': {
      if ([...value].length > CRM_ACCOUNT_MAX) return { refused: 'too_long' };
      return { kind, value, valueKey: crmAccountKey(value), label };
    }
    case 'website': {
      if ([...value].length > CRM_WEBSITE_MAX) return { refused: 'too_long' };
      const site = crmWebsite(value);
      if (!site) return { refused: 'not_a_website' };
      return { kind, value: site, valueKey: crmAccountKey(site), label };
    }
  }
}

/**
 * A web address as kept: with its scheme, so it opens as a link. "shop.ph" →
 * "https://shop.ph". Null for what is not one: spaces, no dot in the host, or
 * a scheme other than http(s) (a typed `javascript:` never becomes a link).
 */
export function crmWebsite(value: string): string | null {
  if (/\s/u.test(value)) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/iu.test(value) ? value : `https://${value}`;
  if (!/^https?:\/\//iu.test(withScheme)) return null;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return null;
  }
  if (!url.hostname.includes('.') || url.hostname.startsWith('.') || url.hostname.endsWith('.')) return null;
  return withScheme;
}

/** Digits with the punctuation people type around them, and an optional leading +. */
function isPhoneLike(value: string): boolean {
  if (!/^\+?[\d\s().-]+$/u.test(value)) return false;
  const digits = value.replace(/\D/gu, '').length;
  return digits >= 4 && digits <= 15;
}

/**
 * A phone number as digits, written the way it is dialled at home, so that
 * "+63 917 123 4567", "0917-123-4567" and "917 123 4567" are one number.
 *
 * ⚠ Philippine numbers only get the country code folded (63 → 0): the shops
 * this serves are there, and folding other countries' codes without knowing
 * their rules would merge numbers that are different.
 */
export function crmPhoneKey(value: string): string {
  const digits = value.replace(/\D/gu, '');
  if (digits.length === 12 && digits.startsWith('63')) return `0${digits.slice(2)}`;
  if (digits.length === 10 && digits.startsWith('9')) return `0${digits}`;
  return digits;
}

/**
 * A messaging account: a handle, a number or a link. Compared without the
 * scheme, the `www.`, a trailing slash or an `@`; a number by its phone key.
 */
export function crmAccountKey(value: string): string {
  if (isPhoneLike(value)) return crmPhoneKey(value);
  return trimTrailingSlashes(
    value
      .toLowerCase()
      .replace(/^https?:\/\//u, '')
      .replace(/^www\./u, '')
      .replace(/^@/u, ''),
  );
}

/**
 * Trailing slashes off, by a loop: `/\/+$/` backtracks on a value with many
 * slashes that do not end it, and these values are typed by anybody adding a
 * contact (CodeQL js/polynomial-redos).
 */
function trimTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value.charCodeAt(end - 1) === 47) end -= 1;
  return value.slice(0, end);
}

/**
 * What a search term looks like as a detail key: digits when it has enough of
 * them to be a phone, lower case otherwise. "0917" finds "+63 917 …".
 */
export function crmSearchDetailKey(term: string): string {
  const digits = term.replace(/\D/gu, '');
  if (digits.length >= 3 && /^\+?[\d\s().-]+$/u.test(term.trim())) {
    return digits.startsWith('63') && digits.length > 3 ? `0${digits.slice(2)}` : digits;
  }
  return term.trim().toLowerCase();
}

/** A detail as `planPrimary` needs it. */
export interface CrmPrimaryCandidate {
  id: string;
  kind: CrmDetailKind;
  primary: boolean;
}

/**
 * ONE PRIMARY PER KIND PER OWNER. The first of a kind is primary whatever was
 * asked, so there is always one to offer; asking for primary on another takes
 * it from the one that had it.
 *
 * @param existing the owner's live details (archived ones excluded)
 * @returns whether the new or edited detail is primary, and the ids to unset
 */
export function planPrimary(
  existing: readonly CrmPrimaryCandidate[],
  kind: CrmDetailKind,
  requested: boolean,
  selfId: string | null = null,
): { primary: boolean; unset: readonly string[] } {
  const others = existing.filter((detail) => detail.kind === kind && detail.id !== selfId);
  if (others.length === 0) return { primary: true, unset: [] };
  if (!requested) return { primary: false, unset: [] };
  return { primary: true, unset: others.filter((detail) => detail.primary).map((detail) => detail.id) };
}

/** The owner a detail row names — refused unless exactly one is set. */
export function crmDetailOwner(row: {
  contactId: string | null;
  companyContactId: string | null;
  companyId: string | null;
}): CrmDetailOwner | null {
  const set = [row.contactId, row.companyContactId, row.companyId].filter((id) => id !== null);
  if (set.length !== 1) return null;
  if (row.contactId) return { kind: 'contact', contactId: row.contactId };
  if (row.companyContactId) return { kind: 'company_contact', companyContactId: row.companyContactId };
  if (row.companyId) return { kind: 'company', companyId: row.companyId };
  return null;
}

/**
 * Where tapping a detail goes: a call, a mail, a profile. Null for an address
 * and for an account that is a bare handle the app cannot turn into a link.
 * Only https links leave the app, never a `javascript:` someone typed.
 */
export function crmDetailHref(kind: CrmDetailKind, value: string): string | null {
  switch (kind) {
    case 'mobile':
    case 'telephone':
      return `tel:${value.replace(/[^\d+]/gu, '')}`;
    case 'email':
      return `mailto:${value}`;
    case 'address':
      return null;
    case 'whatsapp':
      return isPhoneLike(value) ? `https://wa.me/${value.replace(/\D/gu, '')}` : httpsOnly(value);
    case 'viber':
    case 'telegram':
    case 'facebook':
    case 'messenger':
    case 'instagram':
      return httpsOnly(value);
    case 'website':
      // Kept with its scheme by `crmWebsite`; an old http page still opens.
      return /^https?:\/\/[^\s]+$/iu.test(value) ? value : null;
  }
}

function httpsOnly(value: string): string | null {
  return /^https:\/\/[^\s]+$/iu.test(value) ? value : null;
}
