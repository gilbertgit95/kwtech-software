import type { CrmDetailKind } from '../types.js';
import { CRM_PHONE_KINDS } from './details.js';

/**
 * PICK ENTRIES: the ways one contact can be chosen, "Mark (Personal)",
 * "Mark (Company A)", "Mark (Company B)" (#250). Built once, here, and used by
 * the CRM's possible-duplicates list and by every other app's picker, so the
 * two can never disagree about what an entry shows.
 */

/** A detail as an entry needs it. */
export interface CrmEntryDetail {
  kind: CrmDetailKind;
  value: string;
  primary: boolean;
}

export interface CrmEntryRelationship {
  companyContactId: string;
  companyId: string;
  companyName: string;
  title: string;
  details: readonly CrmEntryDetail[];
}

/** One way to pick a contact. `companyId` null is the contact as themselves. */
export interface CrmPickEntry {
  contactId: string;
  contactName: string;
  companyId: string | null;
  companyName: string | null;
  companyContactId: string | null;
  title: string;
  /** "Mark (Personal)", "Mark (Company A)". */
  label: string;
  phone: string | null;
  email: string | null;
}

/** What the chip after the name says: "Personal" or the company. */
export const CRM_PERSONAL_LABEL = 'Personal';

/**
 * Every entry of one contact: personal first, then each company they belong
 * to, by name. A company entry with no phone or e-mail of its own falls back to
 * the personal ones (#250), so "Mark (Company A)" still tells Mark apart.
 *
 * @param relationships the LIVE ones only — an unlinked company is not an entry
 */
export function crmPickEntries(
  contact: { id: string; name: string },
  personal: readonly CrmEntryDetail[],
  relationships: readonly CrmEntryRelationship[],
): readonly CrmPickEntry[] {
  const personalPhone = primaryOf(personal, CRM_PHONE_KINDS);
  const personalEmail = primaryOf(personal, ['email']);
  const entries: CrmPickEntry[] = [
    {
      contactId: contact.id,
      contactName: contact.name,
      companyId: null,
      companyName: null,
      companyContactId: null,
      title: '',
      label: crmEntryLabel(contact.name, null),
      phone: personalPhone,
      email: personalEmail,
    },
  ];
  const sorted = [...relationships].sort((a, b) => a.companyName.localeCompare(b.companyName));
  for (const relationship of sorted) {
    entries.push({
      contactId: contact.id,
      contactName: contact.name,
      companyId: relationship.companyId,
      companyName: relationship.companyName,
      companyContactId: relationship.companyContactId,
      title: relationship.title,
      label: crmEntryLabel(contact.name, relationship.companyName),
      phone: primaryOf(relationship.details, CRM_PHONE_KINDS) ?? personalPhone,
      email: primaryOf(relationship.details, ['email']) ?? personalEmail,
    });
  }
  return entries;
}

/** "Mark (Personal)" or "Mark (Company A)". */
export function crmEntryLabel(contactName: string, companyName: string | null): string {
  return `${contactName} (${companyName ?? CRM_PERSONAL_LABEL})`;
}

/**
 * The detail that tells two entries apart in a list: the phone, else the
 * e-mail, else nothing.
 */
export function crmEntryHint(entry: Pick<CrmPickEntry, 'phone' | 'email'>): string | null {
  return entry.phone ?? entry.email;
}

/**
 * The primary detail among these kinds, else the first of them. Kinds are
 * tried in the order given, so a mobile beats a landline.
 */
export function primaryOf(details: readonly CrmEntryDetail[], kinds: readonly CrmDetailKind[]): string | null {
  for (const kind of kinds) {
    const ofKind = details.filter((detail) => detail.kind === kind);
    const chosen = ofKind.find((detail) => detail.primary) ?? ofKind[0];
    if (chosen) return chosen.value;
  }
  return null;
}
