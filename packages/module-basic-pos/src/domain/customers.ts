import type { ContactRef } from '@kwtech/module-kit';

/**
 * WHO AN ORDER IS FOR (D5, #252): a contact from the organization's CRM,
 * picked as themselves ("Mark (Personal)") or at a company ("Mark (Company
 * A)"), or a walk-in with whatever was typed, or nobody at all.
 *
 * A linked order holds the CRM REFERENCES and the VALUES AT THE TIME
 * (`customerName`, `customerCompanyName`, `customerContact`). Screens show
 * what the references read as today, and the values at the time beside them
 * when they differ — module-kit's `contactShown`, the rule every app that
 * picks people shares (#250, "Live AND historical").
 *
 * The POS's own customer list (`PosCustomer`, 2026-10-02 to #252) is legacy:
 * its rows were moved into the CRM, and nothing writes it any more.
 */

/** The CRM reference an order holds, or null for a walk-in (and for an order from before #252). */
export function posOrderCustomerRef(order: {
  crmContactId: string | null;
  crmCompanyId: string | null;
  crmDetailId: string | null;
}): ContactRef | null {
  if (!order.crmContactId) return null;
  return { contactId: order.crmContactId, companyId: order.crmCompanyId, detailId: order.crmDetailId };
}

/** How many orders the till reads to find its recently used customers. */
export const POS_RECENT_CUSTOMER_ORDERS = 80;
