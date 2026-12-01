import { prepareCrmDetail } from '@kwtech/module-crm';
import type { Seeder } from '../types.js';

/**
 * Stock deliveries' typed suppliers, linked to the CRM WHERE A CONTACT CLEARLY
 * MATCHES (#255) — and only there.
 *
 * A delivery's supplier was one line of free text, almost always a name, and
 * #250 forbids matching by name alone (two "Mark"s must not become one). So
 * the only clear match is a supplier typed AS a phone number or an e-mail
 * address that is a live detail of exactly ONE contact of the organization.
 * Everything else keeps its text as it is — the value at the time — and stays
 * unlinked; a delivery can always be recorded with a picked supplier from now
 * on. Nothing is created in the CRM here.
 *
 * A SYNC step, idempotent by the row: a linked delivery holds its
 * `crmContactId`, and one that matched nothing is simply looked at again on
 * the next run (cheap: receipts with a supplier and no link, a page at a time).
 */
const PAGE = 500;

export const crmStockSuppliersSeeder: Seeder = {
  name: 'crm:stock-suppliers',
  phase: 'sync',
  description:
    'Link stock deliveries to the CRM where the typed supplier is a phone or e-mail of exactly one contact (#255). Never by name.',
  async run({ prisma, log }) {
    let linked = 0;
    let looked = 0;
    let after: string | null = null;
    for (;;) {
      const rows: Array<{ id: string; organizationId: string; supplier: string | null }> =
        await prisma.stockMove.findMany({
          where: { crmContactId: null, supplier: { not: null }, ...(after ? { id: { gt: after } } : {}) },
          orderBy: { id: 'asc' },
          take: PAGE,
          select: { id: true, organizationId: true, supplier: true },
        });
      if (rows.length === 0) break;
      after = rows[rows.length - 1]?.id ?? null;
      for (const row of rows) {
        looked += 1;
        const key = clearDetailKey(row.supplier ?? '');
        if (!key) continue;
        const details = await prisma.crmDetail.findMany({
          where: { organizationId: row.organizationId, archivedAt: null, valueKey: key, contactId: { not: null } },
          select: { contactId: true },
          take: 2,
        });
        const contacts = [...new Set(details.map((detail) => detail.contactId))];
        // Exactly one contact, or it is not clear: two people sharing a shop phone is two people.
        if (contacts.length !== 1 || !contacts[0]) continue;
        const updated = await prisma.stockMove.updateMany({
          where: { id: row.id, crmContactId: null },
          data: { crmContactId: contacts[0] },
        });
        linked += updated.count;
      }
      if (rows.length < PAGE) break;
    }
    log(looked === 0 ? 'nothing to link' : `${looked} typed suppliers looked at: ${linked} linked by phone or e-mail`);
  },
};

/**
 * The CRM's key for a supplier typed as a phone number or an e-mail address,
 * or null when it is neither (a name) — never a match by name.
 */
export function clearDetailKey(text: string): string | null {
  const typed = text.trim();
  if (typed === '') return null;
  for (const kind of ['mobile', 'email']) {
    const prepared = prepareCrmDetail(kind, typed);
    if (!('refused' in prepared)) return prepared.valueKey;
  }
  return null;
}
