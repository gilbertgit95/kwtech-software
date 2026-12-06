import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { planCrmMergeLink } from '../domain/members.js';
import { CRM_NOTE_MAX } from '../domain/names.js';
import { crmRefusal, isUniqueViolation } from './crm.errors.js';
import { CrmEventPublisher } from './crm.events.js';
import type {
  CrmCompanyContactRow,
  CrmContactFields,
  CrmContactRow,
  CrmMergeDelegates,
  CrmMergeRow,
  CrmTransaction,
  CrmWriteClient,
} from './crm.repository.js';
import type { CrmOrg } from './crm.service.js';
import { CRM_PRISMA_WRITE, CRM_RELINKERS } from './crm.tokens.js';
import type { CrmRelinker } from './ports.js';

/** How a merge ended: every app done, or one still to move its links — retry to finish it. */
export interface CrmMergeOutcome {
  mergeId: string;
  keptContactId: string;
  mergedContactId: string;
  completed: boolean;
  /** The apps that moved their links, with how many rows each. */
  done: ReadonlyArray<{ app: string; moved: number }>;
  /** The app that could not move its links yet, if one stopped the merge. */
  waitingFor: string | null;
}

/**
 * MERGING DUPLICATE CONTACTS, ACROSS EVERY APP (#256), for `crm:manage`.
 *
 * 1. **The CRM's own part, in one transaction with the merge's row**
 *    (`CrmMerge`): the merged contact's details move to the kept one (an
 *    identical phone or e-mail is archived rather than kept twice), its
 *    company links move too (into the kept one's own link to that company
 *    when it has one), its note is added to the kept note, and it is
 *    archived pointing to the kept one (`mergedIntoId`). Both logged.
 * 2. **Each app in turn** (`CRM_RELINKERS`: the POS, the books, booking,
 *    stock) moves its links from the merged contact to the kept one, and is
 *    marked done (`CrmMergeStep`). The values at the time on their records
 *    are never touched.
 * 3. **Complete** once every app is done.
 *
 * ⚠ SAFE TO RUN AGAIN. Asked for the same pair again, step 1 is already
 * there and the done apps are skipped, so a merge that stopped part-way — a
 * server restarted, an app's database busy — is finished by asking again.
 * Until then nothing reads wrong: a reference to the merged contact reads as
 * the kept one.
 */
@Injectable()
export class CrmMergeService {
  private readonly logger = new Logger('CrmMerge');

  constructor(
    @Inject(CRM_PRISMA_WRITE) private readonly prisma: CrmWriteClient,
    private readonly events: CrmEventPublisher,
    /** Unbound or empty: only the CRM's part — see `CRM_RELINKERS`. */
    @Optional() @Inject(CRM_RELINKERS) private readonly relinkers?: readonly CrmRelinker[],
  ) {}

  async merge(org: CrmOrg, actorId: string, keptContactId: string, mergedContactId: string): Promise<CrmMergeOutcome> {
    if (keptContactId === mergedContactId) throw crmRefusal('invalid_merge');
    const earlier = await this.prisma.crmMerge.findFirst({ where: { ...org, mergedContactId } });
    if (earlier && earlier.keptContactId !== keptContactId) throw crmRefusal('already_merged');
    const merge = earlier ?? (await this.mergeInCrm(org, actorId, keptContactId, mergedContactId));
    const outcome = await this.finish(org, merge);
    // Every screen showing either of them reads again — in the CRM and, through the listener, in every app.
    await this.events.changed({
      organizationId: org.organizationId,
      subject: 'contact',
      id: keptContactId,
      contactId: keptContactId,
      companyId: null,
      actorId,
    });
    return outcome;
  }

  /** Merges this contact was part of and that still wait for an app — what "Finish merging" offers. */
  async unfinished(org: CrmOrg, contactId: string): Promise<readonly CrmMergeRow[]> {
    return this.prisma.crmMerge.findMany({
      where: { ...org, completedAt: null, OR: [{ keptContactId: contactId }, { mergedContactId: contactId }] },
      orderBy: [{ createdAt: 'asc' }],
      take: 20,
    });
  }

  /** Step 1: the CRM's own part and the merge's row, together. */
  private async mergeInCrm(org: CrmOrg, actorId: string, keptId: string, mergedId: string): Promise<CrmMergeRow> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const kept = await tx.crmContact.findFirst({ where: { ...org, id: keptId } });
        const merged = await tx.crmContact.findFirst({ where: { ...org, id: mergedId } });
        if (!kept || !merged) throw crmRefusal('not_found');
        // The kept one must be live and still itself; the merged one must not have gone already.
        if (kept.archivedAt !== null || kept.mergedIntoId !== null) throw crmRefusal('invalid_merge');
        if (merged.mergedIntoId !== null) throw crmRefusal('already_merged');
        // #284: two different accounts are two different people — refused before anything moves.
        const link = planCrmMergeLink(kept.userId, merged.userId);
        if (link.kind === 'refuse') throw crmRefusal('merge_linked_members');

