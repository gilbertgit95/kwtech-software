import { PayrollWriteError } from '../src/server/payroll.errors.js';
import { ACTOR, addEmployee, fakePeople, harness, NOW, SCOPE } from './harness.js';

const CONTACTS = {
  ana: { name: 'Ana Cruz' },
  ben: { name: 'Ben Reyes' },
  cy: { name: 'Cy Lim' },
  gone: { name: 'Old Hand', archived: true },
};

async function refusal(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof PayrollWriteError) return error.reason;
    throw error;
  }
  throw new Error('expected a refusal');
}

describe('starting a run', () => {
  it('puts on everybody of that frequency employed in the period, prorating a mid-period start', async () => {
    const h = harness({ contacts: CONTACTS });
    await addEmployee(h, 'ana');
    await addEmployee(h, 'ben', { startDay: '2026-12-10' });
    await addEmployee(h, 'cy', { frequency: 'weekly', basis: 'daily', rate: 61_000 });
    const runId = await h.runs.create(SCOPE, ACTOR, { frequency: 'semi_monthly', periodFrom: '2026-12-01' });
    const run = await h.reads.run(SCOPE, runId);
    expect(run.payslips.map((slip) => [slip.name, slip.base, slip.prorationNote])).toEqual([
      ['Ana Cruz', 1_500_000, null],
      ['Ben Reyes', 600_000, 'From 10 Dec: 6 of 15 days'],
    ]);
    expect(run.payDay).toBe('2026-12-15');
    expect(run.changes[0]?.text).toContain('with 2 people');
    expect(h.events.at(-1)).toEqual({ ...SCOPE, runId, actorId: ACTOR });
  });

  it('copies recurring lines onto every new payslip', async () => {
    const h = harness({ contacts: CONTACTS });
    const ana = await addEmployee(h, 'ana');
    await h.employees.addRecurringLine(SCOPE, ACTOR, ana, { kind: 'deduction', label: 'SSS', amount: 45_000 });
    const runId = await h.runs.create(SCOPE, ACTOR, { frequency: 'semi_monthly', periodFrom: '2026-12-01' });
    const [slip] = (await h.reads.run(SCOPE, runId)).payslips;
    expect(slip?.lines).toEqual([expect.objectContaining({ label: 'SSS', recurring: true })]);
    expect(slip?.net).toBe(1_455_000);
  });

  it('refuses a range that is not one period, and a second run for the same period', async () => {
    const h = harness({ contacts: CONTACTS });
    expect(await refusal(h.runs.create(SCOPE, ACTOR, { frequency: 'semi_monthly', periodFrom: '2026-12-02' }))).toBe(
      'invalid_period',
    );
    await h.runs.create(SCOPE, ACTOR, { frequency: 'semi_monthly', periodFrom: '2026-12-01' });
    expect(await refusal(h.runs.create(SCOPE, ACTOR, { frequency: 'semi_monthly', periodFrom: '2026-12-01' }))).toBe(
      'run_exists',
    );
  });

  it('⚠ starts a changed frequency after the days already on a run, so nobody is on two', async () => {
    const h = harness({ contacts: CONTACTS });
    const ana = await addEmployee(h, 'ana', { frequency: 'monthly' });
    const monthly = await h.runs.create(SCOPE, ACTOR, { frequency: 'monthly', periodFrom: '2026-12-01' });
    // The monthly draft counts as paid: twice a month starts on 1 Jan, not inside December.
    const employee = (await h.reads.overview(SCOPE, ACTOR, NOW)).employees[0];
    await h.employees.save(
      SCOPE,
      ACTOR,
      ana,
      employee?.version ?? 0,
      {
        position: 'Staff',
        basis: 'salary',
        frequency: 'semi_monthly',
        rate: 750_000,
        startDay: '2026-11-01',
        endDay: null,
      },
      NOW,
    );
    const half = await h.runs.create(SCOPE, ACTOR, { frequency: 'semi_monthly', periodFrom: '2026-12-01' });
    const run = await h.reads.run(SCOPE, half);
    expect(run.payslips).toEqual([]);
    expect((await h.reads.overview(SCOPE, ACTOR, NOW)).employees[0]?.frequencySince).toBe('2027-01-01');
    expect((await h.reads.run(SCOPE, monthly)).payslips).toHaveLength(1);
  });
});

