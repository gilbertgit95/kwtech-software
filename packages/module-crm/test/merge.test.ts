import type { ContactRelinker } from '@kwtech/module-kit';
import { mergeOutcomeText } from '../src/react/view/merge.js';
import { CrmEventPublisher } from '../src/server/crm.events.js';
import { CrmMergeService } from '../src/server/crm-merge.service.js';
import { harness, ORG, SCOPE } from './harness.js';

/** An app's relinker that records what it was asked, or fails the first time. */
function app(name: string, options: { failOnce?: boolean } = {}) {
  const asked: Array<[string, string]> = [];
  let fail = options.failOnce ?? false;
  const relinker: ContactRelinker = {
    app: name,
    async relink(_org, from, to) {
      if (fail) {
        fail = false;
        throw new Error('database busy');
      }
      asked.push([from, to]);
      return 3;
    },
  };
  return { relinker, asked };
}

async function twoMarks(relinkers: ContactRelinker[] = []) {
  const h = harness();
  const merges = new CrmMergeService(h.client, new CrmEventPublisher(), relinkers);
  const acme = await h.writes.createCompany(SCOPE, 'u1', { name: 'Acme' });
  const beta = await h.writes.createCompany(SCOPE, 'u1', { name: 'Beta' });
  const kept = await h.writes.createContact(SCOPE, 'u1', {
    name: 'Mark Santos',
    note: 'Regular',
    details: [{ kind: 'mobile', value: '0917 123 4567', primary: true }],
  });
  const merged = await h.writes.createContact(SCOPE, 'u1', {
    name: 'Mark S.',
    note: 'Pays cash',
    details: [
      { kind: 'mobile', value: '+63 917 123 4567', primary: true },
      { kind: 'email', value: 'mark@example.ph', primary: true },
    ],
  });
  await h.writes.linkCompanyContact(ORG, 'u1', kept, acme, 'Owner');
  await h.writes.linkCompanyContact(ORG, 'u1', merged, acme, 'Buyer');
  await h.writes.linkCompanyContact(ORG, 'u1', merged, beta, 'Partner');
  return { ...h, merges, kept, merged, acme, beta };
}

describe('merging duplicate contacts (#256)', () => {
  it('moves details and companies to the kept one, archives the merged one pointing to it, and logs both', async () => {
    const h = await twoMarks();
    const outcome = await h.merges.merge(ORG, 'u2', h.kept, h.merged);
    expect(outcome.completed).toBe(true);

    const page = await h.reads.contactPage(ORG, h.kept);
    // The same phone is kept once; the e-mail moves over.
    expect(
      page?.details
        .filter((d) => d.archivedAt === null)
        .map((d) => d.kind)
        .sort(),
    ).toEqual(['email', 'mobile']);
    expect(page?.companies.filter((c) => c.row.archivedAt === null).map((c) => c.company.name)).toEqual([
      'Acme',
      'Beta',
    ]);
    expect(page?.contact.note).toContain('Pays cash');

    const gone = await h.reads.contactPage(ORG, h.merged);
    expect([gone?.contact.mergedIntoId, gone?.contact.archivedAt !== null]).toEqual([h.kept, true]);
    const log = await h.reads.changes(ORG, { contactId: h.kept });
    expect(log.rows.some((row) => row.field === 'merged' && row.fromValue === 'Mark S.')).toBe(true);
  });

  it('asks every app to move its links, and a reference to the merged one reads as the kept one', async () => {
    const pos = app('pos');
    const books = app('books');
    const h = await twoMarks([pos.relinker, books.relinker]);
    const outcome = await h.merges.merge(ORG, 'u2', h.kept, h.merged);
    expect(outcome.done).toEqual([
      { app: 'pos', moved: 3 },
      { app: 'books', moved: 3 },
    ]);
    expect(pos.asked).toEqual([[h.merged, h.kept]]);
    const [now] = await h.directory.current(ORG, [{ contactId: h.merged, companyId: null, detailId: null }]);
    expect([now?.contactId, now?.contactName, now?.contactArchived]).toEqual([h.merged, 'Mark Santos', false]);
  });

  it('⚠ a merge that stops part-way is finished by asking again, skipping what is done', async () => {
    const pos = app('pos');
    const stock = app('stock', { failOnce: true });
    const h = await twoMarks([pos.relinker, stock.relinker]);
    const first = await h.merges.merge(ORG, 'u2', h.kept, h.merged);
    expect([first.completed, first.waitingFor]).toEqual([false, 'stock']);
    expect((await h.merges.unfinished(ORG, h.kept)).map((row) => row.mergedContactId)).toEqual([h.merged]);
    const again = await h.merges.merge(ORG, 'u2', h.kept, h.merged);
    expect(again.completed).toBe(true);
    // The POS was asked once: its step was already done.
    expect(pos.asked).toHaveLength(1);
    expect(await h.merges.unfinished(ORG, h.kept)).toEqual([]);
  });

  it('refuses merging into itself, into a merged-away one, or the same contact into somebody else', async () => {
    const h = await twoMarks();
    await expect(h.merges.merge(ORG, 'u2', h.kept, h.kept)).rejects.toMatchObject({ reason: 'invalid_merge' });
    await h.merges.merge(ORG, 'u2', h.kept, h.merged);
    await expect(h.merges.merge(ORG, 'u2', h.merged, h.kept)).rejects.toMatchObject({ reason: 'invalid_merge' });
    const other = await h.writes.createContact(SCOPE, 'u1', { name: 'Someone' });
    await expect(h.merges.merge(ORG, 'u2', other, h.merged)).rejects.toMatchObject({ reason: 'already_merged' });
  });
});

describe('what the screen says after a merge', () => {
  it('done, with the records each app moved', () => {
    expect(
      mergeOutcomeText({
        completed: true,
        waitingFor: null,
        done: [
          { app: 'pos', moved: 4 },
          { app: 'stock', moved: 0 },
        ],
      }),
    ).toBe('Merged. Records moved: 4 in the point of sale.');
  });

  it('waiting for an app, and how to finish', () => {
    expect(mergeOutcomeText({ completed: false, waitingFor: 'books', done: [] })).toContain('the books could not move');
  });
});