        const row = await tx.crmMerge.create({
          data: { ...org, keptContactId: keptId, mergedContactId: mergedId, actorId },
        });
        await moveDetails(tx, org, actorId, { contactId: mergedId }, { contactId: keptId });
        await moveLinks(tx, org, actorId, mergedId, keptId);
        await mergeOwnFields(tx, org, actorId, kept, merged);
        const archived = await tx.crmContact.updateMany({
          where: { ...org, id: merged.id, version: merged.version },
          data: {
            archivedAt: merged.archivedAt ?? new Date(),
            mergedIntoId: kept.id,
            // ⚠ Cleared FIRST: the one-member-one-contact unique would refuse the kept one taking it below.
            ...(link.kind === 'move' ? { userId: null } : {}),
            updatedById: actorId,
            version: { increment: 1 },
          },
        });
        if (archived.count === 0) throw crmRefusal('conflict');
        if (link.kind === 'move') await moveMemberLink(tx, org, actorId, kept.id, merged.id, link.userId);
        await tx.crmChange.createMany({
          data: [
            change(org, actorId, kept.id, { field: 'merged', fromValue: merged.name, toValue: kept.name }),
            change(org, actorId, merged.id, { field: 'merged', fromValue: merged.name, toValue: kept.name }),
          ],
        });
        return row;
      });
    } catch (error) {
      // Two people merging the same contact at once: one merge, and the second hears why.
      if (isUniqueViolation(error)) throw crmRefusal('already_merged');
      throw error;
    }
  }

  /** Steps 2 and 3: each app not done yet, in turn; complete when all are. */
  private async finish(org: CrmOrg, merge: CrmMergeRow): Promise<CrmMergeOutcome> {
    const steps = await this.prisma.crmMergeStep.findMany({ where: { mergeId: merge.id } });
    const done = steps.map((step) => ({ app: step.app, moved: step.moved }));
    const base = { mergeId: merge.id, keptContactId: merge.keptContactId, mergedContactId: merge.mergedContactId };
    // One at a time, in order: each is a write in another app, and the first to fail stops the rest for a retry.
    for (const relinker of this.relinkers ?? []) {
      if (done.some((step) => step.app === relinker.app)) continue;
      let moved: number;
      try {
        moved = await relinker.relink(org.organizationId, merge.mergedContactId, merge.keptContactId);
      } catch (error) {
        this.logger.warn(`A merge is waiting for ${relinker.app}: ${(error as Error).message}`);
        return { ...base, completed: false, done, waitingFor: relinker.app };
      }
      try {
        await this.prisma.crmMergeStep.create({ data: { mergeId: merge.id, app: relinker.app, moved } });
      } catch (error) {
        // Another run marked it first: the links are moved either way.
        if (!isUniqueViolation(error)) throw error;
      }
      done.push({ app: relinker.app, moved });
    }
    if (merge.completedAt === null) {
      await this.prisma.crmMerge.updateMany({ where: { ...org, id: merge.id }, data: { completedAt: new Date() } });
    }
    return { ...base, completed: true, done, waitingFor: null };
  }
}

type Tx = CrmTransaction & CrmMergeDelegates;

/**
 * The merged contact's account link, onto the kept one (#284), which had
 * none (`planCrmMergeLink`). Read again for its version: the merge has
 * already changed the kept contact's note or fields in this transaction.
 */
async function moveMemberLink(
  tx: Tx,
  org: CrmOrg,
  actorId: string,
  keptId: string,
  mergedId: string,
  userId: string,
): Promise<void> {
  const kept = await tx.crmContact.findFirst({ where: { ...org, id: keptId } });
  if (!kept) throw crmRefusal('not_found');
  const moved = await tx.crmContact.updateMany({
    where: { ...org, id: kept.id, version: kept.version },
    data: { userId, updatedById: actorId, version: { increment: 1 } },
  });
  if (moved.count === 0) throw crmRefusal('conflict');
  await tx.crmChange.createMany({
    data: [
      change(org, actorId, kept.id, { field: 'member', fromValue: null, toValue: userId }),
      change(org, actorId, mergedId, { field: 'member', fromValue: userId, toValue: null }),
    ],
  });
}
type Owner = { contactId: string } | { companyContactId: string };

/**
 * A merged owner's live details, onto the kept owner: one the kept owner
 * already has (same kind, same key) is archived instead of kept twice; a
 * primary the kept owner already has of that kind stops being primary.
 */