describe('nobody paid twice for a day (the backstop)', () => {
  it('⚠ refuses adding somebody already on another run for some of these days, naming it', async () => {
    const h = harness({ contacts: CONTACTS });
    const ana = await addEmployee(h, 'ana', { frequency: 'monthly' });
    await h.runs.create(SCOPE, ACTOR, { frequency: 'monthly', periodFrom: '2026-12-01' });
    const half = await h.runs.create(SCOPE, ACTOR, { frequency: 'semi_monthly', periodFrom: '2026-12-01' });
    // As if the boundary rule were bypassed: the frequency flipped with no lower bound.
    for (const row of h.client.state.payrollEmployee) row.frequency = 'semi_monthly';
    await expect(h.runs.addEmployee(SCOPE, ACTOR, half, 1, ana)).rejects.toThrow(
      'Ana Cruz is already on the run for 1–31 Dec 2026',
    );
  });
});

describe('changing a draft', () => {
  it('⚠ refuses a change made from a screen that read an older version', async () => {
    const h = harness({ contacts: CONTACTS });
    await addEmployee(h, 'ana', { basis: 'daily', rate: 61_000 });
    const runId = await h.runs.create(SCOPE, ACTOR, { frequency: 'semi_monthly', periodFrom: '2026-12-01' });
    const run = await h.reads.run(SCOPE, runId);
    const slip = run.payslips[0];
    if (!slip) throw new Error('slip');
    await h.runs.updatePayslip(SCOPE, ACTOR, runId, run.version, slip.id, { dayHundredths: 1000 });
    expect(await refusal(h.runs.updatePayslip(SCOPE, ACTOR, runId, run.version, slip.id, { dayHundredths: 500 }))).toBe(
      'conflict',
    );
    const after = await h.reads.run(SCOPE, runId);
    expect(after.payslips[0]?.gross).toBe(610_000);
    expect(after.changes[0]?.text).toBe('Ana Cruz: days 0 → 10.');
  });

  it('⚠ flags somebody changing their own payslip, and logs it', async () => {
    const h = harness({ contacts: CONTACTS, people: fakePeople({ ana: ACTOR }) });
    await addEmployee(h, 'ana', { basis: 'daily', rate: 61_000 });
    const runId = await h.runs.create(SCOPE, ACTOR, { frequency: 'semi_monthly', periodFrom: '2026-12-01' });
    const run = await h.reads.run(SCOPE, runId);
    await h.runs.addLine(SCOPE, ACTOR, runId, run.version, run.payslips[0]?.id ?? '', {
      kind: 'addition',
      label: 'Bonus',
      amount: 100_000,
    });
    const after = await h.reads.run(SCOPE, runId);
    expect(after.payslips[0]?.selfEdited).toBe(true);
    expect(after.changes[0]?.text).toContain('(their own payslip)');
  });

  it('sets a prorated salary by hand, and refuses that on a daily rate', async () => {
    const h = harness({ contacts: CONTACTS });
    await addEmployee(h, 'ana', { startDay: '2026-12-10' });
    await addEmployee(h, 'ben', { basis: 'daily', rate: 61_000 });
    const runId = await h.runs.create(SCOPE, ACTOR, { frequency: 'semi_monthly', periodFrom: '2026-12-01' });
    const run = await h.reads.run(SCOPE, runId);
    const [ana, ben] = run.payslips;
    await h.runs.updatePayslip(SCOPE, ACTOR, runId, run.version, ana?.id ?? '', { baseOverride: 750_000 });
    const after = await h.reads.run(SCOPE, runId);
    expect(after.payslips[0]).toMatchObject({ base: 750_000, computedBase: 600_000, baseOverride: 750_000 });
    expect(
      await refusal(h.runs.updatePayslip(SCOPE, ACTOR, runId, after.version, ben?.id ?? '', { baseOverride: 1 })),
    ).toBe('invalid_amount');
  });

  it('refreshes rates on request, and says when a payslip is behind its employee', async () => {
    const h = harness({ contacts: CONTACTS });
    const ana = await addEmployee(h, 'ana');
    const runId = await h.runs.create(SCOPE, ACTOR, { frequency: 'semi_monthly', periodFrom: '2026-12-01' });
    const employee = (await h.reads.overview(SCOPE, ACTOR, NOW)).employees[0];
    await h.employees.save(
      SCOPE,
      ACTOR,
      ana,
      employee?.version ?? 0,
      {
        position: 'Lead',
        basis: 'salary',
        frequency: 'semi_monthly',
        rate: 1_600_000,
        startDay: '2026-11-01',
        endDay: null,
      },
      NOW,
    );
    const stale = await h.reads.run(SCOPE, runId);
    expect(stale.payslips[0]).toMatchObject({ rateChanged: true, gross: 1_500_000 });
    await h.runs.refreshRates(SCOPE, ACTOR, runId, stale.version);
    const fresh = await h.reads.run(SCOPE, runId);
    expect(fresh.payslips[0]).toMatchObject({ rateChanged: false, gross: 1_600_000, position: 'Lead' });
  });
});

