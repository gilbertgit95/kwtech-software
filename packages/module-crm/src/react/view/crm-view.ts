import { crmCountryName } from '../../domain/countries.js';
import {
  CRM_DETAIL_KIND_LABELS,
  CRM_DETAIL_KINDS,
  CRM_DETAIL_REFUSAL_MESSAGES,
  prepareCrmDetail,
} from '../../domain/details.js';
import { CRM_DUPLICATE_REASON_LABELS, type CrmDuplicateReason } from '../../domain/duplicates.js';
import { crmBirthdayText } from '../../domain/profile.js';
import type { CrmDetailKind } from '../../types.js';

/**
 * The CRM screens' rules, kept out of the components so they are tested as
 * plain functions (frontend rules: no render tests).
 */

/** The three tabs, in the order the operator asked for (#250). */
export type CrmTab = 'links' | 'contacts' | 'companies';

export const CRM_TABS: ReadonlyArray<{ key: CrmTab; label: string }> = [
  { key: 'links', label: 'Company contacts' },
  { key: 'contacts', label: 'Contacts' },
  { key: 'companies', label: 'Companies' },
];

export function isCrmTab(value: unknown): value is CrmTab {
  return value === 'links' || value === 'contacts' || value === 'companies';
}

/** One line of the details editor, before it is saved. `key` is local, for React. */
export interface CrmDetailLine {
  key: string;
  kind: CrmDetailKind;
  value: string;
  label: string;
  primary: boolean;
}

export function newDetailLine(kind: CrmDetailKind, key: string): CrmDetailLine {
  return { key, kind, value: '', label: '', primary: false };
}

/**
 * The lines' problems, by line key, written as the form shows them. An EMPTY
 * line is no problem — it is simply not sent — so a form can offer a blank
 * Mobile line without nagging.
 */
export function detailLineErrors(lines: readonly CrmDetailLine[]): Readonly<Record<string, string>> {
  const errors: Record<string, string> = {};
  for (const line of lines) {
    if (line.value.trim() === '') continue;
    const prepared = prepareCrmDetail(line.kind, line.value, line.label);
    if ('refused' in prepared) errors[line.key] = CRM_DETAIL_REFUSAL_MESSAGES[prepared.refused];
  }
  return errors;
}

/** What the server receives: the filled lines, in order. */
export function detailLinesInput(
  lines: readonly CrmDetailLine[],
): Array<{ kind: string; value: string; label: string; primary: boolean }> {
  return lines
    .filter((line) => line.value.trim() !== '')
    .map((line) => ({ kind: line.kind, value: line.value.trim(), label: line.label.trim(), primary: line.primary }));
}

/** The filled phone and e-mail lines, as probes for possible duplicates. */
export function detailLineProbes(lines: readonly CrmDetailLine[]): Array<{ kind: string; value: string }> {
  return lines
    .filter((line) => line.value.trim().length >= 4 && !('refused' in prepareCrmDetail(line.kind, line.value)))
    .map((line) => ({ kind: line.kind, value: line.value.trim() }));
}

/** What a typed search looks like, to start an Add form with it: a phone, an e-mail, or a name. */
export function seedFromSearch(term: string): { name: string; kind: CrmDetailKind | null; value: string } {
  const trimmed = term.trim();
  if (trimmed === '') return { name: '', kind: null, value: '' };
  if (!('refused' in prepareCrmDetail('email', trimmed))) return { name: '', kind: 'email', value: trimmed };
  if (!('refused' in prepareCrmDetail('mobile', trimmed))) return { name: '', kind: 'mobile', value: trimmed };
  return { name: trimmed, kind: null, value: '' };
}

/** "Same phone · Similar name". */
export function duplicateReasonText(reasons: readonly string[]): string {
  return reasons
    .map((reason) =>
      reason in CRM_DUPLICATE_REASON_LABELS ? CRM_DUPLICATE_REASON_LABELS[reason as CrmDuplicateReason] : reason,
    )
    .join(' · ');
}

/** Details grouped in the order of `CRM_DETAIL_KINDS`, primary first within a kind. */
export function sortDetails<T extends { kind: CrmDetailKind; primary: boolean }>(details: readonly T[]): T[] {
  const order = (kind: CrmDetailKind) => CRM_DETAIL_KINDS.indexOf(kind);
  return [...details].sort((a, b) => order(a.kind) - order(b.kind) || Number(b.primary) - Number(a.primary));
}

