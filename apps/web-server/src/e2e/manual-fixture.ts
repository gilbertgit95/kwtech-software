import { randomBytes } from 'node:crypto';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { unbilledAccessUntil } from '@kwtech/module-permissions';
import { PrismaPg } from '@prisma/adapter-pg';
import { env } from '../config/env.js';
import { PrismaClient } from '../generated/client.js';
import { seedUser } from '../seed/seeders/first-user.js';

/**
 * `pnpm --filter @kwtech/web-server e2e:manual <setup|teardown>`: the demo
 * shop the user manual's screenshots are taken in (#310,
 * `pnpm manual:screenshots`).
 *
 * ⚠ NOT A SEEDER, for the reason `e2e:billing` is not one: it writes user data
 * and deletes it again. The same two locks: the package script refuses any
 * profile but `local`, and this file anything but `APP_ENV=local` in a
 * development build. It never touches another organization.
 *
 * ## What it makes
 *
 * One organization ("Demo Shop") with one workspace ("Main counter"), on the
 * plan that includes every feature, so every screen the manual shows can be
 * opened; and one person, its owner and the workspace's admin, with no
 * two-step sign-in (a script cannot pass one) and a password made fresh on
 * every setup, written only to the gitignored fixture file. The names are what
 * the pictures show, so they are a believable shop's, and marked as a demo.
 *
 * ## Why setup starts with a teardown
 *
 * Every run starts from the same empty shop, so a picture never shows what the
 * last run left. ⚠ A sub-app's rows are keyed by the workspace's id with no
 * foreign key (PLAN §9 rule 10), so they do not go with the organization: a
 * chapter's screenshot steps that create data leave rows behind in the LOCAL
 * database, under a workspace that no longer exists, where nothing reads them.
 */

const ORGANIZATION_KEY = 'e2e-manual';
const ORGANIZATION_NAME = 'Demo Shop';
const WORKSPACE_KEY = 'e2e-manual-counter';
const WORKSPACE_NAME = 'Main counter';
/** The private plan with every feature on it, so no screen is refused for want of a plan. */
const PLAN_KEY = 'enterprise';
const PERIOD_DAYS = 365;

/** `.test` is reserved (RFC 2606): no mail sent to it can reach anybody. */
const EMAIL_DOMAIN = 'e2e-manual.test';
const OWNER = { email: `owner@${EMAIL_DOMAIN}`, username: 'e2e.manual.owner', name: 'Sam Rivera' };

/** What the screenshot script reads. */
export interface ManualFixture {
  createdAt: string;
  organizationId: string;
  workspaceId: string;
  owner: { id: string; email: string; password: string; name: string };
}

/** Where the script looks for it, from `apps/web-server` (the package script's directory). */
const FIXTURE_FILE = resolve(process.cwd(), '../web-app/e2e/manual/.fixture.json');

async function systemRoleId(prisma: PrismaClient, key: string): Promise<string> {
  const role = await prisma.permRole.findFirst({ where: { key, organizationId: null }, select: { id: true } });
  if (!role) throw new Error(`No role '${key}'. Run pnpm --filter @kwtech/web-server db:sync first.`);
  return role.id;
}

/** The app role every account is given; without it the account resolves no permissions (see e2e:billing). */
async function accountAppRoleId(prisma: PrismaClient): Promise<string> {
  const stored = await prisma.permDefault.findUnique({ where: { key: 'account.app_role' }, select: { value: true } });
  if (stored?.value) return stored.value;
  return systemRoleId(prisma, 'normal-user');
}

async function teardown(prisma: PrismaClient): Promise<void> {
  const organization = await prisma.permOrganization.findUnique({ where: { key: ORGANIZATION_KEY } });
  const users = await prisma.authUser.findMany({
    where: { email: { endsWith: `@${EMAIL_DOMAIN}` } },
    select: { id: true },
  });
  const userIds = users.map((user) => user.id);
  // Memberships, workspaces, roles and subscriptions cascade from the organization.
  if (organization) await prisma.permOrganization.delete({ where: { id: organization.id } });
  if (userIds.length > 0) {
    await prisma.notificationItem.deleteMany({ where: { recipientId: { in: userIds } } });
    // App roles hold the user's id as a bare string: nothing cascades to them.
    await prisma.permUserRole.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.authUser.deleteMany({ where: { id: { in: userIds } } });
  }
  rmSync(FIXTURE_FILE, { force: true });
  console.log(`Removed ${organization ? ORGANIZATION_NAME : 'no organization'} and ${userIds.length} account(s).`);
}

async function setup(prisma: PrismaClient): Promise<void> {
  await teardown(prisma);
  const password = randomBytes(18).toString('base64url');
  const { id: ownerId } = await seedUser(prisma, {
    email: OWNER.email,
    username: OWNER.username,
    displayName: OWNER.name,
    password,
  });

  const organization = await prisma.permOrganization.create({
    data: {
      key: ORGANIZATION_KEY,
      name: ORGANIZATION_NAME,
      description: 'The user manual’s demo shop (#310); removed by e2e:manual teardown.',
      workspaces: { create: { key: WORKSPACE_KEY, name: WORKSPACE_NAME } },
    },
    select: { id: true, workspaces: { select: { id: true } } },
  });
  const workspaceId = organization.workspaces[0]?.id;
  if (!workspaceId) throw new Error('The organization was created without its workspace.');

  const periodEnd = new Date(Date.now() + PERIOD_DAYS * 86_400_000);
  await prisma.permSubscription.create({
    data: {
      organizationId: organization.id,
      planKey: PLAN_KEY,
      status: 'active',
      currentPeriodEnd: periodEnd,
      accessUntil: unbilledAccessUntil(periodEnd),
      // The live slot: one live organization-wide row per organization.
      liveOrganizationId: organization.id,
    },
  });

  await prisma.permUserRole.create({ data: { userId: ownerId, roleId: await accountAppRoleId(prisma) } });
  const membership = await prisma.permMembership.create({
    data: {
      userId: ownerId,
      organizationId: organization.id,
      status: 'active',
      roles: { create: { roleId: await systemRoleId(prisma, 'organization-owner') } },
    },
    select: { id: true },
  });
  await prisma.permWorkspaceMember.create({
    data: {
      membershipId: membership.id,
      workspaceId,
      roles: { create: { roleId: await systemRoleId(prisma, 'workspace-admin') } },
    },
  });

  const fixture: ManualFixture = {
    createdAt: new Date().toISOString(),
    organizationId: organization.id,
    workspaceId,
    owner: { id: ownerId, email: OWNER.email, password, name: OWNER.name },
  };
  mkdirSync(dirname(FIXTURE_FILE), { recursive: true });
  writeFileSync(FIXTURE_FILE, `${JSON.stringify(fixture, null, 2)}\n`, { mode: 0o600 });
  console.log(`Created ${ORGANIZATION_NAME} (${organization.id}), its workspace and its owner.`);
  console.log(`Wrote ${FIXTURE_FILE}`);
}

async function main(): Promise<void> {
  // The second lock, after the package script's: a build or a profile that is not local writes nothing.
  if (env.NODE_ENV !== 'development' || env.APP_ENV !== 'local') {
    throw new Error('e2e:manual runs only against the local profile, in a development build.');
  }
  const command = process.argv[2];
  if (command !== 'setup' && command !== 'teardown') throw new Error('Say what to do: e2e:manual setup | teardown');
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL }) });
  try {
    if (command === 'setup') await setup(prisma);
    if (command === 'teardown') await teardown(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
