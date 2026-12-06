import { DEFAULT_TIME_ZONE, isValidTimeZone } from '@kwtech/module-kit';
import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { workspacePayrollDay } from '../domain/days.js';
import type { PayrollDay } from '../types.js';
import type { InScope } from './payroll.repository.js';
import { PAYROLL_WORKSPACE_TIME_ZONE } from './payroll.tokens.js';
import type { PayrollWorkspaceTimeZone } from './ports.js';

/**
 * Which day "today" is follows the WORKSPACE's time zone, which payroll cannot
 * read (it is module-permissions'). ⚠ Unbound, unknown or not a real zone
 * means `DEFAULT_TIME_ZONE` — never the server's UTC, which would put a
 * Manila evening in tomorrow's pay period.
 */
@Injectable()
export class PayrollTimeZoneService {
  private readonly logger = new Logger('PayrollTimeZone');

  constructor(@Optional() @Inject(PAYROLL_WORKSPACE_TIME_ZONE) private readonly zones?: PayrollWorkspaceTimeZone) {}

  async of(scope: InScope): Promise<string> {
    if (!this.zones) return DEFAULT_TIME_ZONE;
    try {
      const zone = await this.zones.timeZoneOf(scope.organizationId, scope.workspaceId);
      return zone && isValidTimeZone(zone) ? zone : DEFAULT_TIME_ZONE;
    } catch (error) {
      this.logger.warn(
        `The workspace's time zone could not be read; using ${DEFAULT_TIME_ZONE}: ${(error as Error).message}`,
      );
      return DEFAULT_TIME_ZONE;
    }
  }

  async today(scope: InScope, now: Date): Promise<{ today: PayrollDay; timeZone: string }> {
    const timeZone = await this.of(scope);
    return { today: workspacePayrollDay(now, timeZone), timeZone };
  }
}
