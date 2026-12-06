import type { PayrollMyPayslipView } from '../../types.js';
import type { StatusTone } from './labels.js';

/** "My payslips" (#289): a year heading per group, newest first, as the list is. */
export interface MyPayslipYear {
  year: string;
  items: readonly PayrollMyPayslipView[];
  /** The year's net pay that was PAID — a finalized run not paid yet is not counted. */
  paidNet: number;
}

/** Groups my payslips by the year of their pay day, keeping the order they came in (newest first). */
export function myPayslipYears(items: readonly PayrollMyPayslipView[]): readonly MyPayslipYear[] {
  const years: { year: string; items: PayrollMyPayslipView[]; paidNet: number }[] = [];
  for (const item of items) {
    const year = item.payDay.slice(0, 4);
    let group = years.find((entry) => entry.year === year);
    if (!group) {
      group = { year, items: [], paidNet: 0 };
      years.push(group);
    }
    group.items.push(item);
    if (item.status === 'paid') group.paidNet += item.payslip.net;
  }
  return years;
}

/** The chip on one of my payslips: paid, or finalized and waiting to be paid. */
export function myPayslipChip(item: Pick<PayrollMyPayslipView, 'status'>): { label: string; tone: StatusTone } {
  return item.status === 'paid' ? { label: 'Paid', tone: 'success' } : { label: 'Not paid yet', tone: 'info' };
}

/** The viewer's own zone: a personal page outside a workspace shows times as the reader lives them. */
export function viewerTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Manila';
}
