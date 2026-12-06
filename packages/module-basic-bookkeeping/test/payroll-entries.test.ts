import { ANA, addInvestor, cid, harness, invest, NOW, record, refusedWith, SCOPE } from './harness.js';

/** Pay runs recorded by Payroll (#288): one `payroll` entry a run, an expense in profit, voided only from Payroll. */
describe('pay runs in the books', () => {
  const pay = (h: ReturnType<typeof harness>, clientId: string, day = '2026-10-02', amount = 300_000) =>
    h.entries.recordPayroll(
      SCOPE,
      ANA,
      { amount, place: 'cash', day, description: 'Payroll 1–15 Oct 2026 · 2 people', clientId },
      NOW,
    );

  it('⚠ records a run ONCE, however often it is retried', async () => {
    const h = harness();
    const first = await pay(h, 'run-1');
    const again = await pay(h, 'run-1');
    expect(again.id).toBe(first.id);
    const page = await h.ledger.entries(SCOPE, {}, NOW);
    expect(page.entries.filter((entry) => entry.kind === 'payroll')).toHaveLength(1);
    expect(first).toMatchObject({ kind: 'payroll', amount: 300_000, category: 'Payroll' });
  });

  it('takes the net total from cash on hand, and from profit as an expense', async () => {
    const h = harness();
    await record(h, { kind: 'sales', amount: 1_000_000, day: '2026-10-01' });
    await pay(h, 'run-1');
    const overview = await h.ledger.overview(SCOPE, NOW);
    expect(overview.money.total).toBe(700_000);
    const preview = await h.investors.preview(SCOPE, '2026-10-02', 0, NOW);
    expect(preview.profit).toMatchObject({ sales: 1_000_000, expenses: 300_000, profit: 700_000 });
  });

  it('⚠ refuses paying or voiding into a period whose profit is shared, and says the first open day', async () => {
    const h = harness();
    const gil = await addInvestor(h, 'Gil');
    await invest(h, { kind: 'capital', investorId: gil.id, amount: 1_000_000, day: '2026-09-01' });
    await pay(h, 'run-sep', '2026-09-15');
    await record(h, { kind: 'sales', amount: 1_000_000, day: '2026-09-20' });
    expect(await h.entries.firstOpenDay(SCOPE)).toBeNull();
    await h.investors.share(SCOPE, ANA, { toDay: '2026-09-30', kept: 0, clientId: cid() }, NOW);

    expect(await h.entries.firstOpenDay(SCOPE)).toBe('2026-10-01');
    await refusedWith(pay(h, 'run-late', '2026-09-30'), 'day_shared');
    await refusedWith(h.entries.voidPayroll(SCOPE, ANA, 'run-sep', 'Wrong amounts'), 'day_shared');
  });

  it('voids by the run, and says when nothing is there to void', async () => {
    const h = harness();
    await pay(h, 'run-1');
    expect(await h.entries.voidPayroll(SCOPE, ANA, 'run-1', 'Run voided in Payroll')).toBe('voided');
    expect(await h.entries.voidPayroll(SCOPE, ANA, 'run-1', 'Run voided in Payroll')).toBe('absent');
    expect(await h.entries.voidPayroll(SCOPE, ANA, 'never-posted', 'Run voided in Payroll')).toBe('absent');
    expect((await h.ledger.overview(SCOPE, NOW)).money.total).toBe(0);
  });

  it('⚠ refuses a void from the books themselves: the run would still read "in the books"', async () => {
    const h = harness();
    const entry = await pay(h, 'run-1');
    await refusedWith(h.entries.void(SCOPE, ANA, entry.id, 'Mistake'), 'part_of_payroll');
  });

  it('refuses a pay day in the future, as every entry', async () => {
    const h = harness();
    await refusedWith(pay(h, 'run-1', '2027-01-01'), 'future_day');
  });
});
