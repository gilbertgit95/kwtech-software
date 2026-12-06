import { payrollDaysInclusive, shiftPayrollDay, workspacePayrollDay } from '../src/domain/days.js';
import { checkPayrollEnd, planFrequencySince, preparePayrollEmployee } from '../src/domain/employees.js';
import { parsePesos, pesoText } from '../src/domain/money.js';
import {
  parsePayrollDays,
  parsePayrollHours,
  payrollBasePay,
  payrollCoverage,
  payrollProrationNote,
  payrollTotals,
  roundDiv,
} from '../src/domain/pay.js';
import { payrollPayslipFigures } from '../src/domain/payslips.js';
import {
  isPayrollPeriod,
  nextPayrollPeriod,
  payrollPeriodContaining,
  payrollPeriodText,
} from '../src/domain/periods.js';
import { checkRunEditable, checkRunFinalize, checkRunReopen, checkRunVoid } from '../src/domain/runs.js';

describe('pay periods', () => {
  it('⚠ a week starts on the workspace’s week-start day (Monday by default)', () => {
    // 2026-12-06 is a Sunday.
    expect(payrollPeriodContaining('weekly', '2026-12-06', 1)).toEqual({
      frequency: 'weekly',
      from: '2026-11-30',
      to: '2026-12-06',
    });
    expect(payrollPeriodContaining('weekly', '2026-12-06', 0)).toEqual({
      frequency: 'weekly',
      from: '2026-12-06',
      to: '2026-12-12',
    });
  });

  it('twice a month is the 1st–15th and the 16th to the end, February included', () => {
    expect(payrollPeriodContaining('semi_monthly', '2026-02-15', 1)).toMatchObject({
      from: '2026-02-01',
      to: '2026-02-15',
    });
    expect(payrollPeriodContaining('semi_monthly', '2026-02-16', 1)).toMatchObject({
      from: '2026-02-16',
      to: '2026-02-28',
    });
    expect(payrollPeriodContaining('semi_monthly', '2028-02-20', 1)).toMatchObject({ to: '2028-02-29' });
  });

  it('a month is the calendar month, and the next period follows on', () => {
    const december = payrollPeriodContaining('monthly', '2026-12-31', 1);
    expect(december).toMatchObject({ from: '2026-12-01', to: '2026-12-31' });
    expect(nextPayrollPeriod(december, 1)).toMatchObject({ from: '2027-01-01', to: '2027-01-31' });
  });

  it('refuses a range that is not exactly one period', () => {
    expect(isPayrollPeriod({ frequency: 'semi_monthly', from: '2026-12-01', to: '2026-12-15' }, 1)).toBe(true);
    expect(isPayrollPeriod({ frequency: 'semi_monthly', from: '2026-12-02', to: '2026-12-16' }, 1)).toBe(false);
  });

  it('reads as people write it', () => {
    expect(payrollPeriodText({ from: '2026-12-01', to: '2026-12-15' })).toBe('1–15 Dec 2026');
    expect(payrollPeriodText({ from: '2026-12-28', to: '2027-01-03' })).toBe('28 Dec 2026 – 3 Jan 2027');
  });

  it('⚠ “today” is the workspace’s day: 15:00Z is the next day in Manila, not in London', () => {
    const instant = new Date('2026-12-15T17:00:00.000Z');
    expect(workspacePayrollDay(instant, 'Asia/Manila')).toBe('2026-12-16');
    expect(workspacePayrollDay(instant, 'Europe/London')).toBe('2026-12-15');
  });

  it('counts days across a month end', () => {
    expect(payrollDaysInclusive('2026-12-16', '2026-12-31')).toBe(16);
    expect(shiftPayrollDay('2026-12-31', 1)).toBe('2027-01-01');
  });
});

