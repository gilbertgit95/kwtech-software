import type { PayrollWorkspaceTimeZone } from '@kwtech/module-payroll/server';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

/** The workspace's IANA zone (`perm_workspace.timeZone`), which payroll cannot read itself. */
@Injectable()
export class PayrollWorkspaceTimeZoneAdapter implements PayrollWorkspaceTimeZone {
  constructor(private readonly prisma: PrismaService) {}

  async timeZoneOf(organizationId: string, workspaceId: string): Promise<string | null> {
    const workspace = await this.prisma.permWorkspace.findFirst({
      where: { id: workspaceId, organizationId },
      select: { timeZone: true },
    });
    return workspace?.timeZone ?? null;
  }
}