describe('finalizing, reopening, correcting', () => {
  it('⚠ records the member each contact is linked to when finalized, and clears it on reopen', async () => {
    const h = harness({ contacts: CONTACTS, people: fakePeople({ ana: 'user-ana' }) });
    await addEmployee(h, 'ana');
    await addEmployee(h, 'ben');
    const runId = await h.runs.create(SCOPE, ACTOR, { frequency: 'semi_monthly', periodFrom: '2026-12-01' });
    await h.runs.finalize(SCOPE, ACTOR, runId, (await h.reads.run(SCOPE, runId)).version, NOW);
    expect(h.client.state.payrollPayslip.map((row) => [row.name, row.memberUserId])).toEqual([
      ['Ana Cruz', 'user-ana'],
      ['Ben Reyes', null],
    ]);
    const frozen = await h.reads.run(SCOPE, runId);
    expect(frozen.status).toBe('finalized');
    expect(
      await refusal(
        h.runs.updatePayslip(SCOPE, ACTOR, runId, frozen.version, frozen.payslips[0]?.id ?? '', { dayHundredths: 1 }),
      ),
    ).toBe('not_draft');
    await h.runs.reopen(SCOPE, ACTOR, runId, frozen.version);
    expect(h.client.state.payrollPayslip.every((row) => row.memberUserId === null)).toBe(true);
    expect((await h.reads.run(SCOPE, runId)).reopened).toBe(1);
  });

  it('⚠ refuses to finalize when who each person is cannot be asked', async () => {
    const h = harness({ contacts: CONTACTS, people: null });
    await addEmployee(h, 'ana');
    const runId = await h.runs.create(SCOPE, ACTOR, { frequency: 'semi_monthly', periodFrom: '2026-12-01' });
    expect(await refusal(h.runs.finalize(SCOPE, ACTOR, runId, 2, NOW))).toBe('crm_unavailable');
  });

  it('refuses a negative net, naming who', async () => {
    const h = harness({ contacts: CONTACTS });
    await addEmployee(h, 'ana', { basis: 'daily', rate: 61_000 });
    const runId = await h.runs.create(SCOPE, ACTOR, { frequency: 'semi_monthly', periodFrom: '2026-12-01' });
    const run = await h.reads.run(SCOPE, runId);
    await h.runs.addLine(SCOPE, ACTOR, runId, run.version, run.payslips[0]?.id ?? '', {
      kind: 'deduction',
      label: 'Cash advance',
      amount: 50_000,
    });
    await expect(h.runs.finalize(SCOPE, ACTOR, runId, run.version + 1, NOW)).rejects.toThrow(
      'Net pay would be below zero for Ana Cruz (−₱500.00)',
    );
  });

  it('⚠ correct voids the run and copies it into a new draft, in one go', async () => {
    const h = harness({ contacts: CONTACTS });
    const ana = await addEmployee(h, 'ana');
    await h.employees.addRecurringLine(SCOPE, ACTOR, ana, { kind: 'deduction', label: 'SSS', amount: 45_000 });
    const runId = await h.runs.create(SCOPE, ACTOR, { frequency: 'semi_monthly', periodFrom: '2026-12-01' });
    await h.runs.finalize(SCOPE, ACTOR, runId, (await h.reads.run(SCOPE, runId)).version, NOW);
    const frozen = await h.reads.run(SCOPE, runId);
    const copyId = await h.runs.correct(SCOPE, ACTOR, runId, frozen.version, 'Wrong rate', NOW);
    const [old, copy] = [await h.reads.run(SCOPE, runId), await h.reads.run(SCOPE, copyId)];
    expect(old).toMatchObject({ status: 'voided', voidReason: 'Wrong rate', correctedByRunId: copyId });
    expect(copy).toMatchObject({ status: 'draft', correctsRunId: runId, net: 1_455_000 });
    expect(copy.payslips[0]?.lines.map((line) => line.label)).toEqual(['SSS']);
  });

  it('refuses a void without a reason', async () => {
    const h = harness({ contacts: CONTACTS });
    const runId = await h.runs.create(SCOPE, ACTOR, { frequency: 'semi_monthly', periodFrom: '2026-12-01' });
    expect(await refusal(h.runs.void(SCOPE, ACTOR, runId, 1, ' ', NOW))).toBe('invalid_reason');
  });
});

