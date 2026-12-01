import type { ContactPickerEntry, ContactPickerValue } from '@kwtech/web-ui/react';
import type { PosCustomerNowView } from '../pos-client.js';

/**
 * HOW AN ORDER'S CUSTOMER IS SHOWN (#252). A linked order holds the values AT
 * THE TIME (`customerName`, `customerCompanyName`, `customerContact`) and the
 * server adds what the CRM says TODAY (`customerNow`):
 *
 * - shown everywhere: today's — a rename reaches every open list at once;
 * - beside it, when they differ: "was Mark Santos at the time";
 * - the CRM unreachable: the values at the time, saying so;
 * - a walk-in: what was typed, as typed.
 */

/** What every screen needs of an order to show its customer. */
export interface PosCustomerFacts {
  crmContactId?: string | null;
  customerName: string | null;
  customerCompanyName?: string | null;
  customerContact?: string | null;
  /** Absent: not linked, or not asked — the values at the time are shown as they are. */
  customerNow?: PosCustomerNowView | null;
  customerNowUnavailable?: boolean;
}

export interface PosCustomerShown {
  /** The name to show, or null for a walk-in with no name. */
  name: string | null;
  /** "Company A", or null for a personal pick and a walk-in. */
  company: string | null;
  /** The phone or e-mail to show. */
  contact: string | null;
  /** From the CRM (true), or typed for a walk-in (false). */
  linked: boolean;
  /** "was Mark Santos at the time" when the values at the time differ; null otherwise. */
  atTheTime: string | null;
  /** Why today's values are missing or odd: archived in the CRM, or the CRM unreachable. Null when all is well. */
  note: string | null;
}

/** The CRM could not be asked: what the screen says beside the values at the time. */
export const POS_CUSTOMER_UNAVAILABLE = 'current name unavailable';
/** The contact, company or link was archived in the CRM since. */
export const POS_CUSTOMER_ARCHIVED = 'archived in the CRM';

export function posCustomerShown(order: PosCustomerFacts): PosCustomerShown {
  const linked = Boolean(order.crmContactId) || Boolean(order.customerNow) || order.customerNowUnavailable === true;
  const atTime = {
    name: order.customerName,
    company: order.customerCompanyName ?? null,
    contact: order.customerContact ?? null,
  };
  if (!linked) return { ...atTime, linked: false, atTheTime: null, note: null };
  const now = order.customerNow ?? null;
  if (!now) return { ...atTime, linked: true, atTheTime: null, note: POS_CUSTOMER_UNAVAILABLE };
  return {
    name: now.name,
    company: now.companyName,
    contact: now.contact,
    linked: true,
    atTheTime: atTheTimeText(atTime, now),
    note: now.archived ? POS_CUSTOMER_ARCHIVED : null,
  };
}

/** "was Mark Santos (Company A) at the time, 0917 123 4567" — only what changed, or null. */
function atTheTimeText(
  atTime: { name: string | null; company: string | null; contact: string | null },
  now: PosCustomerNowView,
): string | null {
  const nameChanged = atTime.name !== null && atTime.name !== now.name;
  const companyChanged = atTime.company !== null && atTime.company !== now.companyName;
  const contactChanged = atTime.contact !== null && atTime.contact !== now.contact;
  if (!nameChanged && !companyChanged && !contactChanged) return null;
  const who = nameChanged || companyChanged ? posCustomerLabel(atTime.name, atTime.company) : null;
  const parts = [who, contactChanged ? atTime.contact : null].filter((part): part is string => Boolean(part));
  return `was ${parts.join(', ')} at the time`;
}

/** "Mark", or "Mark (Company A)". */
export function posCustomerLabel(name: string | null, company: string | null): string {
  if (!name) return company ?? '';
  return company ? `${name} (${company})` : name;
}

/** The one line a list row shows: "Mark (Company A)", or null for a walk-in with no name. */
export function posCustomerLine(order: PosCustomerFacts): string | null {
  const shown = posCustomerShown(order);
  if (!shown.name) return null;
  return posCustomerLabel(shown.name, shown.company);
}

/**
 * The picker's value for an order already linked when its dialog opens: the
 * entry as the order knows it, with the number in use as its only detail. A
 * fuller entry (every number to choose from) replaces it once the picker's
 * recent list has it.
 */
export function pickerValueOfOrder(
  order: PosCustomerFacts & { crmCompanyId?: string | null; crmDetailId?: string | null },
): ContactPickerValue | null {
  if (!order.crmContactId) return null;
  const shown = posCustomerShown(order);
  const name = shown.name ?? '';
  const company = shown.company;
  const detailId = order.crmDetailId ?? null;
  const entry: ContactPickerEntry = {
    contactId: order.crmContactId,
    contactName: name,
    companyId: order.crmCompanyId ?? null,
    companyName: company,
    title: '',
    label: posCustomerLabel(name, company ?? 'Personal'),
    phone: shown.contact,
    email: null,
    // The kind is not known from the order; with one detail it is never shown (no "Use:" choice for one).
    details:
      detailId && shown.contact
        ? [{ id: detailId, kind: 'mobile', value: shown.contact, label: '', primary: true }]
        : [],
  };
  return { entry, detailId };
}
