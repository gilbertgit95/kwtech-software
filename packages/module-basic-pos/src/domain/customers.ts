/**
 * WHO AN ORDER IS FOR (D5, #252): a contact from the organization's CRM,
 * picked as themselves ("Mark (Personal)") or at a company ("Mark (Company
 * A)"), or a walk-in with whatever was typed, or nobody at all.
 *
 * A linked order holds the CRM REFERENCES and the VALUES AT THE TIME
 * (`customerName`, `customerCompanyName`, `customerContact`). Screens show
 * what the references read as today, and the values at the time beside them
 * when they differ (#250, "Live AND historical").
 *
 * The POS's own customer list (`PosCustomer`, 2026-10-02 to #252) is legacy:
 * its rows were moved into the CRM, and nothing writes it any more.
 */

/** What a linked order points at in the CRM. Copied structurally from `module-crm`'s `CrmDirectoryRef`. */
export interface PosCustomerRef {
  contactId: string;
  companyId: string | null;
  detailId: string | null;
}

/** One detail an entry can be reached by. Copied structurally from `module-crm`'s `CrmDirectoryDetail`. */
export interface PosCustomerDetail {
  id: string;
  kind: string;
  value: string;
  primary: boolean;
}

/**
 * The kinds an order's ONE contact line may come from, in the order a counter
 * reaches for them: a phone, an e-mail, then a messaging account. Never an
 * address. ⚠ A copy of `CRM_CONTACT_LINE_KINDS` — the POS may not import the
 * CRM; `test/customers.test.ts` pins the two together by value.
 */
export const POS_CONTACT_LINE_KINDS: readonly string[] = [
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

/**
 * The detail an order copies as its contact line: the one picked when it is
 * one of the entry's, else the entry's primary contact line, else none. The
 * same rule as the CRM's `crmChosenDetail`, so the till and the CRM agree
 * which number "Mark (Company A)" means.
 *
 * Any contact line is enough to release an order unpaid or to owe change
 * (D13, D14).
 */
export function posChosenDetail<T extends PosCustomerDetail>(details: readonly T[], detailId: string | null): T | null {
  const usable = details.filter((detail) => POS_CONTACT_LINE_KINDS.includes(detail.kind));
  const picked = detailId ? usable.find((detail) => detail.id === detailId) : undefined;
  if (picked) return picked;
  for (const kind of POS_CONTACT_LINE_KINDS) {
    const ofKind = usable.filter((detail) => detail.kind === kind);
    const chosen = ofKind.find((detail) => detail.primary) ?? ofKind[0];
    if (chosen) return chosen;
  }
  return null;
}

/** The CRM reference an order holds, or null for a walk-in (and for an order from before #252). */
export function posOrderCustomerRef(order: {
  crmContactId: string | null;
  crmCompanyId: string | null;
  crmDetailId: string | null;
}): PosCustomerRef | null {
  if (!order.crmContactId) return null;
  return { contactId: order.crmContactId, companyId: order.crmCompanyId, detailId: order.crmDetailId };
}

/** One key per reference, so a batch lookup's answers are found again. */
export function posCustomerRefKey(ref: PosCustomerRef): string {
  return `${ref.contactId}\u0000${ref.companyId ?? ''}\u0000${ref.detailId ?? ''}`;
}

/** How many orders the till reads to find its recently used customers. */
export const POS_RECENT_CUSTOMER_ORDERS = 80;
/** How many recently used customers the picker offers before anything is typed. */
export const POS_RECENT_CUSTOMERS_MAX = 8;

/** Distinct contacts in the order given — newest order first — at most `max`. */
export function posRecentContactIds(contactIds: readonly (string | null)[], max = POS_RECENT_CUSTOMERS_MAX): string[] {
  const seen: string[] = [];
  for (const id of contactIds) {
    if (!id || seen.includes(id)) continue;
    seen.push(id);
    if (seen.length >= max) break;
  }
  return seen;
}
