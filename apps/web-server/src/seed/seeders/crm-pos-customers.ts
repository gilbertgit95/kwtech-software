import { CRM_NOTE_MAX, crmNameKey, type PreparedCrmDetail, prepareCrmDetail, prepareCrmName } from '@kwtech/module-crm';
import type { Seeder } from '../types.js';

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
 * ## The rules (#250, "Migration")
 *
 * - **Matched by phone or e-mail only, never by name.** Two "Mark"s with no
 *   number in common stay two contacts; `crm:manage` merges real duplicates
 *   later. A customer whose phone or e-mail is already on a contact of the
 *   same organization — moved from another store a moment ago, or added in
 *   the CRM — joins that contact.
 * - **Nothing is lost.** The phone, e-mail and Facebook link become details of
 *   those kinds (an `m.me` / Messenger link a Messenger detail). One the CRM
 *   would refuse ("0917 123 4567 loc 2") goes into the note as typed.
 * - **Both notes kept**, each marked with its store, when two stores held the
 *   same person.
 * - **Orders are linked** (`crmContactId`) and keep their copied name and
 *   contact as the values at the time; a walk-in's free text is left alone.
 * - An archived POS customer becomes an archived contact — out of every
 *   picker, as it was out of the till's — unless it joins a live one.
 * - Every contact and detail made is in the CRM's change log, by the person
 *   who recorded the customer.
 * - ⚠ NOT COUNTED AGAINST THE PLAN'S CONTACT CAP: these are records the
 *   organization already had, and refusing to move them would lose history.
 *   The cap applies to adding from the next sale on.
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
    const workspaceNames = new Map(
      (
        await prisma.permWorkspace.findMany({
          where: { id: { in: [...new Set(pending.map((row) => row.workspaceId))] } },
          select: { id: true, name: true },
        })
      ).map((row) => [row.id, row.name]),
    );

    let created = 0;
    let joined = 0;
    let orders = 0;
    // ⚠ ONE CUSTOMER AT A TIME, IN ORDER: the second store's "Mark" must find the contact the first one just became.
    for (const customer of pending) {
      const store = workspaceNames.get(customer.workspaceId) ?? 'a store';
      const plan = planPosCustomerContact(customer, store);
      const org = { organizationId: customer.organizationId };
      const outcome = await prisma.$transaction(async (tx) => {
        const keys = plan.details
          .filter((detail) => ['mobile', 'telephone', 'email'].includes(detail.kind))
          .map((detail) => detail.valueKey);
        const match = keys.length
          ? await tx.crmDetail.findFirst({
              where: { ...org, archivedAt: null, valueKey: { in: keys }, companyId: null },
              orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
            })
          : null;
        const matchedContactId =
          match?.contactId ??
          (match?.companyContactId
            ? (await tx.crmCompanyContact.findFirst({ where: { ...org, id: match.companyContactId } }))?.contactId
            : undefined);
        const existing = matchedContactId
          ? await tx.crmContact.findFirst({ where: { ...org, id: matchedContactId, archivedAt: null } })
          : null;

        const actorId = customer.createdById;
        const contact =
          existing ??
          (await tx.crmContact.create({
            data: {
              ...org,
              name: plan.name,
              nameKey: plan.nameKey,
              note: plan.note,
              archivedAt: customer.archivedAt,
              createdById: actorId,
              updatedById: actorId,
            },
          }));
        const changes: {
          field: string;
          fromValue: string | null;
          toValue: string | null;
          subject: string;
          subjectId: string;
        }[] = [];
        if (!existing)
          changes.push({
            subject: 'contact',
            subjectId: contact.id,
            field: 'created',
            fromValue: null,
            toValue: plan.name,
          });

        if (existing && plan.note) {
          // Both notes kept, each marked with its store (#250).
          const note = existing.note ? `${existing.note}\n\n${plan.note}` : plan.note;
          await tx.crmContact.update({
            where: { id: existing.id },
            data: { note, updatedById: actorId, version: { increment: 1 } },
          });
          changes.push({
            subject: 'contact',
            subjectId: existing.id,
            field: 'note',
            fromValue: existing.note,
            toValue: note,
          });
        }

        // Only details the contact does not already have — a match was made on one of them.
        const theirs = await tx.crmDetail.findMany({ where: { ...org, contactId: contact.id, archivedAt: null } });
        const have = new Set(theirs.map((detail) => `${detail.kind}\u0000${detail.valueKey}`));
        for (const detail of plan.details) {
          if (have.has(`${detail.kind}\u0000${detail.valueKey}`)) continue;
          const primary = !theirs.some((one) => one.kind === detail.kind && one.primary);
          const row = await tx.crmDetail.create({
            data: {
              ...org,
              kind: detail.kind,
              value: detail.value,
              valueKey: detail.valueKey,
              label: detail.label,
              primary,
              contactId: contact.id,
              createdById: actorId,
              updatedById: actorId,
            },
          });
          theirs.push(row);
          changes.push({
            subject: 'detail',
            subjectId: row.id,
            field: 'created',
            fromValue: null,
            toValue: `${detail.kind}: ${detail.value}`,
          });
        }
        if (changes.length > 0) {
          await tx.crmChange.createMany({
            data: changes.map((change) => ({
              ...org,
              subject: change.subject as 'contact' | 'detail',
              subjectId: change.subjectId,
              contactId: contact.id,
              companyId: null,
              field: change.field,
              fromValue: change.fromValue,
              toValue: change.toValue,
              actorId,
            })),
          });
        }

        await tx.posCustomer.update({ where: { id: customer.id }, data: { crmContactId: contact.id } });
        const linked = await tx.posOrder.updateMany({
          where: { workspaceId: customer.workspaceId, customerId: customer.id, crmContactId: null },
          data: { crmContactId: contact.id },
        });
        return { joined: existing !== null, orders: linked.count };
      });
      if (outcome.joined) joined += 1;
      else created += 1;
      orders += outcome.orders;
    }
    log(
      `${pending.length} customers moved: ${created} new contacts, ${joined} joined a contact with the same phone or e-mail; ${orders} orders linked`,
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

/** What one POS customer becomes in the CRM: a name, its details, and the note — marked with its store. */
export interface PosCustomerContactPlan {
  name: string;
  nameKey: string;
  details: readonly PreparedCrmDetail[];
  note: string;
}

/**
 * The contact a POS customer becomes, decided without a database. A detail
 * the CRM refuses goes into the note as typed, so nothing is lost.
 */
export function planPosCustomerContact(customer: PosCustomerToMove, store: string): PosCustomerContactPlan {
  const prepared = prepareCrmName(customer.name);
  const name = 'refused' in prepared ? customer.name.trim().slice(0, 120) || 'Unnamed customer' : prepared.name;
  const details: PreparedCrmDetail[] = [];
  const keptAsText: string[] = [];
  const tryDetail = (kind: string, value: string | null, what: string) => {
    if (!value?.trim()) return;
    const detail = prepareCrmDetail(kind, value);
    if ('refused' in detail) keptAsText.push(`${what}: ${value.trim()}`);
    else details.push(detail);
  };
  tryDetail('mobile', customer.phone, 'Phone');
  tryDetail('email', customer.email, 'E-mail');
  tryDetail(facebookKind(customer.facebookUrl), customer.facebookUrl, 'Facebook');

  const lines = [customer.note?.trim() ?? '', ...keptAsText].filter((line) => line !== '');
  // Cut at the CRM's note limit, so a long POS note still moves rather than failing the step.
  const note = lines.length > 0 ? `From ${store}'s point of sale: ${lines.join('\n')}`.slice(0, CRM_NOTE_MAX) : '';
  return { name, nameKey: crmNameKey(name), details, note };
}

/** A Messenger thread (`m.me/…`, messenger.com) is a Messenger detail; any other Facebook link a Facebook one. */
export function facebookKind(url: string | null): 'facebook' | 'messenger' {
  const host = (url ?? '')
    .toLowerCase()
    .replace(/^https?:\/\//u, '')
    .replace(/^www\./u, '');
  return host.startsWith('m.me/') || host.startsWith('messenger.com/') ? 'messenger' : 'facebook';
}
