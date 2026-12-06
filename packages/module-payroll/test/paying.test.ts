import { checkRunPay } from '../src/domain/runs.js';
import { PayrollWriteError } from '../src/server/payroll.errors.js';
import { ACTOR, addEmployee, fakeBooks, harness, NOW, SCOPE } from './harness.js';

const CONTACTS = { ana: { name: 'Ana Cruz' }, ben: { name: 'Ben Reyes' } };

async function refusal(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof PayrollWriteError) return error.reason;
    throw error;
  }
  throw new Error('expected a refusal');
}

/** Two people at ₱15,000 a half-month, on a finalized run for 16–30 Nov. */
async function finalizedRun(books = fakeBooks()) {
  const h = harness({ contacts: CONTACTS, books });
  await addEmployee(h, 'ana');
  await addEmployee(h, 'ben');
  const runId = await h.runs.create(SCOPE, ACTOR, { frequency: 'semi_monthly', periodFrom: '2026-11-16' });
  await h.runs.finalize(SCOPE, ACTOR, runId, (await h.reads.run(SCOPE, runId)).version, NOW);
  const version = async () => (await h.reads.run(SCOPE, runId)).version;
  return { h, books, runId, version };
}

describe('paying a run (#288)', () => {
  it('⚠ marks it paid and records ONE books entry for the net total, keyed by the run', async () => {
    const { h, books, runId, version } = await finalizedRun();
    await h.runs.pay(SCOPE, ACTOR, runId, await version(), { place: 'cash', payDay: '2026-11-30' }, NOW);
    const run = await h.reads.run(SCOPE, runId);
    expect(run).toMatchObject({ status: 'paid', paidPlace: 'cash', payDay: '2026-11-30', booksState: 'posted' });
    expect([...books.entries.entries()]).toEqual([
      [runId, { amount: 3_000_000, place: 'cash', day: '2026-11-30', voided: false }],
    ]);
    // Pressed again: the run is paid already, and the books still hold one entry.
    expect(
      await refusal(h.runs.pay(SCOPE, ACTOR, runId, run.version, { place: 'cash', payDay: '2026-11-30' }, NOW)),
    ).toBe('not_finalized');
    expect(await refusal(h.runs.postToBooks(SCOPE, ACTOR, runId, NOW))).toBe('not_postable');
    expect(books.entries.size).toBe(1);
  });

  it('⚠ pays even when the books are down, and "Post to books" records it once, later', async () => {
    const books = fakeBooks();
    const { h, runId, version } = await finalizedRun(books);
    books.down = true;
    await h.runs.pay(SCOPE, ACTOR, runId, await version(), { place: 'bank', payDay: '2026-12-01' }, NOW);
    expect(await h.reads.run(SCOPE, runId)).toMatchObject({ status: 'paid', booksState: 'not_posted' });
    books.down = false;
    await h.runs.postToBooks(SCOPE, ACTOR, runId, NOW);
    await h.runs.postToBooks(SCOPE, ACTOR, runId, NOW).catch(() => undefined);
    expect(await h.reads.run(SCOPE, runId)).toMatchObject({ booksState: 'posted', booksNote: null });
    expect(books.entries.size).toBe(1);
  });

  it('without books, pays and says "not connected"', async () => {
    const h = harness({ contacts: CONTACTS });
    await addEmployee(h, 'ana');
    const runId = await h.runs.create(SCOPE, ACTOR, { frequency: 'semi_monthly', periodFrom: '2026-11-16' });
    await h.runs.finalize(SCOPE, ACTOR, runId, (await h.reads.run(SCOPE, runId)).version, NOW);
    await h.runs.pay(
      SCOPE,
      ACTOR,
      runId,
      (await h.reads.run(SCOPE, runId)).version,
      { place: 'cash', payDay: '2026-11-30' },
      NOW,
    );
    expect(await h.reads.run(SCOPE, runId)).toMatchObject({
      status: 'paid',
      booksState: 'not_connected',
      booksConnected: false,
    });
    expect(await refusal(h.runs.postToBooks(SCOPE, ACTOR, runId, NOW))).toBe('not_postable');
  });

  it('⚠ refuses a pay day the books are closed on, BEFORE paying, naming the first open day', async () => {
    const books = fakeBooks();
    books.closedThrough = '2026-11-30';
    const { h, runId, version } = await finalizedRun(books);
    expect((await h.reads.run(SCOPE, runId)).booksFirstOpenDay).toBe('2026-12-01');
    const refused = await h.runs
      .pay(SCOPE, ACTOR, runId, await version(), { place: 'cash', payDay: '2026-11-30' }, NOW)
      .catch((error: PayrollWriteError) => error);
    expect(refused).toMatchObject({ reason: 'books_closed', detail: { firstOpenDay: '2026-12-01' } });
    expect((await h.reads.run(SCOPE, runId)).status).toBe('finalized');
  });

  it('⚠ voiding a paid run voids its books entry; refused, and left paid, when that day is closed', async () => {
    const { h, books, runId, version } = await finalizedRun();
    await h.runs.pay(SCOPE, ACTOR, runId, await version(), { place: 'cash', payDay: '2026-11-30' }, NOW);
    books.closedThrough = '2026-11-30';
    expect(await refusal(h.runs.void(SCOPE, ACTOR, runId, await version(), 'Wrong rate', NOW))).toBe('books_closed');
    expect((await h.reads.run(SCOPE, runId)).status).toBe('paid');
    books.closedThrough = null;
    const copyId = await h.runs.correct(SCOPE, ACTOR, runId, await version(), 'Wrong rate', NOW);
    expect(books.entries.get(runId)?.voided).toBe(true);
    expect((await h.reads.run(SCOPE, copyId)).status).toBe('draft');
  });

  it('counts a paid run in the summary on its pay day', async () => {
    const { h, runId, version } = await finalizedRun();
    await h.runs.pay(SCOPE, ACTOR, runId, await version(), { place: 'cash', payDay: '2026-12-01' }, NOW);
    expect(await h.reads.summary(SCOPE, '2026-12-01', '2026-12-31')).toMatchObject({
      runs: 1,
      unpaidNet: 0,
      net: 3_000_000,
    });
    expect((await h.reads.summary(SCOPE, '2026-11-01', '2026-11-30')).runs).toBe(0);
  });
});

describe('the pay rule', () => {
  const run = { status: 'finalized' as const, periodFrom: '2026-11-16', net: 100 };
  it('takes a day from the period’s start to today, from a place, for more than nothing', () => {
    expect(checkRunPay(run, { place: 'cash', payDay: '2026-11-20' }, '2026-12-06')).toBeNull();
    expect(checkRunPay(run, { place: 'gcash', payDay: '2026-11-20' }, '2026-12-06')).toBe('invalid_place');
    expect(checkRunPay(run, { place: 'cash', payDay: '2026-11-15' }, '2026-12-06')).toBe('invalid_day');
    expect(checkRunPay(run, { place: 'cash', payDay: '2026-12-07' }, '2026-12-06')).toBe('future_day');
    expect(checkRunPay({ ...run, net: 0 }, { place: 'cash', payDay: '2026-11-20' }, '2026-12-06')).toBe(
      'nothing_to_pay',
    );
    expect(checkRunPay({ ...run, status: 'draft' }, { place: 'cash', payDay: '2026-11-20' }, '2026-12-06')).toBe(
      'not_finalized',
    );
  });
});
