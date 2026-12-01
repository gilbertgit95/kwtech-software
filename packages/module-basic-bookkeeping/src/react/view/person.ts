import { type ContactShown, contactLabel, contactShown } from '@kwtech/module-kit';
import type { ContactPickerValue } from '@kwtech/web-ui/react';
import type { BooksPersonFields, BooksPickInput } from '../books-client.js';

/**
 * HOW AN INVESTOR OR A BORROWER IS SHOWN (#253): what the CRM says TODAY, and
 * the row's values at the time beside them when they differ — module-kit's
 * `contactShown`, the rule every app that picks people shares. A row from
 * before #253 not linked yet shows what was typed.
 */

/** A row's own values at the time, as investors and loans name them. */
export interface BooksPersonAtTime {
  name: string;
  company: string | null;
  contact: string | null;
}

export function booksPersonShown(row: BooksPersonFields, atTime: BooksPersonAtTime): ContactShown {
  return contactShown({
    linked: Boolean(row.crmContactId) || row.now !== null || row.nowUnavailable,
    atTime,
    now: row.now,
  });
}

/** An investor's who: today's name, else the one saved. */
export function investorShown(
  row: BooksPersonFields & { name: string; companyName: string | null; contact: string | null },
) {
  return booksPersonShown(row, { name: row.name, company: row.companyName, contact: row.contact });
}

/** A loan's borrower: today's name, else the one saved. */
export function borrowerShown(
  row: BooksPersonFields & { borrowerName: string; borrowerCompanyName: string | null; contact: string | null },
) {
  return booksPersonShown(row, { name: row.borrowerName, company: row.borrowerCompanyName, contact: row.contact });
}

/** The one line a list row or a title shows: "Mark (Company A)". */
export function personLine(shown: ContactShown): string {
  return contactLabel(shown.name, shown.company);
}

/** What the server takes for a picked entry. */
export function pickOf(value: ContactPickerValue | null): BooksPickInput | null {
  if (!value) return null;
  return { crmContactId: value.entry.contactId, crmCompanyId: value.entry.companyId, crmDetailId: value.detailId };
}
