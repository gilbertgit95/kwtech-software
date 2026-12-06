import type { PayrollMember, PayrollMemberDirectory } from '@kwtech/module-payroll/server';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

/** The most names one run's history asks for at once. */
const MAX_MEMBER_LOOKUP = 200;

/**
 * Names for a run's history — `auth_user` is module-auth's, so payroll asks
 * here. An id with no row (an erased account) is left out, and the history
 * says "a former member".
 */
@Injectable()
export class PayrollMemberDirectoryAdapter implements PayrollMemberDirectory {
  constructor(private readonly prisma: PrismaService) {}

  async describe(userIds: readonly string[]): Promise<readonly PayrollMember[]> {
    if (userIds.length === 0) return [];
    const rows = await this.prisma.authUser.findMany({
      where: { id: { in: [...new Set(userIds)].slice(0, MAX_MEMBER_LOOKUP) } },
      select: { id: true, displayName: true, username: true },
    });
    return rows.map((row) => ({ userId: row.id, displayName: row.displayName ?? row.username ?? row.id }));
  }
}
