import { readFileSync } from 'node:fs';
import { Public } from '@kwtech/module-auth/server';
import { Controller, Get, HttpCode } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

/**
 * The release this API is, from its own package.json: changesets keeps every
 * package on the product's one version (#204), and the image carries the file
 * (api.Dockerfile copies the repository). Read once, at load.
 *
 * Public on purpose: each printing PC's update task (update-agent.ps1) reads it to
 * install the print agent of EXACTLY this version, never a newer one, which
 * would get no jobs (PLAN §12.144). A shop's own server on its own network;
 * the version is also on every release page.
 */
export const SERVER_VERSION: string = (
  JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as { version: string }
).version;

/**
 * A health check is a route, not a feature — no permission key, and explicitly
 * @Public so the globally applied JwtAuthGuard lets a load balancer through.
 *
 * That annotation is the visible cost of authentication being opt-OUT here,
 * and it is the right cost: forgetting it makes the health check fail closed,
 * whereas the opposite default would make a forgotten endpoint anonymous.
 */
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public('load balancers cannot sign in')
  @Get()
  @HttpCode(200)
  async check() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { status: 'ok', database: 'up', version: SERVER_VERSION };
    } catch {
      // 503 rather than a thrown 500: an unreachable database is a routing
      // decision for whatever is in front, not an application bug.
      return { status: 'degraded', database: 'down', version: SERVER_VERSION };
    }
  }
}
