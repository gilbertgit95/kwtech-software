import type { CrmPeopleDirectory, CrmPerson } from '@kwtech/module-crm/server';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

/**
 * Account names for the CRM's change log ("Renamed by Ana").
 *
 * ## Why it lives here
 *
 * Names are `auth_user`, which `module-auth` owns, and a module may not read
 * another's tables (PLAN §9) — the same reason notes' author directory is here.
 *
 * ⚠ Only ever asked about the people who changed a record, for a reader who
 * holds `crm:manage` in a workspace of that organization.
 */
@Injectable()
export class CrmPeopleDirectoryAdapter implements CrmPeopleDirectory {
  constructor(private readonly prisma: PrismaService) {}

  async describe(userIds: readonly string[]): Promise<readonly CrmPerson[]> {
    if (userIds.length === 0) return [];
    const rows = await this.prisma.authUser.findMany({
      where: { id: { in: [...new Set(userIds)].slice(0, MAX_LOOKUP) } },
      select: { id: true, displayName: true, username: true },
    });
    return rows.map((row) => ({ userId: row.id, displayName: row.displayName ?? row.username ?? row.id }));
  }
}

/** A change log shows at most 200 rows, so at most 200 people. */
const MAX_LOOKUP = 200;
