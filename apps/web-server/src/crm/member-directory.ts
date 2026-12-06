import type { CrmMember, CrmMemberDirectory } from '@kwtech/module-crm/server';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

/**
 * The organization's MEMBERS for the CRM's account link (#284): who may be
 * linked to a contact, and whether a linked account still is a member.
 *
 * ## Why it lives here
 *
 * Memberships are `perm_membership` (module-permissions) and names
 * `auth_user` (module-auth); the CRM may read neither (PLAN §9).
 *
 * ⚠ A MEMBER IS AN `active` MEMBERSHIP. Invited (not joined yet) and
 * suspended accounts are not members: a link to one does nothing, and the
 * picker does not offer them. Removing someone deletes their membership, so
 * they read as a former member too.
 */
@Injectable()
export class CrmMemberDirectoryAdapter implements CrmMemberDirectory {
  constructor(private readonly prisma: PrismaService) {}

  async search(organizationId: string, term: string, limit: number): Promise<readonly CrmMember[]> {
    const memberships = await this.prisma.permMembership.findMany({
      where: { organizationId, status: 'active' },
      select: { userId: true },
      take: MAX_MEMBERS,
    });
    if (memberships.length === 0) return [];
    const text = term.trim();
    const rows = await this.prisma.authUser.findMany({
      where: {
        id: { in: memberships.map((row) => row.userId) },
        ...(text
          ? {
              OR: [
                { displayName: { contains: text, mode: 'insensitive' as const } },
                { username: { contains: text, mode: 'insensitive' as const } },
                { email: { contains: text, mode: 'insensitive' as const } },
              ],
            }
          : {}),
      },
      select: { id: true, displayName: true, username: true, email: true },
      orderBy: [{ displayName: 'asc' }, { email: 'asc' }],
      take: Math.min(Math.max(limit, 1), MAX_SEARCH),
    });
    return rows.map(member);
  }

  async describe(
    organizationId: string,
    userIds: readonly string[],
  ): Promise<ReadonlyArray<CrmMember & { isMember: boolean }>> {
    const ids = [...new Set(userIds)].slice(0, MAX_LOOKUP);
    if (ids.length === 0) return [];
    const [users, memberships] = await Promise.all([
      this.prisma.authUser.findMany({
        where: { id: { in: ids } },
        select: { id: true, displayName: true, username: true, email: true },
      }),
      this.prisma.permMembership.findMany({
        where: { organizationId, userId: { in: ids }, status: 'active' },
        select: { userId: true },
      }),
    ]);
    const current = new Set(memberships.map((row) => row.userId));
    return users.map((row) => ({ ...member(row), isMember: current.has(row.id) }));
  }
}

function member(row: { id: string; displayName: string | null; username: string | null; email: string }): CrmMember {
  return { userId: row.id, displayName: row.displayName ?? row.username ?? row.email, email: row.email };
}

/** An organization of a shop is a few dozen people; this bounds a very large one, and the picker narrows by search. */
const MAX_MEMBERS = 5000;
/** One picker search shows at most this many. */
const MAX_SEARCH = 50;
/** `linkedMembers` asks for at most the CRM directory's lookup cap at once. */
const MAX_LOOKUP = 500;
