import { Inject, Injectable, Optional } from '@nestjs/common';
import { isShownToMember, PAYROLL_MY_PAYSLIPS_MAX } from '../domain/mine.js';
import type { PayrollMyPayslipsView, PayrollMyPayslipView } from '../types.js';
import type { PayrollLineRow, PayrollWriteClient } from './payroll.repository.js';
import { PAYROLL_PRISMA_WRITE, PAYROLL_WORKSPACE_DIRECTORY } from './payroll.tokens.js';
import { renderPayrollPayslip } from './payroll.views.js';
import type { PayrollWorkspaceDirectory } from './ports.js';

/** Lines a person's payslips may hold between them: 250 payslips of a few lines each, with room. */
const MY_LINES_MAX = 10_000;

/**
 * "My payslips" (#289): a member's own payslips, from every workspace of the
 * organization.
 *
 * ⚠ THE CALLER IS THE ONLY FILTER THAT MATTERS. The guard proves the caller
 * holds `payroll:view_own` in this organization (a member — somebody who
 * left holds nothing); this service then returns ONLY payslips whose
 * recorded member is the caller. There is no argument naming somebody else,
 * so there is nothing to tamper with.
 */
@Injectable()
export class PayrollMineService {
  constructor(
    @Inject(PAYROLL_PRISMA_WRITE) private readonly prisma: PayrollWriteClient,
    /** Unbound: "A workspace" — see `PAYROLL_WORKSPACE_DIRECTORY`. */
    @Optional() @Inject(PAYROLL_WORKSPACE_DIRECTORY) private readonly workspaces?: PayrollWorkspaceDirectory,
  ) {}

  async list(organizationId: string, actorId: string): Promise<PayrollMyPayslipsView> {
    // One more than shown, to know whether any were left off.
    const slips = await this.prisma.payrollPayslip.findMany({
      where: { organizationId, memberUserId: actorId },
      orderBy: [{ coveredTo: 'desc' }, { id: 'asc' }],
      take: PAYROLL_MY_PAYSLIPS_MAX * 2,
    });
    if (slips.length === 0) return { items: [], truncated: false };
    const runs = await this.prisma.payrollRun.findMany({
      where: { organizationId, id: { in: [...new Set(slips.map((slip) => slip.runId))] } },
      orderBy: [{ id: 'asc' }],
      take: slips.length,
    });
    const runsById = new Map(runs.map((run) => [run.id, run]));
    // ⚠ A voided run keeps its recorded members (its history stays honest); it is never shown.
    const shown = slips.filter((slip) => {
      const status = runsById.get(slip.runId)?.status;
      return status !== undefined && isShownToMember(status);
    });
    const kept = shown.slice(0, PAYROLL_MY_PAYSLIPS_MAX);
    const [lines, names] = await Promise.all([
      kept.length === 0
        ? Promise.resolve([] as PayrollLineRow[])
        : this.prisma.payrollLine.findMany({
            where: { organizationId, payslipId: { in: kept.map((slip) => slip.id) } },
            orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
            take: MY_LINES_MAX,
          }),
      this.workspaceNames(
        organizationId,
        kept.map((slip) => slip.workspaceId),
      ),
    ]);
    const linesBySlip = new Map<string, PayrollLineRow[]>();
    for (const line of lines) linesBySlip.set(line.payslipId, [...(linesBySlip.get(line.payslipId) ?? []), line]);

    const items: PayrollMyPayslipView[] = [];
    for (const slip of kept) {
      const run = runsById.get(slip.runId);
      if (!run || !isShownToMember(run.status)) continue;
      items.push({
        payslip: renderPayrollPayslip(slip, {
          lines: linesBySlip.get(slip.id) ?? [],
          periodFrom: run.periodFrom,
          periodTo: run.periodTo,
          // A frozen payslip is what it was: "rates changed since" is a preparer's question.
          rateChanged: false,
        }),
        runId: run.id,
        workspaceId: slip.workspaceId,
        workspaceName: names.get(slip.workspaceId) ?? null,
        frequency: run.frequency,
        status: run.status,
        periodFrom: day(run.periodFrom),
        periodTo: day(run.periodTo),
        payDay: day(run.payDay),
        finalizedAt: run.finalizedAt?.toISOString() ?? null,
        reopened: run.reopened,
        paidAt: run.paidAt?.toISOString() ?? null,
      });
    }
    return { items, truncated: shown.length > PAYROLL_MY_PAYSLIPS_MAX || slips.length === PAYROLL_MY_PAYSLIPS_MAX * 2 };
  }

  /** Names for the workspaces; a failing directory is "A workspace", never a failed page. */
  private async workspaceNames(organizationId: string, ids: readonly string[]): Promise<ReadonlyMap<string, string>> {
    if (!this.workspaces || ids.length === 0) return new Map();
    try {
      return await this.workspaces.namesOf(organizationId, [...new Set(ids)]);
    } catch {
      return new Map();
    }
  }
}

function day(value: Date): string {
  return value.toISOString().slice(0, 10);
}
