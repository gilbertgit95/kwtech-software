import {
  CRM_DEFAULT_COUNTRY,
  CRM_NOTE_MAX,
  crmNameKey,
  type PreparedCrmDetail,
  prepareCrmDetail,
  prepareCrmName,
} from '@kwtech/module-crm';
import type { Prisma } from '../../generated/client.js';

/**
 * MOVING AN APP'S PEOPLE INTO THE CRM (#250, "Migration"): what the
 * `crm:pos-customers` (#252) and `crm:books-people` (#253) sync steps share,
 * so the rules are written once:
 *
 * - **Matched by phone or e-mail first, then by the SAME name (#264).** A
 *   person whose phone or e-mail is already on a contact of the same
 *   organization joins it. Failing that, they join the ONE live contact with
 *   exactly the same name (the same name key) — most of the people being
 *   moved have no phone or e-mail at all, and one person reached from the
 *   till, the books and the loans must not become three contacts. ⚠ Only when
 *   exactly one has that name: two or more already is the "two different
 *   Marks" case, and the person gets a contact of their own for `crm:manage`
 *   to merge if they are the same. This is the import only: nothing added
 *   in the CRM later is ever joined by name.
 * - **Nothing is lost.** A detail the CRM would refuse goes into the note as
 *   typed, and a note joining a contact is added to its note, marked with
 *   where it came from.
 * - **Logged.** Every contact and detail made is in the CRM's change log, by
 *   the person who recorded the row it came from.
 * - ⚠ NOT COUNTED AGAINST THE PLAN'S CONTACT CAP: these are records the
 *   organization already had, and refusing to move them would lose history.
 */

/** What one row of an app becomes in the CRM, decided without a database. */
export interface CrmContactPlan {
  name: string;
  nameKey: string;
  details: readonly PreparedCrmDetail[];
  /** Marked with where it came from; "" for none. */
  note: string;
}

/**
 * A row's person as a contact plan: `name`, its details by kind (each tried,
 * a refused one kept in the note as typed), and its note.
 *
 * @param from what the note is marked with: "Main store's point of sale"
 */
export function planCrmContact(
  name: string,
  details: ReadonlyArray<{ kind: string; value: string | null; what: string }>,
  note: string | null,
  from: string,
): CrmContactPlan {
  const prepared = prepareCrmName(name);
  const shown = 'refused' in prepared ? name.trim().slice(0, 120) || 'Unnamed' : prepared.name;
  const kept: PreparedCrmDetail[] = [];
  const asText: string[] = [];
  for (const detail of details) {
    if (!detail.value?.trim()) continue;
    const tried = prepareCrmDetail(detail.kind, detail.value);
    if ('refused' in tried) asText.push(`${detail.what}: ${detail.value.trim()}`);
    else kept.push(tried);
  }
  const lines = [note?.trim() ?? '', ...asText].filter((line) => line !== '');
  // Cut at the CRM's note limit, so a long note still moves rather than failing the step.
  const text = lines.length > 0 ? `From ${from}: ${lines.join('\n')}`.slice(0, CRM_NOTE_MAX) : '';
  return { name: shown, nameKey: crmNameKey(shown), details: kept, note: text };
}

/**
 * A free-text contact line, as the CRM details it clearly is: a phone, else
 * an e-mail, else nothing — the caller keeps it in the note.
 */
export function freeTextContactDetail(text: string | null): { kind: string; value: string | null; what: string } {
  const value = text?.trim() ?? '';
  if (value === '') return { kind: 'mobile', value: null, what: 'Contact' };
  if (!('refused' in prepareCrmDetail('mobile', value))) return { kind: 'mobile', value, what: 'Contact' };
  if (!('refused' in prepareCrmDetail('email', value))) return { kind: 'email', value, what: 'Contact' };
  // Neither: tried as an e-mail, it is refused and so lands in the note as typed.
  return { kind: 'email', value, what: 'Contact' };
}

/**
 * The contact a plan becomes, inside the caller's transaction: an existing
 * live contact of the organization sharing a phone or e-mail with it (unless
 * `mayJoin` says no), else a new one. Adds the details it lacks and the note,
 * and logs every change by `actorId`.
 */
export async function moveIntoCrm(
  tx: Prisma.TransactionClient,
  organizationId: string,
  plan: CrmContactPlan,
  actorId: string,
  options: { archivedAt?: Date | null; mayJoin?: (contactId: string) => Promise<boolean> } = {},
): Promise<{ contactId: string; joined: boolean; byName: boolean }> {
  const org = { organizationId };
  const keys = plan.details
    .filter((detail) => ['mobile', 'telephone', 'email'].includes(detail.kind))
    .map((detail) => detail.valueKey);
  const match = keys.length
    ? await tx.crmDetail.findFirst({
        where: { ...org, archivedAt: null, valueKey: { in: keys }, companyId: null },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      })
    : null;
  const matchedId =
    match?.contactId ??
    (match?.companyContactId
      ? (await tx.crmCompanyContact.findFirst({ where: { ...org, id: match.companyContactId } }))?.contactId
      : undefined);
  const byDetail = matchedId
    ? await tx.crmContact.findFirst({ where: { ...org, id: matchedId, archivedAt: null, mergedIntoId: null } })
    : null;
  // No phone or e-mail in common: the ONE live contact with exactly this name, if there is exactly one (#264).
  const sameName = byDetail
    ? []
    : await tx.crmContact.findMany({
        where: { ...org, nameKey: plan.nameKey, archivedAt: null, mergedIntoId: null },
        take: 2,
      });
  const candidate = byDetail ?? (sameName.length === 1 ? (sameName[0] ?? null) : null);
  const existing = candidate && (!options.mayJoin || (await options.mayJoin(candidate.id))) ? candidate : null;

  const contact =
    existing ??
    (await tx.crmContact.create({
      data: {
        ...org,
        name: plan.name,
        nameKey: plan.nameKey,
        note: plan.note,
        // Every shop's people so far are in the Philippines (#268): what the migration gave the
        // contacts that existed, and what one moved in after it must get too.
        countryCode: CRM_DEFAULT_COUNTRY,
        archivedAt: options.archivedAt ?? null,
        createdById: actorId,
        updatedById: actorId,
      },
    }));
  const changes: Array<{
    subject: 'contact' | 'detail';
    subjectId: string;
    field: string;
    fromValue: string | null;
    toValue: string | null;
  }> = [];
  if (!existing) {
    changes.push({ subject: 'contact', subjectId: contact.id, field: 'created', fromValue: null, toValue: plan.name });
  }
  if (existing && plan.note) {
    // Both notes kept, each marked with where it came from (#250).
    const note = (existing.note ? `${existing.note}\n\n${plan.note}` : plan.note).slice(0, CRM_NOTE_MAX);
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
    have.add(`${detail.kind}\u0000${detail.valueKey}`);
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
      data: changes.map((change) => ({ ...org, ...change, contactId: contact.id, companyId: null, actorId })),
    });
  }
  return { contactId: contact.id, joined: existing !== null, byName: existing !== null && byDetail === null };
}

/** Workspace names, for marking a moved note with where it came from. */
export async function workspaceNames(
  prisma: {
    permWorkspace: {
      findMany(args: {
        where: { id: { in: string[] } };
        select: { id: true; name: true };
      }): Promise<Array<{ id: string; name: string }>>;
    };
  },
  ids: readonly string[],
): Promise<Map<string, string>> {
  const rows = await prisma.permWorkspace.findMany({
    where: { id: { in: [...new Set(ids)] } },
    select: { id: true, name: true },
  });
  return new Map(rows.map((row) => [row.id, row.name]));
}
