import {
  booksChip,
  employmentText,
  rateText,
  reviewNotes,
  runChip,
  suggestedPeriod,
  workText,
} from '../src/react/view/labels.js';
import type { PayrollPayslipView } from '../src/types.js';

const SLIP: PayrollPayslipView = {
  id: 's1',
  employeeId: 'e1',
  crmContactId: 'c1',
  name: 'Ana Cruz',
  position: '',
  basis: 'daily',
  rate: 61_000,
  coveredFrom: '2026-12-01',
  coveredTo: '2026-12-15',
  periodDays: 15,
  coveredDays: 15,
  dayHundredths: 0,
  hourMinutes: 0,
  overtimeMinutes: 0,
  overtimeBp: 12_500,
  baseOverride: null,
  computedBase: 0,
  base: 0,
  overtime: 0,
  gross: 0,
  additions: 0,
  deductions: 0,
  net: 0,
  prorationNote: null,
  rateChanged: false,
  selfEdited: false,
  lines: [],
};

describe('the screens’ rules', () => {
  it('suggests the period after the latest live run, else the one holding today', () => {
    const runs = [
      { frequency: 'semi_monthly' as const, periodFrom: '2026-11-16', periodTo: '2026-11-30', status: 'paid' as const },
      {
        frequency: 'semi_monthly' as const,
        periodFrom: '2026-12-01',
        periodTo: '2026-12-15',
        status: 'voided' as const,
      },
    ];
    expect(suggestedPeriod('semi_monthly', runs, '2026-12-06', 1)).toMatchObject({
      from: '2026-12-01',
      to: '2026-12-15',
    });
    expect(suggestedPeriod('monthly', runs, '2026-12-06', 1)).toMatchObject({ from: '2026-12-01', to: '2026-12-31' });
  });

  it('says a reopened draft is reopened', () => {
    expect(runChip({ status: 'draft', reopened: 1 })).toEqual({ label: 'Reopened', tone: 'warning' });
    expect(runChip({ status: 'paid', reopened: 0 })).toEqual({ label: 'Paid', tone: 'success' });
  });

  it('reads rates, work and employment as people say them', () => {
    expect(rateText({ basis: 'daily', rate: 61_000 })).toBe('₱610.00 a day');
    expect(workText({ basis: 'hourly', dayHundredths: 0, hourMinutes: 2400, overtimeMinutes: 90 })).toBe(
      '40 h + 1.5 h OT',
    );
    expect(employmentText({ startDay: '2026-11-01', endDay: '2026-11-30' }, '2026-12-06')).toBe('Ended 30 Nov 2026');
    expect(employmentText({ startDay: '2026-11-01', endDay: null }, '2026-12-06')).toBeNull();
  });

  it('⚠ blocks finalizing on a negative net, and only warns on the rest', () => {
    const notes = reviewNotes([
      { ...SLIP, net: -100, gross: 100 },
      { ...SLIP, id: 's2', name: 'Ben', selfEdited: true, rateChanged: true },
    ]);
    expect(notes.filter((note) => note.blocking).map((note) => note.key)).toEqual(['net-s1']);
    expect(notes.map((note) => note.key)).toEqual(['net-s1', 'zero-s2', 'rate-s2', 'self-s2']);
  });
});

describe('the books chip (#288)', () => {
  it('says where a paid run stands with the books, and nothing for other runs', () => {
    expect(booksChip({ status: 'paid', booksState: 'posted' })).toEqual({ label: 'In the books', tone: 'success' });
    expect(booksChip({ status: 'paid', booksState: 'not_posted' })).toEqual({
      label: 'Not in the books',
      tone: 'danger',
    });
    expect(booksChip({ status: 'paid', booksState: 'not_connected' })?.label).toBe('Books not connected');
    expect(booksChip({ status: 'finalized', booksState: 'none' })).toBeNull();
  });
});
