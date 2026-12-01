/**
 * The pure rules of `ContactPicker`: which text is highlighted, what a row
 * says, what a typed word pre-fills, which numbers an entry offers. Kept out of
 * the component so they are tested with literals (`test/contact-picker.test.ts`).
 *
 * The picker knows nothing about the CRM. These shapes are what every module
 * hands it, each from its own GraphQL operations (#252: one picker, the same
 * everywhere, so learning it once is enough).
 */

/** One way an entry can be reached. `kind` is the CRM's: mobile, telephone, email, messenger, … */
export interface ContactPickerDetail {
  id: string;
  kind: string;
  value: string;
  label: string;
  primary: boolean;
}

/** One way to pick a contact: "Mark (Personal)", or "Mark (Company A)" when `companyName` is set. */
export interface ContactPickerEntry {
  contactId: string;
  contactName: string;
  companyId: string | null;
  companyName: string | null;
  title: string;
  label: string;
  phone: string | null;
  email: string | null;
  details: readonly ContactPickerDetail[];
}

/** One person and every way to pick them. */
export interface ContactPickerGroup {
  contactId: string;
  name: string;
  entries: readonly ContactPickerEntry[];
}

/** A possible duplicate of what the add form has typed. */
export interface ContactPickerDuplicate extends ContactPickerGroup {
  /** `same_name`, `similar_name`, `same_phone`, `same_email`, `same_detail`. */
  reasons: readonly string[];
}

/** What the add form sends. Only the name is needed. */
export interface ContactPickerDraft {
  name: string;
  phone: string;
  email: string;
  companyName: string;
}

/** The picked entry, and the number or address chosen from it (null: its primary one). */
export interface ContactPickerValue {
  entry: ContactPickerEntry;
  detailId: string | null;
}

/** The chip after the name: "Personal" or the company. */
export const CONTACT_PICKER_PERSONAL = 'Personal';

/**
 * The kinds a record can be reached by, in the order a person reaches for
 * them — never an address. The same order as the CRM's `CRM_CONTACT_LINE_KINDS`.
 */
export const CONTACT_PICKER_REACH_KINDS: readonly string[] = [
  'mobile',
  'telephone',
  'email',
  'messenger',
  'facebook',
  'viber',
  'whatsapp',
  'telegram',
  'instagram',
];

/** One run of a name, and whether the search matched it. */
export interface HighlightPart {
  text: string;
  match: boolean;
}

/**
 * The name cut into runs, the ones matching a word of the search marked —
 * "Mark Santos" for "mar san" is [Mar]k [San]tos. Case and accents aside, as
 * the server's search; overlapping words merge.
 */
export function highlightParts(text: string, term: string): readonly HighlightPart[] {
  const words = term
    .toLocaleLowerCase()
    .split(/\s+/u)
    .filter((word) => word.length > 0);
  if (words.length === 0 || text === '') return [{ text, match: false }];
  const folded = fold(text);
  const marked: boolean[] = Array.from({ length: text.length }, () => false);
  for (const word of words.map(fold)) {
    let from = folded.indexOf(word);
    while (from >= 0 && word.length > 0) {
      for (let i = from; i < from + word.length; i += 1) marked[i] = true;
      from = folded.indexOf(word, from + word.length);
    }
  }
  const parts: HighlightPart[] = [];
  for (let i = 0; i < text.length; i += 1) {
    const match = marked[i] ?? false;
    const last = parts[parts.length - 1];
    if (last && last.match === match) last.text += text[i];
    else parts.push({ text: text[i] ?? '', match });
  }
  return parts;
}

/**
 * Lower case with the accents taken off, ONE character for one: "José" folds
 * to "jose", same length, so a match's position in the folded text is its
 * position in the name.
 */
function fold(text: string): string {
  // Code unit by code unit, as `highlightParts` indexes the name.
  return text
    .split('')
    .map((character) => {
      const plain = character.normalize('NFD').replace(/\p{Diacritic}/gu, '');
      return (plain.length === 1 ? plain : character).toLocaleLowerCase();
    })
    .join('');
}

/** "MS" for Mark Santos, "M" for Mark: the avatar's letters. */
export function contactInitials(name: string): string {
  const words = name.trim().split(/\s+/u).filter(Boolean);
  const first = words[0]?.[0] ?? '';
  const last = words.length > 1 ? (words[words.length - 1]?.[0] ?? '') : '';
  return `${first}${last}`.toLocaleUpperCase() || '?';
}

