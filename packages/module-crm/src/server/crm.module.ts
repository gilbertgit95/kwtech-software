import { type DynamicModule, Module, type Provider } from '@nestjs/common';
import { CrmEventPublisher } from './crm.events.js';
import type { CrmModuleOptions } from './crm.options.js';
import { CrmService } from './crm.service.js';
import {
  CRM_CHANGE_LISTENER,
  CRM_LIMIT_CHECKER,
  CRM_MEMBER_DIRECTORY,
  CRM_NOTIFIER,
  CRM_OPTIONS,
  CRM_PEOPLE_DIRECTORY,
  CRM_PUBSUB,
  CRM_RELINKERS,
} from './crm.tokens.js';
import { CrmDirectoryService } from './crm-directory.service.js';
import { CrmMergeService } from './crm-merge.service.js';
import { CrmWriteService } from './crm-write.service.js';
import { CrmResolver } from './graphql/crm.resolver.js';

/** Importing this module IS the registration: the resolver joins the composed schema. */
@Module({})
export class CrmModule {
  static forRoot(options: CrmModuleOptions = {}): DynamicModule {
    const providers: Provider[] = [
      { provide: CRM_OPTIONS, useValue: options },
      CrmService,
      CrmWriteService,
      CrmEventPublisher,
      CrmDirectoryService,
      CrmMergeService,
    ];
    if (options.prismaProvider) providers.push(options.prismaProvider as Provider);
    if (options.prismaWriteProvider) providers.push(options.prismaWriteProvider as Provider);

    // ⚠ Every optional port is bound to `undefined` when the host says nothing, so
    // "nobody answered" is a stated configuration with a documented meaning.
    const optional: Array<[unknown, string]> = [
      [options.limitCheckerProvider, CRM_LIMIT_CHECKER],
      [options.peopleDirectoryProvider, CRM_PEOPLE_DIRECTORY],
      [options.pubsubProvider, CRM_PUBSUB],
      [options.changeListenerProvider, CRM_CHANGE_LISTENER],
      [options.relinkersProvider, CRM_RELINKERS],
      [options.memberDirectoryProvider, CRM_MEMBER_DIRECTORY],
      [options.notifierProvider, CRM_NOTIFIER],
    ];
    for (const [provider, token] of optional) {
      providers.push(provider ? (provider as Provider) : { provide: token, useValue: undefined });
    }

    if (options.expose?.graphql ?? true) providers.push(CrmResolver);

    return {
      module: CrmModule,
      imports: (options.imports ?? []) as NonNullable<DynamicModule['imports']>,
      providers,
      // Exported for the app's adapters: the other apps' pickers (#252) and merges (#256) read through these.
      exports: [CrmService, CrmWriteService, CrmEventPublisher, CrmDirectoryService, CRM_OPTIONS],
    };
  }
}