/** A change-log row as a sentence. */
export function changeSentence(change: {
  subject: string;
  field: string;
  fromValue: string | null;
  toValue: string | null;
}): string {
  const what = subjectWord(change.subject);
  switch (change.field) {
    case 'created':
      if (change.subject === 'detail') return `Added ${change.toValue ?? 'a detail'}`;
      if (change.subject === 'company_contact') return 'Linked to the company';
      return `Added as “${change.toValue ?? ''}”`;
    case 'name':
      return `Renamed from “${change.fromValue ?? ''}” to “${change.toValue ?? ''}”`;
    case 'note':
      return change.toValue ? 'Changed the note' : 'Cleared the note';
    case 'title':
      return change.toValue ? `Title set to “${change.toValue}”` : 'Cleared the title';
    // #268: the log holds codes and stored values; the sentence names them.
    case 'country':
      return change.toValue ? `Country set to ${crmCountryName(change.toValue)}` : 'Cleared the country';
    case 'nickname':
      return change.toValue ? `Nickname set to “${change.toValue}”` : 'Cleared the nickname';
    case 'birthday':
      return change.toValue ? `Birthday set to ${crmBirthdayText(change.toValue)}` : 'Cleared the birthday';
    case 'registration_number':
      return change.toValue ? `Org number set to ${change.toValue}` : 'Cleared the org number';
    case 'tax_id':
      return change.toValue ? `TIN set to ${change.toValue}` : 'Cleared the TIN';
    case 'value':
      return `Changed ${change.fromValue ?? ''} to ${change.toValue ?? ''}`;
    case 'label':
      return `Label “${change.fromValue ?? ''}” → “${change.toValue ?? ''}”`;
    case 'primary':
      return change.toValue === 'true' ? 'Made it the main one' : 'No longer the main one';
    case 'archived':
      return change.subject === 'company_contact'
        ? 'Unlinked from the company'
        : `Archived the ${what}${detailSuffix(change)}`;
    case 'restored':
      return change.subject === 'company_contact' ? 'Linked again' : `Restored the ${what}${detailSuffix(change)}`;
    // #284: ids in the log, never names — the sentence says what happened, not to whom.
    case 'member':
      return change.toValue ? 'Linked to an account' : 'Unlinked from the account';
    default:
      return `Changed ${change.field}`;
  }
}

/**
 * What a contact's "Linked account" section says (#284): a headline, a
 * sentence, and whether the link is one apps act on. Pure, so the three
 * states read the same everywhere and are tested.
 */
export function linkedAccountText(
  member: { displayName: string | null; email: string | null; state: 'member' | 'former_member' | 'unknown' } | null,
  canLink: boolean,
): { title: string; text: string; active: boolean; chip: string | null } {
  if (!member) {
    return {
      title: 'Not linked to an account',
      text: canLink
        ? 'Link this person to their account so the apps can show them their own records, like their payslips. They are told.'
        : 'The organization’s owner or an admin can link this person to their account, so the apps can show them their own records.',
      active: false,
      chip: null,
    };
  }
  const name = member.displayName ?? 'A member';
  switch (member.state) {
    case 'member':
      return {
        title: name,
        text: member.email ?? 'Their own records in the apps are shown to this account.',
        active: true,
        chip: null,
      };
    case 'former_member':
      return {
        title: name,
        text: 'They left the organization. The link is kept so their history still says who they were, but it gives them nothing.',
        active: false,
        chip: 'No longer a member',
      };
    case 'unknown':
      return {
        title: 'Linked to an account',
        text: 'Membership cannot be checked right now, so no app treats this link as active.',
        active: false,
        chip: 'Membership unknown',
      };
  }
}

function subjectWord(subject: string): string {
  switch (subject) {
    case 'contact':
      return 'contact';
    case 'company':
      return 'company';
    case 'company_contact':
      return 'link';
    default:
      return 'detail';
  }
}

function detailSuffix(change: { subject: string; toValue: string | null }): string {
  return change.subject === 'detail' && change.toValue ? ` (${change.toValue})` : '';
}

/** "Mobile", "Office mobile". */
export function detailCaption(detail: { kind: CrmDetailKind; label: string }): string {
  const kind = CRM_DETAIL_KIND_LABELS[detail.kind];
  return detail.label ? `${detail.label} · ${kind}` : kind;
}

/** The kinds a new line offers first: what people are asked for most. */
export const CRM_FIRST_LINES: readonly CrmDetailKind[] = ['mobile', 'email'];

/** The keyboard a phone shows for a kind. */
export function detailInputMode(kind: CrmDetailKind): 'tel' | 'email' | 'url' | 'text' {
  switch (kind) {
    case 'mobile':
    case 'telephone':
    case 'whatsapp':
    case 'viber':
      return 'tel';
    case 'email':
      return 'email';
    case 'facebook':
    case 'messenger':
    case 'instagram':
    case 'telegram':
    case 'website':
      return 'url';
    case 'address':
      return 'text';
  }
}

/** The placeholder that shows what to type. */
export function detailPlaceholder(kind: CrmDetailKind): string {
  switch (kind) {
    case 'mobile':
      return '0917 123 4567';
    case 'telephone':
      return '(02) 8123 4567';
    case 'email':
      return 'name@example.com';
    case 'address':
      return 'Street, city';
    case 'facebook':
      return 'https://facebook.com/…';
    case 'messenger':
      return 'https://m.me/…';
    case 'instagram':
      return '@handle or link';
    case 'whatsapp':
    case 'viber':
      return 'Number';
    case 'telegram':
      return '@handle';
    case 'website':
      return 'example.com';
  }
}
