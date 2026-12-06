import { checkSummaryRange, payrollCountedDay, payrollSummaryOf } from '../src/domain/summary.js';
import { escapeHtml, payslipsHtml } from '../src/react/view/payslip.js';
import { csvCell, summaryCsv, summaryRange } from '../src/react/view/summary.js';
import type { PayrollPayslipView } from '../src/types.js';
import { ACTOR, addEmployee, harness, NOW, SCOPE } from './harness.js';

const slip = (employeeId: string, name: string, net: number) => ({
  employeeId,
  name,
  gross: net,
  additions: 0,
  deductions: 0,
  net,
});

describe('which day a run counts on', () => {
  it('⚠ counts a paid run on its pay day, a finalized one on its period end, and drafts or voids nowhere', () => {
    const run = { payDay: '2026-12-16', periodTo: '2026-12-15' };
    expect(payrollCountedDay({ ...run, status: 'paid' })).toEqual({ day: '2026-12-16', paid: true });
    expect(payrollCountedDay({ ...run, status: 'finalized' })).toEqual({ day: '2026-12-15', paid: false });
    expect(payrollCountedDay({ ...run, status: 'draft' })).toBeNull();
    expect(payrollCountedDay({ ...run, status: 'voided' })).toBeNull();
  });

  it('refuses a backwards range, a bad day or more than two years', () => {
    expect(checkSummaryRange('2026-12-01', '2026-12-31')).toBeNull();
    expect(checkSummaryRange('2026-12-31', '2026-12-01')).toBe('invalid_dates');
    expect(checkSummaryRange('2026-02-30', '2026-12-01')).toBe('invalid_dates');
    expect(checkSummaryRange('2023-01-01', '2026-12-31')).toBe('invalid_dates');
  });
});

describe('the summary', () => {
  const runs = [
    {
      id: 'r1',
      frequency: 'semi_monthly' as const,
      periodFrom: '2026-12-01',
      periodTo: '2026-12-15',
      payDay: '2026-12-15',
      status: 'paid' as const,
      payslips: [slip('e1', 'Ana', 1000), slip('e2', 'Ben', 500)],
    },
    {
      id: 'r2',
      frequency: 'semi_monthly' as const,
      periodFrom: '2026-12-16',
      periodTo: '2026-12-31',
      payDay: '2027-01-02',
      status: 'finalized' as const,
      payslips: [slip('e1', 'Ana Cruz', 1200)],
    },
    {
      id: 'r3',
      frequency: 'monthly' as const,
      periodFrom: '2026-11-01',
      periodTo: '2026-11-30',
      payDay: '2026-11-30',
      status: 'voided' as const,
      payslips: [slip('e3', 'Cy', 9999)],
    },
  ];

  it('⚠ equals the counted runs’ totals, by person and by run, marking what is not paid yet', () => {
    const summary = payrollSummaryOf(runs, { from: '2026-12-01', to: '2026-12-31', truncated: false });
    expect(summary).toMatchObject({ runs: 2, people: 2, net: 2700, unpaidNet: 1200, truncated: false });
    expect(summary.byEmployee).toEqual([
      expect.objectContaining({ employeeId: 'e1', name: 'Ana Cruz', runs: 2, net: 2200 }),
      expect.objectContaining({ employeeId: 'e2', name: 'Ben', runs: 1, net: 500 }),
    ]);
    expect(summary.byRun.map((run) => [run.runId, run.countedDay, run.paid])).toEqual([
      ['r1', '2026-12-15', true],
      ['r2', '2026-12-31', false],
    ]);
    const sum = summary.byEmployee.reduce((total, person) => total + person.net, 0);
    expect(sum).toBe(summary.net);
  });

  it('leaves out runs counted outside the range', () => {
    expect(payrollSummaryOf(runs, { from: '2026-12-16', to: '2026-12-31', truncated: true })).toMatchObject({
      runs: 1,
      net: 1200,
      truncated: true,
    });
  });

  it('writes the same numbers to CSV, in pesos, safe from spreadsheet formulas', () => {
    const csv = summaryCsv(payrollSummaryOf(runs, { from: '2026-12-01', to: '2026-12-31', truncated: false }));
    expect(csv).toContain('Ana Cruz,2,22.00,0.00,0.00,22.00');
    expect(csv).toContain(',2,2,27.00,0.00,0.00,27.00,12.00');
    expect(csvCell('=SUM(A1)')).toBe("'=SUM(A1)");
    expect(csvCell('Cruz, Ana')).toBe('"Cruz, Ana"');
    expect(csvCell(-5)).toBe('-5');
  });

  it('offers ranges from the workspace’s today', () => {
    expect(summaryRange('this_month', '2026-02-10')).toEqual({ from: '2026-02-01', to: '2026-02-28' });
    expect(summaryRange('last_month', '2026-01-10')).toEqual({ from: '2025-12-01', to: '2025-12-31' });
    expect(summaryRange('last_year', '2026-01-10')).toEqual({ from: '2025-01-01', to: '2025-12-31' });
  });

  it('reads it from the database, counting a finalized run and never a draft', async () => {
    const h = harness({ contacts: { ana: { name: 'Ana Cruz' }, ben: { name: 'Ben Reyes' } } });
    await addEmployee(h, 'ana');
    await addEmployee(h, 'ben', { frequency: 'monthly' });
    const half = await h.runs.create(SCOPE, ACTOR, { frequency: 'semi_monthly', periodFrom: '2026-11-16' });
    await h.runs.create(SCOPE, ACTOR, { frequency: 'monthly', periodFrom: '2026-11-01' });
    await h.runs.finalize(SCOPE, ACTOR, half, (await h.reads.run(SCOPE, half)).version, NOW);
    const summary = await h.reads.summary(SCOPE, '2026-11-01', '2026-11-30');
    expect(summary).toMatchObject({ runs: 1, people: 1, net: 1_500_000, unpaidNet: 1_500_000 });
    expect(summary.byEmployee.map((person) => person.name)).toEqual(['Ana Cruz']);
  });
});