/** The line that tells two entries apart: the phone, else the e-mail, else nothing. */
export function entryHint(entry: Pick<ContactPickerEntry, 'phone' | 'email'>): string | null {
  return entry.phone ?? entry.email;
}

/** The chip after a name. */
export function entryChip(entry: Pick<ContactPickerEntry, 'companyName'>): string {
  return entry.companyName ?? CONTACT_PICKER_PERSONAL;
}

/** One key per entry, stable across searches. */
export function entryKey(entry: Pick<ContactPickerEntry, 'contactId' | 'companyId'>): string {
  return `${entry.contactId}:${entry.companyId ?? 'personal'}`;
}

/** Every entry of every group, in the order shown — what ↑ ↓ walk through. */
export function flattenEntries(groups: readonly ContactPickerGroup[]): readonly ContactPickerEntry[] {
  return groups.flatMap((group) => group.entries);
}

/** Whether what was typed is a phone number: digits, and only what a number is written with. */
export function looksLikePhone(text: string): boolean {
  const trimmed = text.trim();
  return /^\+?[\d\s().-]+$/u.test(trimmed) && (trimmed.match(/\d/gu)?.length ?? 0) >= 4;
}

/**
 * Whether what was typed is an e-mail address: something, one `@`, and a
 * domain with a dot inside it, no spaces.
 *
 * ⚠ BY HAND, NOT A REGEX: `/^[^\s@]+@[^\s@]+\.[^\s@]+$/` backtracks
 * polynomially on a search box full of "!@!.!.!.…" (CodeQL
 * js/polynomial-redos), and this runs on every key typed.
 */
export function looksLikeEmail(text: string): boolean {
  const typed = text.trim();
  if (typed === '' || /\s/u.test(typed)) return false;
  const at = typed.indexOf('@');
  if (at <= 0 || at !== typed.lastIndexOf('@')) return false;
  const domain = typed.slice(at + 1);
  const dot = domain.lastIndexOf('.');
  return dot > 0 && dot < domain.length - 1;
}

/**
 * The add form, filled from what was typed in the search (#250): a number
 * goes in Phone, an address in E-mail, anything else is the name.
 */
export function draftFromSearch(text: string): ContactPickerDraft {
  const typed = text.trim();
  if (looksLikePhone(typed)) return { name: '', phone: typed, email: '', companyName: '' };
  if (looksLikeEmail(typed)) return { name: '', phone: '', email: typed, companyName: '' };
  return { name: typed, phone: '', email: '', companyName: '' };
}

/**
 * The numbers and addresses this entry can use, reach kinds only, in the
 * order a person reaches for them and the primary one first within a kind.
 */
export function reachDetails(entry: Pick<ContactPickerEntry, 'details'>): readonly ContactPickerDetail[] {
  const order = (kind: string) => CONTACT_PICKER_REACH_KINDS.indexOf(kind);
  return entry.details
    .filter((detail) => order(detail.kind) >= 0)
    .sort((a, b) => order(a.kind) - order(b.kind) || Number(b.primary) - Number(a.primary));
}

/** The detail a value uses: the one chosen, else the entry's first reach detail (its primary). */
export function chosenDetail(value: ContactPickerValue): ContactPickerDetail | null {
  const usable = reachDetails(value.entry);
  return usable.find((detail) => detail.id === value.detailId) ?? usable[0] ?? null;
}

/** How a detail reads in the "Use:" choice: "0917 123 4567 (Mobile, home)". */
export function detailChoiceLabel(detail: ContactPickerDetail): string {
  const kind = DETAIL_KIND_WORDS[detail.kind] ?? detail.kind;
  return `${detail.value} (${detail.label ? `${kind}, ${detail.label}` : kind})`;
}

const DETAIL_KIND_WORDS: Readonly<Record<string, string>> = {
  mobile: 'Mobile',
  telephone: 'Telephone',
  email: 'E-mail',
  messenger: 'Messenger',
  facebook: 'Facebook',
  viber: 'Viber',
  whatsapp: 'WhatsApp',
  telegram: 'Telegram',
  instagram: 'Instagram',
};

/** Why a possible duplicate is listed, in words. */
export function duplicateReasonText(reasons: readonly string[]): string {
  const words = reasons.map((reason) => DUPLICATE_REASON_WORDS[reason] ?? reason);
  return words.join(', ');
}

const DUPLICATE_REASON_WORDS: Readonly<Record<string, string>> = {
  same_name: 'same name',
  similar_name: 'similar name',
  same_phone: 'same phone',
  same_email: 'same e-mail',
  same_detail: 'same detail',
};
