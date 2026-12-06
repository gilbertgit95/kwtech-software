import { payrollDayFromDate } from '../domain/days.js';
import { isRunCounted } from '../domain/runs.js';
import type { InScope, PayrollPayslipRow, PayrollRunRow, PayrollTransaction } from './payroll.repository.js';

/**
 * Reads the read service and the write services both need, over a client OR
 * a transaction — so a write checks inside its own transaction what it then
 * relies on.
 */

/** The most payslips one question reads. A workspace's whole history of a few people fits many times over. */
export const PAYROLL_PAYSLIP_READ_MAX = 5000;

/**
 * Every payslip of these employees on a run that is NOT voided — what "are
 * they already paid for these days" and "the last day they were paid for"
 * are answered from. `fromDay` narrows to payslips whose days reach it.
 */
export async function countedPayslips(
  client: PayrollTransaction,
  scope: InScope,
  employeeIds: readonly string[],
  fromDay?: Date,
): Promise<{ payslip: PayrollPayslipRow; run: PayrollRunRow }[]> {
  if (employeeIds.length === 0) return [];
  const payslips = await client.payrollPayslip.findMany({
    where: { ...scope, employeeId: { in: [...employeeIds] }, ...(fromDay ? { coveredTo: { gte: fromDay } } : {}) },
    orderBy: [{ coveredTo: 'desc' }, { id: 'asc' }],
    take: PAYROLL_PAYSLIP_READ_MAX,
  });
  const runIds = [...new Set(payslips.map((slip) => slip.runId))];
  const runs =
    runIds.length === 0
      ? []
      : await client.payrollRun.findMany({
          where: { ...scope, id: { in: runIds } },
          orderBy: [{ id: 'asc' }],
          take: runIds.length,
        });
  const runById = new Map(runs.map((run) => [run.id, run]));
  const counted: { payslip: PayrollPayslipRow; run: PayrollRunRow }[] = [];
  for (const payslip of payslips) {
    const run = runById.get(payslip.runId);
    if (run && isRunCounted(run.status)) counted.push({ payslip, run });
  }
  return counted;
}

/** The last day each employee was paid for, on a run that is not voided. Absent: never. */
export async function lastPaidDays(
  client: PayrollTransaction,
  scope: InScope,
  employeeIds: readonly string[],
): Promise<Map<string, string>> {
  const answer = new Map<string, string>();
  for (const { payslip } of await countedPayslips(client, scope, employeeIds)) {
    const covered = payrollDayFromDate(payslip.coveredTo);
    const known = answer.get(payslip.employeeId);
    if (!known || covered > known) answer.set(payslip.employeeId, covered);
  }
  return answer;
}
