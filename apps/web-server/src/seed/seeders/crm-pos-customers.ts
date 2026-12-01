import type { Seeder } from '../types.js';
import { type CrmContactPlan, moveIntoCrm, planCrmContact, workspaceNames } from './crm-moving.js';

/**
 * The point of sale's own customers become the organization's CRM contacts
 * (#252), and their orders are linked to them.
 *
 * ## Why a SYNC step
 *
 * It must run on the update that ships #252 — on every install, unattended —
 * and again after anything that writes `pos_customer` the old way (the
 * `pos:history` importer). It is idempotent BY A ROW OF ITS OWN: a customer
 * moved records where it went (`pos_customer.crmContactId`), so the next run
 * finds nothing to do.
 *
 * ## The rules (#250, "Migration") — `crm-moving.ts`
 *
 * Matched by phone or e-mail, then by the same name when exactly one contact has it (#264); nothing lost; both notes
 * kept, each marked with its store; logged; not counted against the cap. And
 * here:
 *
 * - The phone, e-mail and Facebook link become details of those kinds (an
 *   `m.me` / Messenger link a Messenger detail).
 * - **Orders are linked** (`crmContactId`) and keep their copied name and
 *   contact as the values at the time; a walk-in's free text is left alone.
 * - An archived POS customer becomes an archived contact — out of every
 *   picker, as it was out of the till's — unless it joins a live one.
 */
export const crmPosCustomersSeeder: Seeder = {
  name: 'crm:pos-customers',
  phase: 'sync',
  description:
    'Move point-of-sale customers into the CRM (matched by phone or e-mail only) and link their orders (#252). Once per customer.',
  async run({ prisma, log }) {
    const pending = await prisma.posCustomer.findMany({
      where: { crmContactId: null },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    if (pending.length === 0) {
      log('nothing to move');
      return;
    }
    const stores = await workspaceNames(
      prisma,
      pending.map((row) => row.workspaceId),
    );

    let created = 0;
    let joined = 0;
    let orders = 0;
    // ⚠ ONE CUSTOMER AT A TIME, IN ORDER: the second store's "Mark" must find the contact the first one just became.
    for (const customer of pending) {
      const plan = planPosCustomerContact(customer, stores.get(customer.workspaceId) ?? 'a store');
      const outcome = await prisma.$transaction(async (tx) => {
        const moved = await moveIntoCrm(tx, customer.organizationId, plan, customer.createdById, {
          archivedAt: customer.archivedAt,
        });
        await tx.posCustomer.update({ where: { id: customer.id }, data: { crmContactId: moved.contactId } });
        const linked = await tx.posOrder.updateMany({
          where: { workspaceId: customer.workspaceId, customerId: customer.id, crmContactId: null },
          data: { crmContactId: moved.contactId },
        });
        return { joined: moved.joined, orders: linked.count };
      });
      if (outcome.joined) joined += 1;
      else created += 1;
      orders += outcome.orders;
    }
    log(
      `${pending.length} customers moved: ${created} new contacts, ${joined} joined a contact with the same phone, e-mail or name; ${orders} orders linked`,
    );
  },
};

/** A POS customer as the migration reads it. */
export interface PosCustomerToMove {
  name: string;
  phone: string | null;
  email: string | null;
  facebookUrl: string | null;
  note: string | null;
}

/** The contact a POS customer becomes, decided without a database. */
export function planPosCustomerContact(customer: PosCustomerToMove, store: string): CrmContactPlan {
  return planCrmContact(
    customer.name,
    [
      { kind: 'mobile', value: customer.phone, what: 'Phone' },
      { kind: 'email', value: customer.email, what: 'E-mail' },
      { kind: facebookKind(customer.facebookUrl), value: customer.facebookUrl, what: 'Facebook' },
    ],
    customer.note,
    `${store}'s point of sale`,
  );
}

/** A Messenger thread (`m.me/…`, messenger.com) is a Messenger detail; any other Facebook link a Facebook one. */
export function facebookKind(url: string | null): 'facebook' | 'messenger' {
  const host = (url ?? '')
    .toLowerCase()
    .replace(/^https?:\/\//u, '')
    .replace(/^www\./u, '');
  return host.startsWith('m.me/') || host.startsWith('messenger.com/') ? 'messenger' : 'facebook';
}
