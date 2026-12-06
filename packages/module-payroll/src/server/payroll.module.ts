import { type DynamicModule, Module, type Provider } from '@nestjs/common';
import { PayrollResolver } from './graphql/payroll.resolver.js';
import { PayrollMineResolver } from './graphql/payroll-mine.resolver.js';
import { PayrollEventPublisher } from './payroll.events.js';
import type { PayrollModuleOptions } from './payroll.options.js';
import { PayrollService } from './payroll.service.js';
import {
  PAYROLL_BOOKS_LEDGER,
  PAYROLL_CONTACT_DIRECTORY,
  PAYROLL_LIMIT_CHECKER,
  PAYROLL_MEMBER_DIRECTORY,
  PAYROLL_NOTIFIER,
  PAYROLL_OPTIONS,
  PAYROLL_PEOPLE,
  PAYROLL_PUBSUB,
  PAYROLL_WORKSPACE_DIRECTORY,
  PAYROLL_WORKSPACE_TIME_ZONE,
} from './payroll.tokens.js';
import { PayrollContactService } from './payroll-contact.service.js';
import { PayrollEmployeeService } from './payroll-employee.service.js';
import { PayrollMineService } from './payroll-mine.service.js';
import { PayrollRunService } from './payroll-run.service.js';
import { PayrollTimeZoneService } from './payroll-time-zone.service.js';

const SERVICES = [
  PayrollTimeZoneService,
  PayrollEventPublisher,
  PayrollContactService,
  PayrollService,
  PayrollEmployeeService,
  PayrollRunService,
  PayrollMineService,
] as const;

/**
 * Importing this module IS the registration: the resolver joins the composed
 * schema because the driver walks the container.
 */
@Module({})
export class PayrollModule {
  static forRoot(options: PayrollModuleOptions = {}): DynamicModule {
    const providers: Provider[] = [{ provide: PAYROLL_OPTIONS, useValue: options }, ...SERVICES];
    if (options.prismaWriteProvider) providers.push(options.prismaWriteProvider as Provider);

    /*
     * ⚠ Every optional port is bound to `undefined` when the host says nothing,
     * rather than left out, so "nobody answered" is a stated configuration.
     * Each absence has a documented meaning — see `payroll.tokens.ts`.
     */
    const optional: Array<[unknown, string]> = [
      [options.contactDirectoryProvider, PAYROLL_CONTACT_DIRECTORY],
      [options.peopleProvider, PAYROLL_PEOPLE],
      [options.memberDirectoryProvider, PAYROLL_MEMBER_DIRECTORY],
      [options.workspaceTimeZoneProvider, PAYROLL_WORKSPACE_TIME_ZONE],
      [options.limitCheckerProvider, PAYROLL_LIMIT_CHECKER],
      [options.booksLedgerProvider, PAYROLL_BOOKS_LEDGER],
      [options.workspaceDirectoryProvider, PAYROLL_WORKSPACE_DIRECTORY],
      [options.notifierProvider, PAYROLL_NOTIFIER],
      [options.pubsubProvider, PAYROLL_PUBSUB],
    ];
    for (const [provider, token] of optional) {
      providers.push(provider ? (provider as Provider) : { provide: token, useValue: undefined });
    }

    if (options.expose?.graphql ?? true) providers.push(PayrollResolver, PayrollMineResolver);

    return {
      module: PayrollModule,
      imports: (options.imports ?? []) as NonNullable<DynamicModule['imports']>,
      providers,
      exports: [...SERVICES, PAYROLL_OPTIONS],
    };
  }
}
