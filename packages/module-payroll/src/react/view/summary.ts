import { payrollDayText } from '../../domain/days.js';
import { PAYROLL_FREQUENCY_LABELS, payrollPeriodText } from '../../domain/periods.js';
import type { PayrollSummaryView } from '../../types.js';

/**
 * The Summary tab's rules (#287): the ranges it offers and the CSV it exports.
 * Pure, so the numbers in the file are exactly the ones on screen.
 */

export type SummaryPreset = 'this_month' | 'last_month' | 'this_year' | 'last_year';

export const SUMMARY_PRESETS: readonly { key: SummaryPreset; label: string }[] = [
  { key: 'this_month', label: 'This month' },
  { key: 'last_month', label: 'Last month' },
  { key: 'this_year', label: 'This year' },
  { key: 'last_year', label: 'Last year' },
];

const pad = (value: number) => String(value).padStart(2, '0');

function lastDayOf(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** The range a preset means, from the WORKSPACE's today (`YYYY-MM-DD`). */
export function summaryRange(preset: SummaryPreset, today: string): { from: string; to: string } {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  switch (preset) {
    case 'this_month':
      return { from: `${year}-${pad(month)}-01`, to: `${year}-${pad(month)}-${pad(lastDayOf(year, month))}` };
    case 'last_month': {
      const y = month === 1 ? year - 1 : year;
      const m = month === 1 ? 12 : month - 1;
      return { from: `${y}-${pad(m)}-01`, to: `${y}-${pad(m)}-${pad(lastDayOf(y, m))}` };
    }
    case 'this_year':
      return { from: `${year}-01-01`, to: `${year}-12-31` };
    case 'last_year':
      return { from: `${year - 1}-01-01`, to: `${year - 1}-12-31` };
  }
}

/** One CSV cell: quoted when it must be, and never read as a formula by a spreadsheet. */
export function csvCell(value: string | number): string {
  const text = String(value);
  const safe = /^[=+\-@\t\r]/u.test(text) && typeof value === 'string' ? `'${text}` : text;
  return /[",\n\r]/u.test(safe) ? `"${safe.replace(/"/gu, '""')}"` : safe;
}

/** Whole centavos → "1234.50". Exact: an integer over 100 always has a two-place decimal form. */
const money = (centavos: number) => (centavos / 100).toFixed(2);

/**
 * The summary as CSV: the totals, then one row per person, then one per run.
 * Amounts in pesos with two decimals and no thousands separator, so a
 * spreadsheet reads them as numbers.
 */
export function summaryCsv(summary: PayrollSummaryView): string {
  const lines: (string | number)[][] = [
    ['Payroll summary', `${summary.from} to ${summary.to}`],
    ...(summary.truncated ? [['Incomplete: more runs than one summary reads. Choose a shorter range.']] : []),
    [],
    ['Totals', 'Runs', 'People', 'Gross', 'Additions', 'Deductions', 'Net', 'Not paid yet'],
    [
      '',
      summary.runs,
      summary.people,
      money(summary.gross),
      money(summary.additions),
      money(summary.deductions),
      money(summary.net),
      money(summary.unpaidNet),
    ],
    [],
    ['Employee', 'Runs', 'Gross', 'Additions', 'Deductions', 'Net'],
    ...summary.byEmployee.map((person) => [
      person.name,
      person.runs,
      money(person.gross),
      money(person.additions),
      money(person.deductions),
      money(person.net),
    ]),
    [],
    ['Run', 'Frequency', 'Counted on', 'Paid', 'People', 'Gross', 'Additions', 'Deductions', 'Net'],
    ...summary.byRun.map((run) => [
      payrollPeriodText({ from: run.periodFrom, to: run.periodTo }),
      PAYROLL_FREQUENCY_LABELS[run.frequency],
      run.countedDay,
      run.paid ? 'Yes' : 'Not yet',
      run.people,
      money(run.gross),
      money(run.additions),
      money(run.deductions),
      money(run.net),
    ]),
  ];
  return `${lines.map((cells) => cells.map(csvCell).join(',')).join('\r\n')}\r\n`;
}

export function summaryFileName(summary: Pick<PayrollSummaryView, 'from' | 'to'>): string {
  return `payroll-${summary.from}-to-${summary.to}.csv`;
}

/** "1 Dec 2026 – 31 Dec 2026", for the heading. */
export function summaryRangeText(from: string, to: string): string {
  return `${payrollDayText(from, true)} – ${payrollDayText(to, true)}`;
}
