import type { PayrollWorkspaceDirectory } from '@kwtech/module-payroll/server';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

/**
 * Workspace names for "My payslips" (#289), which payroll cannot read itself.
 * Only workspaces OF THIS ORGANIZATION: an id from elsewhere is left out.
 */
@Injectable()
export class PayrollWorkspaceDirectoryAdapter implements PayrollWorkspaceDirectory {
  constructor(private readonly prisma: PrismaService) {}

  async namesOf(organizationId: string, workspaceIds: readonly string[]): Promise<ReadonlyMap<string, string>> {
    if (workspaceIds.length === 0) return new Map();
    const rows = await this.prisma.permWorkspace.findMany({
      where: { organizationId, id: { in: [...workspaceIds] } },
      select: { id: true, name: true },
    });
    return new Map(rows.map((row) => [row.id, row.name]));
  }
}
