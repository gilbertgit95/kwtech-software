import {
  CONTACT_ARCHIVED_NOTE,
  CONTACT_UNAVAILABLE_NOTE,
  type ContactShown,
  contactLabel,
  contactShown,
} from '@kwtech/module-kit';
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

export type PosCustomerShown = ContactShown;

/** The CRM could not be asked: what the screen says beside the values at the time. */
export const POS_CUSTOMER_UNAVAILABLE = CONTACT_UNAVAILABLE_NOTE;
/** The contact, company or link was archived in the CRM since. */
export const POS_CUSTOMER_ARCHIVED = CONTACT_ARCHIVED_NOTE;

/** module-kit's `contactShown`, over an order's columns. */
export function posCustomerShown(order: PosCustomerFacts): PosCustomerShown {
  return contactShown({
    linked: Boolean(order.crmContactId) || Boolean(order.customerNow) || order.customerNowUnavailable === true,
    atTime: {
      name: order.customerName,
      company: order.customerCompanyName ?? null,
      contact: order.customerContact ?? null,
    },
    now: order.customerNow ?? null,
  });
}

/** "Mark", or "Mark (Company A)". */
export const posCustomerLabel = contactLabel;

/** The one line a list row shows: "Mark (Company A)", or null for a walk-in with no name. */
export function posCustomerLine(order: PosCustomerFacts): string | null {
  const shown = posCustomerShown(order);
  if (!shown.name) return null;
  return contactLabel(shown.name, shown.company);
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
    label: contactLabel(name, company ?? 'Personal'),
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