describe('printed payslips', () => {
  const run = {
    status: 'finalized' as const,
    periodFrom: '2026-12-01',
    periodTo: '2026-12-15',
    payDay: '2026-12-15',
    finalizedAt: '2026-12-15T09:30:00.000Z',
    reopened: 0,
  };
  const payslip = {
    id: 's1',
    name: 'Ana <Cruz>',
    position: 'Cashier',
    basis: 'salary',
    rate: 1_500_000,
    base: 1_500_000,
    overtime: 0,
    gross: 1_500_000,
    additions: 50_000,
    deductions: 30_000,
    net: 1_520_000,
    prorationNote: null,
    lines: [
      { id: 'l1', kind: 'addition', label: 'Rice allowance', amount: 50_000, recurring: true },
      { id: 'l2', kind: 'deduction', label: 'SSS', amount: 30_000, recurring: true },
    ],
  } as unknown as PayrollPayslipView;
  const options = { businessName: 'Kape & Co', timeZone: 'Asia/Manila', printedAt: new Date('2026-12-15T10:00:00Z') };

  it('prints one page each, escaped, with net pay and the finalized time in the workspace’s zone', () => {
    const html = payslipsHtml(run, [payslip, { ...payslip, id: 's2' }], options);
    expect(html.match(/class="slip"/gu)).toHaveLength(2);
    expect(html).toContain('Ana &lt;Cruz&gt;');
    expect(html).toContain('Kape &amp; Co');
    expect(html).toContain('₱15,200.00');
    expect(html).toContain('SSS');
    expect(html).toMatch(/Finalized Dec 15, 2026, 5:30\s?PM/u);
    expect(html).not.toContain('DRAFT');
  });

  it('⚠ marks a draft DRAFT, and never says it was finalized', () => {
    const html = payslipsHtml({ ...run, status: 'draft', finalizedAt: null }, [payslip], options);
    expect(html).toContain('DRAFT');
    expect(html).toContain('Not final');
  });

  it('escapes every character HTML reads', () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
  });
});
