import { payrollPayslipReadyTitle } from '../src/domain/mine.js';
import { myPayslipChip, myPayslipYears } from '../src/react/view/mine.js';
import type { PayrollPayslipsPaidNotice } from '../src/server/ports.js';
import type { PayrollMyPayslipView } from '../src/types.js';
import { ACTOR, addEmployee, fakePeople, harness, NOW, SCOPE } from './harness.js';

const CONTACTS = { ana: { name: 'Ana Cruz' }, ben: { name: 'Ben Reyes' } };
const BRANCH_2 = { organizationId: SCOPE.organizationId, workspaceId: 'ws-2' };
const WORKSPACES = {
  async namesOf(_org: string, ids: readonly string[]) {
    const names: Record<string, string> = { 'ws-1': 'Main branch', 'ws-2': 'Mall branch' };
    return new Map(ids.filter((id) => names[id]).map((id) => [id, names[id] as string]));
  },
};

/** Ana (user-ana) and Ben (user-ben) on the main branch; Ana also on the mall branch. */
async function setUp(links: Record<string, string> = { ana: 'user-ana', ben: 'user-ben' }) {
  const notices: PayrollPayslipsPaidNotice[] = [];
  const h = harness({
    contacts: CONTACTS,
    people: fakePeople(links),
    workspaces: WORKSPACES,
    notifier: {
      async payslipsPaid(notice) {
        notices.push(notice);
      },
    },
  });
  await addEmployee(h, 'ana');
  await addEmployee(h, 'ben');
  await addEmployee(h, 'ana', {}, BRANCH_2);
  const version = async (scope: typeof SCOPE, runId: string) => (await h.reads.run(scope, runId)).version;
  const finalized = async (scope: typeof SCOPE) => {
    const runId = await h.runs.create(scope, ACTOR, { frequency: 'semi_monthly', periodFrom: '2026-11-16' });
    await h.runs.finalize(scope, ACTOR, runId, await version(scope, runId), NOW);
    return runId;
  };
  return { h, notices, links, version, finalized };
}

describe('my payslips (#289)', () => {
  it('⚠ shows a member their OWN payslips, from every branch, and nobody else’s', async () => {
    const { h, finalized } = await setUp();
    await finalized(SCOPE);
    await finalized(BRANCH_2);
    const ana = await h.mine.list(SCOPE.organizationId, 'user-ana');
    expect(ana.items.map((item) => [item.workspaceName, item.payslip.name, item.status])).toEqual(
      expect.arrayContaining([
        ['Main branch', 'Ana Cruz', 'finalized'],
        ['Mall branch', 'Ana Cruz', 'finalized'],
      ]),
    );
    expect(ana.items).toHaveLength(2);
    expect((await h.mine.list(SCOPE.organizationId, 'user-ben')).items.map((item) => item.payslip.name)).toEqual([
      'Ben Reyes',
    ]);
    expect((await h.mine.list(SCOPE.organizationId, ACTOR)).items).toEqual([]);
    // Another organization's caller asking for this one sees nothing of it.
    expect((await h.mine.list('org-2', 'user-ana')).items).toEqual([]);
  });

  it('never shows a draft, a reopened run or a voided one', async () => {
    const { h, version, finalized } = await setUp();
    const draft = await h.runs.create(BRANCH_2, ACTOR, { frequency: 'semi_monthly', periodFrom: '2026-11-16' });
    expect((await h.mine.list(SCOPE.organizationId, 'user-ana')).items).toEqual([]);
    await h.runs.finalize(BRANCH_2, ACTOR, draft, await version(BRANCH_2, draft), NOW);
    await h.runs.reopen(BRANCH_2, ACTOR, draft, await version(BRANCH_2, draft));
    expect((await h.mine.list(SCOPE.organizationId, 'user-ana')).items).toEqual([]);
    const main = await finalized(SCOPE);
    await h.runs.void(SCOPE, ACTOR, main, await version(SCOPE, main), 'Duplicate', NOW);
    expect((await h.mine.list(SCOPE.organizationId, 'user-ana')).items).toEqual([]);
  });

  it('⚠ follows the member RECORDED at finalize: re-linking the contact shows the new account nothing old', async () => {
    const { h, links, finalized } = await setUp();
    await finalized(SCOPE);
    links.ana = 'user-new';
    expect((await h.mine.list(SCOPE.organizationId, 'user-new')).items).toEqual([]);
    expect((await h.mine.list(SCOPE.organizationId, 'user-ana')).items).toHaveLength(1);
  });

  it('says "A workspace" when the app cannot name it', async () => {
    const h2 = harness({ contacts: CONTACTS, people: fakePeople({ ana: 'user-ana' }) });
    await addEmployee(h2, 'ana');
    const runId = await h2.runs.create(SCOPE, ACTOR, { frequency: 'semi_monthly', periodFrom: '2026-11-16' });
    await h2.runs.finalize(SCOPE, ACTOR, runId, (await h2.reads.run(SCOPE, runId)).version, NOW);
    expect((await h2.mine.list(SCOPE.organizationId, 'user-ana')).items[0]?.workspaceName).toBeNull();
  });
});

describe('the payslip-ready notice (#289)', () => {
  it('⚠ tells each recorded member once a run is PAID — not at finalize — and carries no amount', async () => {
    const { h, notices, version, finalized } = await setUp({ ana: 'user-ana' });
    const runId = await finalized(SCOPE);
    expect(notices).toEqual([]);
    await h.runs.pay(SCOPE, ACTOR, runId, await version(SCOPE, runId), { place: 'cash', payDay: '2026-11-30' }, NOW);
    expect(notices).toEqual([
      { ...SCOPE, runId, recipientIds: ['user-ana'], periodFrom: '2026-11-16', periodTo: '2026-11-30' },
    ]);
    expect(JSON.stringify(notices)).not.toMatch(/net|amount|1500000|15,000/i);
  });

  it('never fails the payment when the notifier does', async () => {
    const h = harness({
      contacts: CONTACTS,
      people: fakePeople({ ana: 'user-ana' }),
      notifier: {
        async payslipsPaid() {
          throw new Error('inbox down');
        },
      },
    });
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
    expect((await h.reads.run(SCOPE, runId)).status).toBe('paid');
  });

  it('is titled with the period only', () => {
    expect(payrollPayslipReadyTitle({ from: '2026-12-01', to: '2026-12-15' })).toBe(
      'Your payslip for 1–15 Dec 2026 is ready',
    );
  });
});

describe('the My payslips page rules', () => {
  const item = (payDay: string, net: number, status: 'paid' | 'finalized') =>
    ({ payDay, status, payslip: { id: payDay, net } }) as unknown as PayrollMyPayslipView;
  it('groups by the pay day’s year, newest first as given, adding up only what was PAID', () => {
    const years = myPayslipYears([
      item('2026-12-15', 100, 'finalized'),
      item('2026-11-30', 200, 'paid'),
      item('2025-12-31', 50, 'paid'),
    ]);
    expect(years.map((year) => [year.year, year.items.length, year.paidNet])).toEqual([
      ['2026', 2, 200],
      ['2025', 1, 50],
    ]);
  });
  it('chips a finalized payslip "Not paid yet"', () => {
    expect(myPayslipChip({ status: 'finalized' })).toEqual({ label: 'Not paid yet', tone: 'info' });
    expect(myPayslipChip({ status: 'paid' })).toEqual({ label: 'Paid', tone: 'success' });
  });
});