describe('employees', () => {
  it('refuses the same person twice, and an archived contact', async () => {
    const h = harness({ contacts: CONTACTS });
    await addEmployee(h, 'ana');
    expect(await refusal(addEmployee(h, 'ana'))).toBe('already_employee');
    expect(await refusal(addEmployee(h, 'gone'))).toBe('contact_archived');
  });

  it('⚠ stops at the plan’s cap, counting only people still employed', async () => {
    const h = harness({
      contacts: CONTACTS,
      limits: { check: async ({ current }) => ({ allowed: current < 1, limit: 1, current, remaining: 1 - current }) },
    });
    await addEmployee(h, 'ana', { endDay: '2026-12-01' });
    await addEmployee(h, 'ben');
    expect(await refusal(addEmployee(h, 'cy'))).toBe('limit_reached');
  });

  it('⚠ refuses ending somebody before a day they were already paid for', async () => {
    const h = harness({ contacts: CONTACTS });
    const ana = await addEmployee(h, 'ana');
    await h.runs.create(SCOPE, ACTOR, { frequency: 'semi_monthly', periodFrom: '2026-12-01' });
    expect(
      await refusal(
        h.employees.save(
          SCOPE,
          ACTOR,
          ana,
          1,
          {
            position: '',
            basis: 'salary',
            frequency: 'semi_monthly',
            rate: 1_500_000,
            startDay: '2026-11-01',
            endDay: '2026-12-05',
          },
          NOW,
        ),
      ),
    ).toBe('end_before_paid');
  });

  it('moves to the kept contact on a CRM merge, unless the workspace already pays them', async () => {
    const h = harness({ contacts: CONTACTS });
    await addEmployee(h, 'ana');
    await addEmployee(h, 'ben');
    const contacts = (
      h.employees as unknown as { contacts: { relink: (o: string, f: string, t: string) => Promise<number> } }
    ).contacts;
    expect(await contacts.relink('org-1', 'ana', 'ben')).toBe(0);
    expect(await contacts.relink('org-1', 'ana', 'zed')).toBe(1);
  });
});
