import type { PayrollBasis, PayrollLineKind } from '../types.js';
import { type PayrollTotals, payrollBasePay, payrollTotals } from './pay.js';

/**
 * ONE PAYSLIP'S FIGURES, from what it stores. The server stores the result
 * on every change (so a finalized payslip is read, never recomputed), and the
 * screen runs the SAME function while somebody types, so the totals a
 * preparer watches are the ones that get saved.
 */
export interface PayrollPayslipInput {
  basis: PayrollBasis;
  rate: number;
  periodDays: number;
  coveredDays: number;
  dayHundredths: number;
  hourMinutes: number;
  overtimeMinutes: number;
  overtimeBp: number;
  /**
   * The base pay as the preparer set it by hand — a prorated salary they
   * changed (#283, agreed answer 1). Null: worked out. Logged when set.
   */
  baseOverride: number | null;
}

export interface PayrollPayslipFigures extends PayrollTotals {
  /** What the rules work out, shown beside a changed amount. */
  computedBase: number;
  base: number;
  overtime: number;
}

export function payrollPayslipFigures(
  slip: PayrollPayslipInput,
  lines: ReadonlyArray<{ kind: PayrollLineKind; amount: number }>,
): PayrollPayslipFigures {
  const worked = payrollBasePay(slip);
  const base = slip.baseOverride ?? worked.base;
  return {
    computedBase: worked.base,
    base,
    overtime: worked.overtime,
    ...payrollTotals({ base, overtime: worked.overtime }, lines),
  };
}

/** The run's totals: what the review step and the run list show. */
export function payrollRunTotals(payslips: ReadonlyArray<PayrollTotals>): PayrollTotals {
  const totals: PayrollTotals = { gross: 0, additions: 0, deductions: 0, net: 0 };
  for (const slip of payslips) {
    totals.gross += slip.gross;
    totals.additions += slip.additions;
    totals.deductions += slip.deductions;
    totals.net += slip.net;
  }
  return totals;
}