describe('what somebody is paid', () => {
  it('rounds half up to the centavo', () => {
    expect(roundDiv(5, 2)).toBe(3);
    expect(roundDiv(4, 2)).toBe(2);
    expect(roundDiv(1, 3)).toBe(0);
  });

  it('⚠ prorates a salary by calendar days when they start inside the period', () => {
    const covered = payrollCoverage(
      { from: '2026-12-01', to: '2026-12-15' },
      {
        startDay: '2026-12-10',
        endDay: null,
        frequencySince: null,
      },
    );
    expect(covered).toEqual({ from: '2026-12-10', to: '2026-12-15' });
    if (!covered) throw new Error('covered');
    const pay = payrollBasePay({
      basis: 'salary',
      rate: 1_500_000,
      periodDays: 15,
      coveredDays: 6,
      dayHundredths: 0,
      hourMinutes: 0,
      overtimeMinutes: 0,
      overtimeBp: 12_500,
    });
    expect(pay).toEqual({ base: 600_000, overtime: 0 });
    expect(payrollProrationNote('salary', { from: '2026-12-01', to: '2026-12-15' }, covered)).toBe(
      'From 10 Dec: 6 of 15 days',
    );
  });

  it('pays a daily rate for half days, and hours with overtime at the multiplier', () => {
    const common = { periodDays: 15, coveredDays: 15, hourMinutes: 0, overtimeMinutes: 0, overtimeBp: 12_500 };
    expect(payrollBasePay({ ...common, basis: 'daily', rate: 61_000, dayHundredths: 550 }).base).toBe(335_500);
    const hourly = payrollBasePay({
      ...common,
      basis: 'hourly',
      rate: 8_000,
      dayHundredths: 0,
      hourMinutes: 40 * 60,
      overtimeMinutes: 90,
    });
    expect(hourly).toEqual({ base: 320_000, overtime: 15_000 });
  });

  it('nets additions and deductions, and lets net go below zero for finalize to refuse', () => {
    expect(
      payrollTotals({ base: 100_000, overtime: 0 }, [
        { kind: 'addition', amount: 5_000 },
        { kind: 'deduction', amount: 120_000 },
      ]),
    ).toEqual({ gross: 100_000, additions: 5_000, deductions: 120_000, net: -15_000 });
  });

  it('keeps a base pay set by hand, and still shows what the rules work out', () => {
    const figures = payrollPayslipFigures(
      {
        basis: 'salary',
        rate: 1_500_000,
        periodDays: 15,
        coveredDays: 6,
        dayHundredths: 0,
        hourMinutes: 0,
        overtimeMinutes: 0,
        overtimeBp: 12_500,
        baseOverride: 700_000,
      },
      [],
    );
    expect(figures).toMatchObject({ computedBase: 600_000, base: 700_000, net: 700_000 });
  });

  it('reads days, hours and pesos as typed', () => {
    expect(parsePayrollDays('5.5', 15)).toBe(550);
    expect(parsePayrollDays('16', 15)).toBeNull();
    expect(parsePayrollHours('8:30', 15)).toBe(510);
    expect(parsePayrollHours('8.5', 15)).toBe(510);
    expect(parsePesos('₱1,250.5')).toBe(125_050);
    expect(parsePesos('12.345')).toBeNull();
    expect(pesoText(-20_000)).toBe('−₱200.00');
  });
});

describe('employees', () => {
  it('refuses a last day before the first', () => {
    expect(
      preparePayrollEmployee({
        position: '',
        basis: 'daily',
        frequency: 'weekly',
        rate: 50_000,
        startDay: '2026-12-10',
        endDay: '2026-12-01',
      }),
    ).toEqual({ refused: 'invalid_dates' });
  });

  it('⚠ starts a new frequency at the next boundary once they were paid', () => {
    expect(
      planFrequencySince({
        from: 'monthly',
        to: 'semi_monthly',
        today: '2026-12-10',
        weekStartsOn: 1,
        lastPaidDay: '2026-11-30',
        current: null,
      }),
    ).toBe('2027-01-01');
    // Never paid: immediate.
    expect(
      planFrequencySince({
        from: 'monthly',
        to: 'weekly',
        today: '2026-12-10',
        weekStartsOn: 1,
        lastPaidDay: null,
        current: null,
      }),
    ).toBeNull();
    // Paid in advance past the old period: after the last paid day.
    expect(
      planFrequencySince({
        from: 'weekly',
        to: 'monthly',
        today: '2026-12-02',
        weekStartsOn: 1,
        lastPaidDay: '2026-12-13',
        current: null,
      }),
    ).toBe('2026-12-14');
  });

  it('never ends somebody before a day they were paid for', () => {
    expect(checkPayrollEnd('2026-12-10', '2026-12-15')).toBe('end_before_paid');
    expect(checkPayrollEnd('2026-12-15', '2026-12-15')).toBeNull();
  });
});

describe('what a run may do next', () => {
  it('changes only a draft, and finalizes only with people and no negative net', () => {
    expect(checkRunEditable('finalized')).toBe('not_draft');
    expect(checkRunEditable('voided')).toBe('already_voided');
    expect(checkRunFinalize('draft', [])).toBe('empty_run');
    expect(checkRunFinalize('draft', [{ net: -1 }])).toBe('negative_net');
    expect(checkRunFinalize('draft', [{ net: 0 }])).toBeNull();
  });

  it('⚠ reopens a finalized run only before it is paid', () => {
    expect(checkRunReopen('finalized')).toBeNull();
    expect(checkRunReopen('paid')).toBe('not_reopenable');
    expect(checkRunVoid('paid')).toBeNull();
    expect(checkRunVoid('voided')).toBe('already_voided');
  });
});