async function moveDetails(tx: Tx, org: CrmOrg, actorId: string, from: Owner, to: Owner): Promise<void> {
  const where = (owner: Owner) =>
    'contactId' in owner ? { contactId: owner.contactId } : { companyContactId: owner.companyContactId };
  const [theirs, ours] = await Promise.all([
    tx.crmDetail.findMany({ where: { ...org, archivedAt: null, ...where(from) } }),
    tx.crmDetail.findMany({ where: { ...org, archivedAt: null, ...where(to) } }),
  ]);
  const have = new Set(ours.map((detail) => `${detail.kind}\u0000${detail.valueKey}`));
  const primaries = new Set(ours.filter((detail) => detail.primary).map((detail) => detail.kind));
  // One at a time: each is a compare-and-set on its version, inside the one transaction.
  for (const detail of theirs) {
    const same = have.has(`${detail.kind}\u0000${detail.valueKey}`);
    const data = same
      ? { archivedAt: new Date(), updatedById: actorId, version: { increment: 1 as const } }
      : {
          contactId: 'contactId' in to ? to.contactId : null,
          companyContactId: 'companyContactId' in to ? to.companyContactId : null,
          primary: detail.primary && !primaries.has(detail.kind),
          updatedById: actorId,
          version: { increment: 1 as const },
        };
    const moved = await tx.crmDetail.updateMany({ where: { ...org, id: detail.id, version: detail.version }, data });
    if (moved.count === 0) throw crmRefusal('conflict');
    if (!same && detail.primary) primaries.add(detail.kind);
    have.add(`${detail.kind}\u0000${detail.valueKey}`);
  }
}

/**
 * The merged contact's company links, onto the kept contact: into the kept
 * one's own link to that company when there is one (its details moved, the
 * merged link archived, the kept link brought back if it was archived), else
 * the link itself moves.
 */
async function moveLinks(tx: Tx, org: CrmOrg, actorId: string, mergedId: string, keptId: string): Promise<void> {
  const [theirs, ours] = await Promise.all([
    tx.crmCompanyContact.findMany({ where: { ...org, contactId: mergedId } }),
    tx.crmCompanyContact.findMany({ where: { ...org, contactId: keptId } }),
  ]);
  const byCompany = new Map(ours.map((link) => [link.companyId, link]));
  for (const link of theirs) {
    const existing = byCompany.get(link.companyId);
    if (!existing) {
      const moved = await tx.crmCompanyContact.updateMany({
        where: { ...org, id: link.id, version: link.version },
        data: { contactId: keptId, updatedById: actorId, version: { increment: 1 } },
      });
      if (moved.count === 0) throw crmRefusal('conflict');
      continue;
    }
    await moveDetails(tx, org, actorId, { companyContactId: link.id }, { companyContactId: existing.id });
    if (link.archivedAt === null) {
      await setLinkArchived(tx, org, actorId, link, true);
      if (existing.archivedAt !== null) await setLinkArchived(tx, org, actorId, existing, false);
    }
  }
}

async function setLinkArchived(
  tx: Tx,
  org: CrmOrg,
  actorId: string,
  link: CrmCompanyContactRow,
  archived: boolean,
): Promise<void> {
  const changed = await tx.crmCompanyContact.updateMany({
    where: { ...org, id: link.id, version: link.version },
    data: { archivedAt: archived ? new Date() : null, updatedById: actorId, version: { increment: 1 } },
  });
  if (changed.count === 0) throw crmRefusal('conflict');
}

/**
 * What the merged contact knew that the kept one did not, written in ONE
 * update (it compares the kept one's version once): its note, added and
 * marked, and — where the kept one has none — its country, nickname and
 * birthday (#268). Nothing typed about a person is lost; nothing the kept one
 * has is overwritten.
 */
async function mergeOwnFields(tx: Tx, org: CrmOrg, actorId: string, kept: CrmContactRow, merged: CrmContactRow) {
  const data: CrmContactFields & { note?: string } = {};
  const logged: Array<{ field: string; fromValue: string | null; toValue: string | null }> = [];
  if (merged.note.trim() !== '') {
    data.note = (kept.note ? `${kept.note}\n\nFrom ${merged.name}, merged in: ${merged.note}` : merged.note).slice(
      0,
      CRM_NOTE_MAX,
    );
  }
  if (kept.countryCode === null && merged.countryCode !== null) {
    data.countryCode = merged.countryCode;
    logged.push({ field: 'country', fromValue: '', toValue: merged.countryCode });
  }
  if (kept.nickname === '' && merged.nickname !== '') {
    data.nickname = merged.nickname;
    data.nicknameKey = merged.nicknameKey;
    logged.push({ field: 'nickname', fromValue: '', toValue: merged.nickname });
  }
  if (kept.birthday === null && merged.birthday !== null) {
    data.birthday = merged.birthday;
    logged.push({ field: 'birthday', fromValue: '', toValue: merged.birthday });
  }
  if (Object.keys(data).length === 0) return;
  const changed = await tx.crmContact.updateMany({
    where: { ...org, id: kept.id, version: kept.version },
    data: { ...data, updatedById: actorId, version: { increment: 1 } },
  });
  if (changed.count === 0) throw crmRefusal('conflict');
  if (logged.length > 0) {
    await tx.crmChange.createMany({ data: logged.map((entry) => change(org, actorId, kept.id, entry)) });
  }
}

function change(
  org: CrmOrg,
  actorId: string,
  contactId: string,
  entry: { field: string; fromValue: string | null; toValue: string | null },
) {
  return {
    organizationId: org.organizationId,
    subject: 'contact' as const,
    subjectId: contactId,
    contactId,
    companyId: null,
    ...entry,
    actorId,
  };
}
