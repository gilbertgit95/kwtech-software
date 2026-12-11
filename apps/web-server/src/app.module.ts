import { appHubServerModule } from '@kwtech/module-app-hub/server';
import {
  AUTH_ADMIN_TARGET_CHECK,
  AuthAdminService,
  AuthService,
  authServerModule,
  JwtAuthGuard,
  TokenService,
} from '@kwtech/module-auth/server';
import {
  BACKUP_END_SESSIONS,
  BACKUP_PASSWORD_CHECK,
  BACKUP_STORE,
  BackupMaintenanceGuard,
  backupServerModule,
} from '@kwtech/module-backup/server';
import {
  BOOKS_ACCESS_CHECK,
  BOOKS_CONTACT_DIRECTORY,
  BOOKS_MEMBER_DIRECTORY,
  BOOKS_PUBSUB,
  BOOKS_SALES_SOURCE,
  BOOKS_WORKSPACE_TIME_ZONE,
  BooksEntryService,
  booksServerModule,
} from '@kwtech/module-basic-bookkeeping/server';
import {
  STOCK_CHANGE_LISTENER,
  STOCK_LIMIT_CHECKER,
  STOCK_MEMBER_DIRECTORY,
  STOCK_PUBSUB,
  STOCK_SALE_FEED,
  STOCK_SOURCE_CATALOGUE,
  STOCK_SUPPLIER_DIRECTORY,
  stockServerModule,
} from '@kwtech/module-basic-inventory/server';
import {
  POS_ACCESS_CHECK,
  POS_CONTACT_DIRECTORY,
  POS_LIMIT_CHECKER,
  POS_MEMBER_DIRECTORY,
  POS_PUBSUB,
  POS_STOCK_EVENTS,
  POS_STOCK_LEVELS,
  POS_WORKSPACE_TIME_ZONE,
  PosEventPublisher,
  PosReportService,
  PosStockService,
  posServerModule,
} from '@kwtech/module-basic-pos/server';
import {
  BOOKING_CUSTOMER_DIRECTORY,
  BOOKING_LIMIT_CHECKER,
  BOOKING_MEMBER_DIRECTORY,
  BOOKING_NOTIFIER,
  BOOKING_PUBSUB,
  BOOKING_WORKSPACE_TIME_ZONE,
  bookingServerModule,
} from '@kwtech/module-booking/server';
import {
  CHAT_DEFAULTS,
  CHAT_LIMIT_CHECKER,
  CHAT_NOTIFIER,
  CHAT_PLATFORM_ADMIN,
  CHAT_PUBSUB,
  CHAT_USER_DIRECTORY,
  ChatPresenceService,
  chatServerModule,
} from '@kwtech/module-chat/server';
import {
  CRM_CHANGE_LISTENER,
  CRM_LIMIT_CHECKER,
  CRM_MEMBER_DIRECTORY,
  CRM_NOTIFIER,
  CRM_PEOPLE_DIRECTORY,
  CRM_PUBSUB,
  CRM_RELINKERS,
  CrmDirectoryService,
  crmServerModule,
} from '@kwtech/module-crm/server';
import {
  createFolderFileStore,
  FILE_LIMIT_CHECKER,
  FILE_MEMBER_DIRECTORY,
  FILE_NOTIFIER,
  FILE_PUBSUB,
  FILE_STORE,
  fileServerModule,
} from '@kwtech/module-file-manager/server';
import {
  JOBS_ACTOR_DIRECTORY,
  JOBS_ENTITLED_WORKSPACES,
  JOBS_ORGANIZATIONS,
  jobsServerModule,
} from '@kwtech/module-jobs/server';
import {
  composeProcesses,
  DEFAULT_TIME_ZONE,
  type ServerModuleDescriptor,
  serverModuleImports,
  serverRoutePrefixes,
} from '@kwtech/module-kit';
import { localNetworkServerModule } from '@kwtech/module-local-network/server';
import {
  NOTE_ACCESS_CHECK,
  NOTE_AUTHOR_DIRECTORY,
  NOTE_LIMIT_CHECKER,
  NOTE_PUBSUB,
  noteServerModule,
} from '@kwtech/module-note/server';
import {
  NOTIFICATION_PUBSUB,
  NOTIFICATION_USER_DIRECTORY,
  NotificationSender,
  notificationServerModule,
} from '@kwtech/module-notification/server';
import {
  PAYROLL_BOOKS_LEDGER,
  PAYROLL_CONTACT_DIRECTORY,
  PAYROLL_LIMIT_CHECKER,
  PAYROLL_MEMBER_DIRECTORY,
  PAYROLL_NOTIFIER,
  PAYROLL_PEOPLE,
  PAYROLL_PUBSUB,
  PAYROLL_WORKSPACE_DIRECTORY,
  PAYROLL_WORKSPACE_TIME_ZONE,
  payrollServerModule,
} from '@kwtech/module-payroll/server';
import {
  FeatureGuard,
  PERMISSIONS_PLAN_ARCHIVE_HOOK,
  PERMISSIONS_PUBSUB,
  PERMISSIONS_SUBSCRIPTION_AUDIT,
  PermissionsLimitChecker,
  PermissionsService,
  PermissionsWriteService,
  permissionsServerModule,
} from '@kwtech/module-permissions/server';
import { PLATFORM_BILLING_ORGANIZATION_KEYS } from '@kwtech/module-platform-billing';
import {
  PLATFORM_BILLING_NOTIFIER,
  PLATFORM_BILLING_PEOPLE,
  PLATFORM_BILLING_PLANS,
  PLATFORM_BILLING_SUBSCRIPTIONS,
  platformBillingServerModule,
} from '@kwtech/module-platform-billing/server';
import {
  isPrintAgentHandshake,
  PRINT_LIMIT_CHECKER,
  PrintAgentService,
  printServerModule,
} from '@kwtech/module-print/server';
import {
  STUDIO_ACCESS_CHECK,
  STUDIO_LIMIT_CHECKER,
  STUDIO_MEMBER_DIRECTORY,
  studioServerModule,
} from '@kwtech/module-print-studio/server';
import {
  QUEUE_LIMIT_CHECKER,
  QUEUE_PUBSUB,
  QUEUE_STAFF_CHECK,
  QUEUE_STAFF_DIRECTORY,
  QUEUE_WORKSPACE_LOCATOR,
  QueueDisplayService,
  queueServerModule,
} from '@kwtech/module-queuing-window/server';
import {
  TASK_ACCESS_CHECK,
  TASK_LIMIT_CHECKER,
  TASK_MEMBER_DIRECTORY,
  TASK_NOTIFIER,
  TASK_PUBSUB,
  taskServerModule,
} from '@kwtech/module-task/server';
import type { ApolloDriverConfig } from '@nestjs/apollo';
import { Logger, Module, type ModuleMetadata } from '@nestjs/common';
import { APP_GUARD, ModuleRef, RouterModule } from '@nestjs/core';
import { GraphQLModule } from '@nestjs/graphql';
import { ThrottlerModule } from '@nestjs/throttler';
import { createAdminTargetCheck } from './auth/admin-target-check.js';
import { CredentialThrottlerGuard } from './auth/credential-throttler.guard.js';
import { sendMfaEmailCode } from './auth/mfa-code-mail.js';
import { sendPasswordResetEmail } from './auth/reset-mail.js';
import { resolvePrincipal } from './auth/resolve-principal.js';
import { createBackupStore } from './backup/backup-store.js';
import { BookingMemberDirectoryAdapter } from './booking/member-directory.js';
import { BookingNotifierAdapter } from './booking/notifier.js';
import { BookingWorkspaceTimeZoneAdapter } from './booking/workspace-time-zone.js';
import { BooksKeyAccess } from './books/access-check.js';
import { BooksMemberDirectoryAdapter } from './books/member-directory.js';
import { BooksPosSalesSource } from './books/sales-source.js';
import { BooksWorkspaceTimeZoneAdapter } from './books/workspace-time-zone.js';
import { ChatDefaults } from './chat/defaults-reader.js';
import { ChatMailNotifier } from './chat/notify-mail.js';
import { ChatPlatformAdmin } from './chat/platform-admin.js';
import { ChatUserDirectory } from './chat/user-directory.js';
import { env } from './config/env.js';
import { LOCAL_NETWORK_CERTIFICATE_PATH } from './config/local-network.js';
import { CrmToAppsChangeListener } from './crm/change-listener.js';
import { CrmContactDirectory } from './crm/contact-directory.js';
import { CrmMemberDirectoryAdapter } from './crm/member-directory.js';
import { CrmNotifierAdapter } from './crm/notifier.js';
import { CrmPeopleDirectoryAdapter } from './crm/people-directory.js';
import { crmRelinkers } from './crm/relinkers.js';
import { FileMemberDirectoryAdapter } from './file/member-directory.js';
import { FileNotifierAdapter } from './file/notifier.js';
import { argsFromContext, GRAPHQL_DRIVER, graphqlOptions, requestFromContext } from './graphql/graphql.options.js';
import { HealthController } from './health/health.controller.js';
import { InvitationsResolver } from './invitations/invitations.resolver.js';
import { JobsActorDirectoryAdapter } from './jobs/actor-directory.js';
import { JobsEntitledWorkspacesAdapter } from './jobs/entitled-workspaces.js';
import { JobsOrganizationsAdapter } from './jobs/organizations.js';
import { ManualController } from './manual/manual.controller.js';
import { NoteManageAllAccess } from './note/access-check.js';
import { NoteAuthorDirectoryAdapter } from './note/author-directory.js';
import { NOTIFICATION_SOURCES } from './notifications/sources.js';
import { NotificationUserDirectoryAdapter } from './notifications/user-directory.js';
import { PayrollBooksLedgerAdapter } from './payroll/books-ledger.js';
import { PayrollMemberDirectoryAdapter } from './payroll/member-directory.js';
import { PayrollNotifierAdapter } from './payroll/notifier.js';
import { PayrollPeopleAdapter } from './payroll/people.js';
import { PayrollWorkspaceDirectoryAdapter } from './payroll/workspace-directory.js';
import { PayrollWorkspaceTimeZoneAdapter } from './payroll/workspace-time-zone.js';
import { sendInvitationEmail } from './permissions/invitation-mail.js';
import { PlatformBillingNotifierAdapter } from './platform-billing/notifier.js';
import { PlatformBillingPeopleAdapter } from './platform-billing/people.js';
import { PlanArchiveToBilling } from './platform-billing/plan-archive.js';
import { PlatformBillingPlansAdapter } from './platform-billing/plans.js';
import { SubscriptionAuditToBilling } from './platform-billing/subscription-audit.js';
import { PlatformBillingSubscriptionsAdapter } from './platform-billing/subscriptions.js';
import { PosKeyAccess } from './pos/access-check.js';
import { PosMemberDirectoryAdapter } from './pos/member-directory.js';
import { PosWorkspaceTimeZoneAdapter } from './pos/workspace-time-zone.js';
import {
  appHubPrismaProvider,
  authPrismaProvider,
  bookingPrismaProvider,
  bookingWritePrismaProvider,
  booksPrismaProvider,
  booksWritePrismaProvider,
  chatPrismaProvider,
  chatWritePrismaProvider,
  crmPrismaProvider,
  crmWritePrismaProvider,
  filePrismaProvider,
  fileWritePrismaProvider,
  jobsPrismaProvider,
  jobsWritePrismaProvider,
  notePrismaProvider,
  noteWritePrismaProvider,
  notificationPrismaProvider,
  notificationWritePrismaProvider,
  payrollWritePrismaProvider,
  permissionsPrismaProvider,
  permissionsWritePrismaProvider,
  platformBillingPrismaProvider,
  platformBillingWritePrismaProvider,
  posPrismaProvider,
  posWritePrismaProvider,
  printPrismaProvider,
  printWritePrismaProvider,
  queuePrismaProvider,
  queueWritePrismaProvider,
  stockPrismaProvider,
  stockWritePrismaProvider,
  studioPrismaProvider,
  studioWritePrismaProvider,
  taskPrismaProvider,
  taskWritePrismaProvider,
} from './prisma/module-clients.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { PrismaService } from './prisma/prisma.service.js';
import { QueueStaffAccess } from './queue/staff-check.js';
import { QueueStaffDirectoryAdapter } from './queue/staff-directory.js';
import { QueueWorkspaceLocatorAdapter } from './queue/workspace-locator.js';
import { realtimePubSub } from './realtime/realtime.pubsub.js';
import { NORMAL_USER_KEY } from './seed/app-roles.js';
import { ALL_DEFAULT_MOMENTS, ALL_DEFAULTS, ALL_FEATURES, ALL_LIMITS } from './seed/registry.js';
import { StockToPosChangeListener } from './stock/change-listener.js';
import { StockMemberDirectoryAdapter } from './stock/member-directory.js';
import { StockPosSource } from './stock/pos-source.js';
import { PosStockBridge } from './stock/pos-stock-bridge.js';
import { StudioManageAllAccess } from './studio/access-check.js';
import { StudioMemberDirectoryAdapter } from './studio/member-directory.js';
import { TaskKeyAccess } from './task/access-check.js';
import { TaskMemberDirectoryAdapter } from './task/member-directory.js';
import { TaskNotifierAdapter } from './task/notifier.js';
import { UsersResolver } from './users/users.resolver.js';

/**
 * The whole application, as a list of modules and the four lines that connect
 * them.
 *
 * ── the seam ───────────────────────────────────────────────────────────────
 *
 * `@kwtech/module-auth` and `@kwtech/module-permissions` do not import each
 * other and know nothing of each other. They meet exactly once, in
 * `resolvePrincipal` below: auth verifies a token and leaves a Principal on the
 * request; permissions reads the `userId` off it and answers against its own
 * tables, which hold that id as a bare string with no foreign key.
 *
 * That is what buys the properties PLAN §12.12 was protecting. Swapping to
 * "Sign in with Google" later changes this file and nothing in either module;
 * the two could sit on different databases; and an app that wants permissions
 * without this auth simply supplies a different resolvePrincipal.
 */
const authFailures = new Logger('AuthFailure');

/**
 * EVERY MODULE THIS SERVER COMPOSES, listed once. ← add yours here
 *
 * The mirror of `WEB_MODULES` in the web app, and it did not exist until now:
 * this file hand-wrote `AuthModule.forRoot({...})` and
 * `PermissionsModule.forRoot({...})` straight into `imports`, so adopting a
 * module on the server was a different shape of edit from adopting one on the
 * web — and `permissionsServerModule()` sat in the package, tested and unused.
 *
 * What each module needs from THIS app still lives here, because it genuinely
 * is this app's: which Prisma client it writes through, how a reset link reaches
 * a person, and the one function that lets authentication and authorisation
 * agree about who is calling. Everything mechanical — the DynamicModule, the
 * route prefix, the feature contributions — comes off the descriptor.
 */
/**
 * Chat's descriptor, HOISTED out of `SERVER_MODULES`.
 *
 * Only because the GraphQL options need the SAME dynamic module object to
 * resolve `ChatPresenceService` — see the `imports` there. Every other module
 * is constructed inline, and this would be too if a socket's lifecycle were not
 * a fact one module cares about.
 *
 * THE FIRST MODULE THAT IS NOT PLATFORM, and the shortest entry here — which is
 * the point of the packaging rule it was designed to. Five ports and a seam,
 * all of them things only this app can answer.
 */
const CHAT_SERVER_MODULE: ServerModuleDescriptor = chatServerModule({
  prismaProvider: chatPrismaProvider,
  prismaWriteProvider: chatWritePrismaProvider,

  /*
   * The directory: an email to a person, and ids to names. Both read
   * `auth_user`, which belongs to another module — see ./chat/user-directory.ts
   * for why the app is the only layer that can host it.
   */
  userDirectoryProvider: {
    provide: CHAT_USER_DIRECTORY,
    inject: [PrismaService],
    useFactory: (prisma: PrismaService) => new ChatUserDirectory(prisma),
  },

  /*
   * ⚠ THE CAP, and binding it is what makes it exist. Omit this line and chat
   * still works — the null object allows everything — which is the design goal
   * and also the hazard: a host that MEANT to enforce the cap and forgot would
   * get silence. It is one explicit line rather than a default for exactly
   * that reason.
   *
   * `useExisting`, not a new instance: the adapter is a provider of the
   * permissions module, which is global, so this is the same object the rest
   * of the app resolves.
   */
  limitCheckerProvider: { provide: CHAT_LIMIT_CHECKER, useExisting: PermissionsLimitChecker },

  /*
   * ⚠ THE SAME ENGINE `module-permissions` PUBLISHES INTO, and that is the
   * whole reason `realtimePubSub()` exists rather than a `new PubSub()` at
   * each binding. Two engines in one process do not see each other's
   * publishes, and the failure is silent — a subscriber waiting forever with
   * no error anywhere.
   *
   * It is also where single-replica is ENFORCED rather than assumed
   * (PLAN §12.28), which matters more for chat than for anything before it: a
   * plan badge arriving late is a stale screen, a message that never arrives
   * is mail that was lost while the sender watched it send.
   */
  pubsubProvider: { provide: CHAT_PUBSUB, useValue: realtimePubSub() },

  /*
   * Principal → userId. The same seam `resolvePrincipal` is, narrowed: chat
   * needs only the id, and handing it the whole principal would let it grow an
   * opinion about what a session is.
   */
  resolveActorId: (request: unknown) => resolvePrincipal(request)?.userId,

  /*
   * ⚠ THE APP LEVEL REACHING DOWN INTO A CONVERSATION — chat's second port
   * that only this layer can fill, beside the directory above.
   *
   * Chat declares `chat:manage_all` and cannot check it: asking whether
   * somebody holds a key is the permissions module's question, and neither may
   * import the other (§9). The implementation is in ./chat/platform-admin.ts —
   * this file composes modules, and twenty lines of permission logic inside a
   * descriptor is how a composition file stops being one.
   */
  platformAdminProvider: {
    provide: CHAT_PLATFORM_ADMIN,
    inject: [PermissionsService],
    useFactory: (permissions: PermissionsService) => new ChatPlatformAdmin(permissions),
  },

  /*
   * ⚠ CHAT DECLARES ITS TWO DEFAULTS AND CANNOT READ THEM. The declaration
   * belongs to chat — they are chat's decisions, about chat's participant roles
   * — and the VALUE lives in `perm_default`, a table `module-permissions` owns.
   * The same split as the cap: chat declares `chat:group_chats` and calls a
   * `LimitChecker` to find out the number.
   */
  /*
   * ⚠ HOW SOMEBODY WITH A CLOSED TAB IS TOLD — §12.50, answered with email.
   *
   * The module decides WHO is owed a nudge and cannot send one: it has no mail
   * server and no idea what an email address is. Same seam as module-auth's
   * reset mail, and it is what keeps Web Push open — a push implementation
   * replaces this provider and changes nothing in the module.
   */
  notifierProvider: {
    provide: CHAT_NOTIFIER,
    inject: [PrismaService],
    useFactory: (prisma: PrismaService) => new ChatMailNotifier(prisma),
  },

  defaultsProvider: {
    provide: CHAT_DEFAULTS,
    inject: [PermissionsService],
    useFactory: (permissions: PermissionsService) => new ChatDefaults(permissions),
  },
});

/**
 * The walk-in queue — the first WORKSPACE-level module that is not permissions.
 * Every port below reads another module's tables, which is why each is here;
 * the adapters are in ./queue/.
 *
 * HOISTED like chat's, and for the same reason: the GraphQL options need the
 * SAME dynamic module object, to resolve `QueueDisplayService` for the socket
 * handshake — see `admitAnonymous` there.
 */
const QUEUE_SERVER_MODULE: ServerModuleDescriptor = queueServerModule({
  prismaProvider: queuePrismaProvider,
  prismaWriteProvider: queueWritePrismaProvider,

  // ⚠ The caps exist because this line does. Omitted, windows are unlimited.
  limitCheckerProvider: { provide: QUEUE_LIMIT_CHECKER, useExisting: PermissionsLimitChecker },

  /*
   * ⚠ Without it, a window can be assigned only to yourself — the module
   * cannot vouch for anybody else's membership or `queue:serve`.
   */
  staffCheckProvider: {
    provide: QUEUE_STAFF_CHECK,
    inject: [PermissionsService],
    useFactory: (permissions: PermissionsService) => new QueueStaffAccess(permissions),
  },
  staffDirectoryProvider: {
    provide: QUEUE_STAFF_DIRECTORY,
    inject: [PermissionsService, PrismaService],
    useFactory: (permissions: PermissionsService, prisma: PrismaService) =>
      new QueueStaffDirectoryAdapter(permissions, prisma, new QueueStaffAccess(permissions)),
  },

  // ⚠ Without it, no display can ever open.
  workspaceLocatorProvider: {
    provide: QUEUE_WORKSPACE_LOCATOR,
    inject: [PrismaService],
    useFactory: (prisma: PrismaService) => new QueueWorkspaceLocatorAdapter(prisma),
  },

  // Principal → userId, the same narrowed seam chat takes.
  resolveActorId: (request: unknown) => resolvePrincipal(request)?.userId,

  /*
   * ⚠ THE SAME ENGINE chat and permissions publish into. A second engine would
   * never see these publishes, and a TV would wait forever with no error.
   */
  pubsubProvider: { provide: QUEUE_PUBSUB, useValue: realtimePubSub() },
});

/**
 * System notifications — a person's inbox across every organization and
 * workspace, live over the socket.
 *
 * A PEER of chat, not a part of it: neither module imports or needs the other,
 * and nothing below reads anything of chat's. The one engine they share is the
 * app's pub/sub, which every module shares.
 *
 * Producers reach it through `NotificationSender`, which this module exports:
 * a module that wants to tell somebody something declares its own port, and
 * this file binds that port to the sender (PLAN §9).
 */
const NOTIFICATION_SERVER_MODULE: ServerModuleDescriptor = notificationServerModule({
  prismaProvider: notificationPrismaProvider,
  prismaWriteProvider: notificationWritePrismaProvider,

  /*
   * ⚠ THE SAME ENGINE every other module publishes into. A second engine would
   * never see these publishes, and a toast would never arrive — with no error,
   * which for a module whose whole job is "you will know immediately" is the
   * worst possible failure.
   */
  pubsubProvider: { provide: NOTIFICATION_PUBSUB, useValue: realtimePubSub() },

  // People for the compose screen, from `auth_user` — see ./notifications/user-directory.ts.
  userDirectoryProvider: {
    provide: NOTIFICATION_USER_DIRECTORY,
    inject: [PrismaService],
    useFactory: (prisma: PrismaService) => new NotificationUserDirectoryAdapter(prisma),
  },

  resolveActorId: (request: unknown) => resolvePrincipal(request)?.userId,

  sources: NOTIFICATION_SOURCES,

  /*
   * Plain-http links only where there is no TLS to begin with. The module's
   * default is off, and production never turns it on.
   */
  allowHttpLinks: env.NODE_ENV === 'development',
});

/**
 * The CRM — a workspace sub-app whose records are the ORGANIZATION's (#250,
 * PLAN §13 2026-12-01): contacts, companies, who works where, and their
 * phones, e-mails and addresses. Its one port that reads another module's
 * table is names for the change log. The adapters are in ./crm/.
 *
 * HOISTED out of `SERVER_MODULES`, as the POS is, because the POS imports
 * this same Nest module object for its customer picker (`CrmDirectoryService`,
 * #252): Nest dedupes by reference, and a second `crmServerModule()` would be
 * a second CRM. The books, booking and stock join it in their own stages.
 */
const CRM_SERVER_MODULE: ServerModuleDescriptor = crmServerModule({
  prismaProvider: crmPrismaProvider,
  prismaWriteProvider: crmWritePrismaProvider,

  // The organization's caps on contacts and companies, from the plan. Omitted, the declared defaults.
  limitCheckerProvider: { provide: CRM_LIMIT_CHECKER, useExisting: PermissionsLimitChecker },

  peopleDirectoryProvider: {
    provide: CRM_PEOPLE_DIRECTORY,
    inject: [PrismaService],
    useFactory: (prisma: PrismaService) => new CrmPeopleDirectoryAdapter(prisma),
  },

  /*
   * A CRM change reaches the other apps' open screens (#252): relayed as each
   * app's own event, found late (`crm/change-listener.ts`) — the POS imports
   * this module, so this module cannot import the POS's.
   */
  changeListenerProvider: {
    provide: CRM_CHANGE_LISTENER,
    inject: [ModuleRef],
    useFactory: (moduleRef: ModuleRef) => new CrmToAppsChangeListener(moduleRef),
  },

  /*
   * Merging duplicates (#256): each app moves its links from the merged
   * contact to the kept one — found late (`crm/relinkers.ts`), for the same
   * reason as the listener above. Without it, only the CRM's part of a merge.
   */
  relinkersProvider: {
    provide: CRM_RELINKERS,
    inject: [ModuleRef],
    useFactory: (moduleRef: ModuleRef) => crmRelinkers(moduleRef),
  },

  /*
   * The account link (#284): the organization's members and whether a linked
   * account still is one (`crm/member-directory.ts`), and the member told when
   * linked or unlinked. Without the directory nobody can be linked.
   */
  memberDirectoryProvider: {
    provide: CRM_MEMBER_DIRECTORY,
    inject: [PrismaService],
    useFactory: (prisma: PrismaService) => new CrmMemberDirectoryAdapter(prisma),
  },
  // ⚠ THE SAME notification module object as tasks and files import: a second would build a disconnected sender.
  imports: [NOTIFICATION_SERVER_MODULE.nestModule],
  notifierProvider: {
    provide: CRM_NOTIFIER,
    inject: [NotificationSender],
    useFactory: (sender: NotificationSender) => new CrmNotifierAdapter(sender),
  },

  resolveActorId: (request: unknown) => resolvePrincipal(request)?.userId,

  // ⚠ THE SAME ENGINE every module publishes into; a second one is a silent address book.
  pubsubProvider: { provide: CRM_PUBSUB, useValue: realtimePubSub() },
});

/**
 * The point of sale — a workspace sub-app. Its ports read other modules'
 * tables: grants (costs in an answer, fixed discounts kept on an edit) and
 * names for "by staff". The adapters are in ./pos/.
 *
 * HOISTED out of `SERVER_MODULES`, as notifications are, because the books
 * import this same Nest module object to read the POS's takings
 * (`PosReportService`): Nest dedupes by reference, and a second
 * `posServerModule()` would be a second POS.
 */
const POS_SERVER_MODULE: ServerModuleDescriptor = posServerModule({
  prismaProvider: posPrismaProvider,
  prismaWriteProvider: posWritePrismaProvider,

  // The `pos:items` cap from the plan. Omitted, the module holds its declared default.
  limitCheckerProvider: { provide: POS_LIMIT_CHECKER, useExisting: PermissionsLimitChecker },

  // ⚠ Without it, costs are never shown and fixed discounts drop on every edit — fail closed.
  accessCheckProvider: {
    provide: POS_ACCESS_CHECK,
    inject: [PermissionsService],
    useFactory: (permissions: PermissionsService) => new PosKeyAccess(permissions),
  },
  // Without it, reports name nobody.
  memberDirectoryProvider: {
    provide: POS_MEMBER_DIRECTORY,
    inject: [PrismaService],
    useFactory: (prisma: PrismaService) => new PosMemberDirectoryAdapter(prisma),
  },
  // The workspace's zone: which day a sale belongs to. Without it, every store runs on Asia/Manila.
  workspaceTimeZoneProvider: {
    provide: POS_WORKSPACE_TIME_ZONE,
    inject: [PrismaService],
    useFactory: (prisma: PrismaService) => new PosWorkspaceTimeZoneAdapter(prisma),
  },

  /*
   * Stock: each line that left the store or came back, told after its commit,
   * and the till's "3 left". ⚠ Through a bridge that finds stock's intake
   * late (`stock/pos-stock-bridge.ts`): stock imports this module, so this
   * module cannot import stock's. Without them the store counts no stock.
   */
  stockEventsProvider: {
    provide: POS_STOCK_EVENTS,
    inject: [ModuleRef],
    useFactory: (moduleRef: ModuleRef) => new PosStockBridge(moduleRef),
  },
  stockLevelsProvider: {
    provide: POS_STOCK_LEVELS,
    inject: [ModuleRef],
    useFactory: (moduleRef: ModuleRef) => new PosStockBridge(moduleRef),
  },

  /*
   * The till's customers are the organization's CRM contacts (#252), read
   * through the CRM's own directory (`crm/contact-directory.ts`). ⚠ The CRM's
   * module instance, imported: Nest dedupes by reference, so this is the one
   * CRM. Without it, walk-ins only.
   */
  imports: [CRM_SERVER_MODULE.nestModule],
  contactDirectoryProvider: {
    provide: POS_CONTACT_DIRECTORY,
    inject: [CrmDirectoryService],
    useFactory: (crm: CrmDirectoryService) => new CrmContactDirectory(crm),
  },

  resolveActorId: (request: unknown) => resolvePrincipal(request)?.userId,

  // ⚠ THE SAME ENGINE every module publishes into; a second one is a silent till.
  pubsubProvider: { provide: POS_PUBSUB, useValue: realtimePubSub() },
});

/*
 * The books — a workspace sub-app: cash on hand, investors, profit shares and
 * loans. Its ports read other modules' tables (grants, names, the
 * workspace's zone) and the POS's takings. The adapters are in ./books/.
 *
 * HOISTED, as the POS is, because payroll imports this same Nest module object
 * to record paid runs (`BooksEntryService`, #288): a second
 * `booksServerModule()` would be a second set of books.
 */
const BOOKS_SERVER_MODULE: ServerModuleDescriptor = booksServerModule({
  prismaProvider: booksPrismaProvider,
  prismaWriteProvider: booksWritePrismaProvider,

  // ⚠ Without it, nobody may void an investor's entry — fail closed.
  accessCheckProvider: {
    provide: BOOKS_ACCESS_CHECK,
    inject: [PermissionsService],
    useFactory: (permissions: PermissionsService) => new BooksKeyAccess(permissions),
  },
  // Without it, the ledger names nobody.
  memberDirectoryProvider: {
    provide: BOOKS_MEMBER_DIRECTORY,
    inject: [PrismaService],
    useFactory: (prisma: PrismaService) => new BooksMemberDirectoryAdapter(prisma),
  },
  // The workspace's zone: which day "today" is. Without it, every workspace runs on Asia/Manila.
  workspaceTimeZoneProvider: {
    provide: BOOKS_WORKSPACE_TIME_ZONE,
    inject: [PrismaService],
    useFactory: (prisma: PrismaService) => new BooksWorkspaceTimeZoneAdapter(prisma),
  },

  /*
   * ⚠ THE POS'S OWN MODULE INSTANCE, imported so its `PosReportService` can be
   * injected: the same descriptor object that is in this list, never a second
   * `posServerModule()` — that would build a second POS with its own
   * resolvers, and the schema would refuse the duplicate types at boot.
   * Without it, the books have no point of sale and sales are entered by hand.
   */
  imports: [POS_SERVER_MODULE.nestModule, CRM_SERVER_MODULE.nestModule],
  salesSourceProvider: {
    provide: BOOKS_SALES_SOURCE,
    inject: [PosReportService],
    useFactory: (reports: PosReportService) => new BooksPosSalesSource(reports),
  },
  /*
   * Investors and borrowers are the organization's CRM contacts (#253),
   * read through the CRM's own directory (`crm/contact-directory.ts`) from
   * its one module instance, imported above. Without it, nobody new can be
   * picked, and names show as they were saved.
   */
  contactDirectoryProvider: {
    provide: BOOKS_CONTACT_DIRECTORY,
    inject: [CrmDirectoryService],
    useFactory: (crm: CrmDirectoryService) => new CrmContactDirectory(crm),
  },

  resolveActorId: (request: unknown) => resolvePrincipal(request)?.userId,

  // ⚠ THE SAME ENGINE every module publishes into; a second one is a silent ledger.
  pubsubProvider: { provide: BOOKS_PUBSUB, useValue: realtimePubSub() },
});

/**
 * The printing side — the computers paired to print for a workspace, the
 * printers they report, and the relay a print job's file crosses on its way
 * to one (PRINT-STUDIO-PLAN §10). ⚠ The relay is in this process's memory:
 * one instance (PLAN §12.114).
 *
 * HOISTED like the queue's, and for the same reason: the GraphQL options need
 * the SAME dynamic module object, to resolve `PrintAgentService` for the
 * socket handshake — see `admitAnonymous` there.
 */
const PRINT_SERVER_MODULE: ServerModuleDescriptor = printServerModule({
  prismaProvider: printPrismaProvider,
  prismaWriteProvider: printWritePrismaProvider,

  // The cap on paired computers, from the plan. Omitted, the module holds its declared default.
  limitCheckerProvider: { provide: PRINT_LIMIT_CHECKER, useExisting: PermissionsLimitChecker },

  resolveActorId: (request: unknown) => resolvePrincipal(request)?.userId,
});

/**
 * Every module EXCEPT the background runner, which is appended below because
 * it is handed the processes these declare.
 */
const DECLARING_MODULES: readonly ServerModuleDescriptor[] = [
  /*
   * Three things, and every one of them is genuinely this app's:
   *   - which Prisma client the module writes through
   *   - how a reset link actually reaches a person
   *   - where a failed sign-in gets recorded
   *
   * The secret, the issuer/audience and the three TTLs are read by the module
   * from the environment it documents (AUTH_JWT_SECRET and friends). Passing
   * them here would only move the same values through an extra hop — and a
   * missing secret still fails at BOOT, in resolveAuthOptions, rather than at
   * the first sign-in of the day.
   */
  authServerModule({
    prismaProvider: authPrismaProvider,
    // Who may change whose account (#175): never one with platform rights the actor lacks.
    adminTargetCheckProvider: {
      provide: AUTH_ADMIN_TARGET_CHECK,
      inject: [PermissionsService],
      useFactory: (permissions: PermissionsService) => createAdminTargetCheck(permissions),
    },
    sendPasswordResetEmail,
    sendMfaEmailCode,

    /*
     * Passed EXPLICITLY, for the reason `mfaIssuerLabel` is below: the
     * redirect URI's fallback to FRONTEND_URL happens in this app's zod schema,
     * and a zod default never reaches `process.env` for the module to read.
     * Absent — no client id — Google sign-in is off.
     */
    ...(env.AUTH_GOOGLE_CLIENT_ID && env.AUTH_GOOGLE_CLIENT_SECRET
      ? {
          google: {
            clientId: env.AUTH_GOOGLE_CLIENT_ID,
            clientSecret: env.AUTH_GOOGLE_CLIENT_SECRET,
            redirectUri: env.AUTH_GOOGLE_REDIRECT_URI,
          },
        }
      : {}),

    /*
     * THE SAME FUNCTION the permissions module is given below.
     *
     * Authentication and authorisation must agree about who is calling, and
     * two ways of finding the request is two chances for them not to. It is
     * what lets one JwtAuthGuard cover REST, GraphQL and — once subscriptions
     * land — the socket handshake.
     */
    getRequest: requestFromContext,

    /*
     * Passed EXPLICITLY, not left to the module's own AUTH_MFA_ISSUER_LABEL
     * lookup. The fallback to APP_NAME happens in this app's zod schema, and
     * a zod default never reaches `process.env` — so leaving the module to
     * read the variable itself would give it nothing and it would fall back
     * to the token issuer, `kwtech-web-server`, which is what people would
     * then see in their authenticator app.
     */
    mfaIssuerLabel: env.AUTH_MFA_ISSUER_LABEL,
    onAuthFailure: (event) => {
      // The endpoint tells the caller nothing; an operator still needs to
      // tell an unknown address from a locked account. This is where that
      // difference goes — at warn, so a spike of `wrong_password` is
      // alertable without every signed-out page load being noise.
      authFailures.warn(JSON.stringify(event));
    },
  }),

  permissionsServerModule({
    apiPrefix: '/api/v1',

    /*
     * The role every new account gets when its invitation named none.
     *
     * Named HERE because this app seeds the roles — `seed/app-roles.ts` defines
     * `normal-user` and the module has never heard of it, which is the whole
     * reason this is configuration rather than a constant over there.
     *
     * It matters because the permission model is additive: an account with no
     * app-level role holds NOTHING, since the seeded organization roles carry
     * no features either, and it lands on a settings page whose Save button is
     * hidden. That is not hypothetical — an account created by an organization
     * invitation was in exactly that state.
     *
     * `normal-user` is the smallest thing that is still an answer: the three
     * `account:*` keys, which is managing your own profile and nothing else.
     */
    defaultAppRoleKey: NORMAL_USER_KEY,

    /*
     * How an invitation link reaches the person invited — the app's job, for
     * the same reason `sendPasswordResetEmail` is, one module over. The module
     * mints and hashes the token and hands the raw value to this once; it has
     * no email transport and knows nothing about the frontend route the link
     * points at.
     *
     * REQUIRED rather than optional: without it `inviteMember` refuses before
     * writing anything, which beats a pending invitation nobody can ever
     * accept.
     */
    sendInvitationEmail,

    /*
     * The pub/sub engine, which is a DEPLOYMENT fact rather than a module one —
     * so the app supplies it, and every module that publishes takes the same
     * instance from the same place.
     *
     * ⚠ `new PubSub()` used to be written inline here. That was correct for
     * exactly as long as one module published: the next one would have
     * constructed a second engine, and two engines in one process do not see
     * each other's publishes — a subscriber on B waits forever for an event
     * sent on A, with no error. `realtimePubSub()` is the single instance, and
     * it is also where single-replica is ENFORCED rather than assumed
     * (PLAN §12.28). The module depends only on the structural
     * `PermissionsPubSub`, so the eventual swap to Redis changes nothing here
     * or in any resolver (PLAN §7).
     */
    pubsubProvider: { provide: PERMISSIONS_PUBSUB, useValue: realtimePubSub() },

    /*
     * An archive tells billing, inside the archive's own transaction: billing
     * closes the pending requests naming the plan and credits the paid days
     * its organizations lose (#112, D12b). Unbound, an archive would cut
     * access and credit nobody. The hook looks billing's service up at call
     * time; see ./platform-billing/plan-archive.ts for the cycle it avoids.
     */
    planArchiveHookProvider: { provide: PERMISSIONS_PLAN_ARCHIVE_HOOK, useClass: PlanArchiveToBilling },

    /*
     * The admin screens' subscription writes, each with its required reason,
     * recorded by billing as an adjustment with no payment, inside the write's
     * transaction (#114, D5): nothing writes a subscription without a billing
     * record. Unbound, the reason would be asked for and kept nowhere.
     */
    subscriptionAuditProvider: { provide: PERMISSIONS_SUBSCRIPTION_AUDIT, useClass: SubscriptionAuditToBilling },

    /*
     * EVERY module's features, not just this module's own.
     *
     * The same composed list the seeder writes to `perm_feature`, so what a
     * role may be GIVEN and what exists in the table are the same set by
     * construction. Without it the module validates against its own registry
     * alone, and `module-auth`'s three `account:*` keys — registered, granted,
     * undeprecated — are refused as "not in the registry" by every role write.
     *
     * Composed here because neither module may import the other (PLAN §9).
     * Same seam as `resolvePrincipal`.
     */
    featureRegistry: ALL_FEATURES,

    /*
     * The same composition, for caps. One module declares them today; the
     * reason it is composed anyway is that the failure when a second one does
     * is invisible — an uncomposed key is dropped out of the resolved map
     * before any check sees it, so the cap reads as "no limit" while the
     * operator's number sits in the database looking enforced.
     */
    limitRegistry: ALL_LIMITS,

    /*
     * ⚠ BILLING'S ORGANIZATION KEYS SKIP THE PLAN FILTER (D13, #92): an
     * expired or brand-new organization must still reach the page that renews
     * it. Roles still decide who holds them. Checked at boot: an exemption
     * naming a key that is not organization level fails it.
     */
    planExemptFeatures: PLATFORM_BILLING_ORGANIZATION_KEYS,

    /*
     * ⚠ THE THIRD COMPOSED REGISTRY, and the quietest one to get wrong.
     *
     * The defaults SCREEN lists this, so a default nobody composed has no row
     * to set — and `setDefault` looks a key up in it, so a contributed key is
     * refused as "not a default this build has" while the screen is showing a
     * control for it. Both halves have to read the same catalogue.
     */
    defaultRegistry: ALL_DEFAULTS,

    /*
     * ⚠ And the section HEADINGS, which is the half that decides whether a
     * contributed default is REACHABLE. The screen groups by moment, so a
     * default at a moment nobody named lands in an unnamed section at the
     * bottom — and before these were contributable at all, it landed nowhere
     * and did not render.
     */
    defaultMomentRegistry: ALL_DEFAULT_MOMENTS,

    /*
     * How the guard finds the request, on EITHER transport.
     *
     * `context.switchToHttp()` returns an empty shell for a GraphQL call, so
     * without this the FeatureGuard would resolve nobody on every GraphQL
     * field and refuse everyone. One guard, two transports, one seam.
     */
    getRequest: requestFromContext,
    /*
     * The other half of the seam, and the line the whole `/organizations/*`
     * area rests on (PLAN §12.13).
     *
     * `getRequest` says who is calling; this says WHERE. A resolver has no
     * path, so without it the guard falls back to parsing `/api/v1/graphql`
     * and resolves app level with no organization — and every
     * ORGANIZATION-LEVEL key then grants nothing, for everyone, silently.
     * `@RequireScope` had been written and tested and could not work until
     * this existed.
     */
    getArgs: argsFromContext,
    prismaProvider: permissionsPrismaProvider,
    prismaWriteProvider: permissionsWritePrismaProvider,

    /**
     * THE SEAM — see ./auth/resolve-principal.ts, where it is documented and
     * tested. Kept out of the decorator because an inline arrow there is the
     * one thing in the app that most deserves a test and least admits one.
     */
    resolvePrincipal,
  }),

  CHAT_SERVER_MODULE,

  QUEUE_SERVER_MODULE,

  /*
   * Notes — a workspace sub-app. Every port reads another module's tables:
   * grants for `note:manage_all`, `auth_user` for names. The adapters are in
   * ./note/.
   */
  noteServerModule({
    prismaProvider: notePrismaProvider,
    prismaWriteProvider: noteWritePrismaProvider,

    // The per-person cap from the plan. Omitted, the module holds its declared default.
    limitCheckerProvider: { provide: NOTE_LIMIT_CHECKER, useExisting: PermissionsLimitChecker },

    // ⚠ Without it, nobody may bin somebody else's shared note — fail closed.
    accessCheckProvider: {
      provide: NOTE_ACCESS_CHECK,
      inject: [PermissionsService],
      useFactory: (permissions: PermissionsService) => new NoteManageAllAccess(permissions),
    },
    authorDirectoryProvider: {
      provide: NOTE_AUTHOR_DIRECTORY,
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) => new NoteAuthorDirectoryAdapter(prisma),
    },

    resolveActorId: (request: unknown) => resolvePrincipal(request)?.userId,

    // ⚠ THE SAME ENGINE every module publishes into; a second one is a silent index.
    pubsubProvider: { provide: NOTE_PUBSUB, useValue: realtimePubSub() },
  }),

  /*
   * The print studio — a workspace sub-app. Layouts, calibration profiles and
   * a print history; photos and results never reach this server. Its ports
   * read another module's tables: grants for `studio:manage_all`, `auth_user`
   * for names. The adapters are in ./studio/.
   */
  studioServerModule({
    prismaProvider: studioPrismaProvider,
    prismaWriteProvider: studioWritePrismaProvider,

    // The per-person cap from the plan. Omitted, the module holds its declared default.
    limitCheckerProvider: { provide: STUDIO_LIMIT_CHECKER, useExisting: PermissionsLimitChecker },

    // ⚠ Without it, nobody may change somebody else's shared layout or read everybody's history — fail closed.
    accessCheckProvider: {
      provide: STUDIO_ACCESS_CHECK,
      inject: [PermissionsService],
      useFactory: (permissions: PermissionsService) => new StudioManageAllAccess(permissions),
    },
    memberDirectoryProvider: {
      provide: STUDIO_MEMBER_DIRECTORY,
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) => new StudioMemberDirectoryAdapter(prisma),
    },

    resolveActorId: (request: unknown) => resolvePrincipal(request)?.userId,
  }),

  PRINT_SERVER_MODULE,

  NOTIFICATION_SERVER_MODULE,

  /*
   * Task boards — a workspace sub-app, and the first module to TELL people
   * things through `module-notification`, and the first to declare a
   * BACKGROUND PROCESS (`task.due_today`, run by the runner below). Every port reads another module's
   * tables: grants for `task:assign` / `task:manage_all`, membership and names
   * for assigning, the sender for notices. The adapters are in ./task/.
   */
  taskServerModule({
    prismaProvider: taskPrismaProvider,
    prismaWriteProvider: taskWritePrismaProvider,

    // The per-person caps from the plan. Omitted, the module holds its declared defaults.
    limitCheckerProvider: { provide: TASK_LIMIT_CHECKER, useExisting: PermissionsLimitChecker },

    // ⚠ Without it, nobody may assign anybody else or delete somebody else's work — fail closed.
    accessCheckProvider: {
      provide: TASK_ACCESS_CHECK,
      inject: [PermissionsService],
      useFactory: (permissions: PermissionsService) => new TaskKeyAccess(permissions),
    },
    // ⚠ Without it, people can assign only themselves, and no board is ever orphaned.
    memberDirectoryProvider: {
      provide: TASK_MEMBER_DIRECTORY,
      inject: [PermissionsService, PrismaService],
      useFactory: (permissions: PermissionsService, prisma: PrismaService) =>
        new TaskMemberDirectoryAdapter(permissions, prisma),
    },

    /*
     * ⚠ THE SAME notification module object, imported so `NotificationSender`
     * can be injected: Nest dedupes by reference, and a second
     * `notificationServerModule()` would build a second, disconnected sender.
     */
    imports: [NOTIFICATION_SERVER_MODULE.nestModule],
    notifierProvider: {
      provide: TASK_NOTIFIER,
      inject: [NotificationSender],
      useFactory: (sender: NotificationSender) => new TaskNotifierAdapter(sender),
    },

    resolveActorId: (request: unknown) => resolvePrincipal(request)?.userId,

    // ⚠ THE SAME ENGINE every module publishes into; a second one is a silent board.
    pubsubProvider: { provide: TASK_PUBSUB, useValue: realtimePubSub() },
  }),

  /*
   * Files — a workspace sub-app (issue #138): upload a file, share it, download
   * it; the nightly `file.cleanup` process deletes what is older than the
   * workspace keeps. The bytes are in a folder (FILES_DIR) until a blob server
   * replaces the store; nothing else changes then. The adapters are in ./file/.
   */
  fileServerModule({
    prismaProvider: filePrismaProvider,
    prismaWriteProvider: fileWritePrismaProvider,

    // ⚠ Without it, every upload and download is refused "not set up".
    storeProvider: { provide: FILE_STORE, useFactory: () => createFolderFileStore(env.FILES_DIR) },

    // The size caps from the plan. Omitted, the module holds its declared defaults.
    limitCheckerProvider: { provide: FILE_LIMIT_CHECKER, useExisting: PermissionsLimitChecker },

    // ⚠ Without it, a file is private or the workspace's: nobody can be chosen by name.
    memberDirectoryProvider: {
      provide: FILE_MEMBER_DIRECTORY,
      inject: [PermissionsService, PrismaService],
      useFactory: (permissions: PermissionsService, prisma: PrismaService) =>
        new FileMemberDirectoryAdapter(permissions, prisma),
    },

    // ⚠ THE SAME notification module object as tasks import: a second would build a disconnected sender.
    imports: [NOTIFICATION_SERVER_MODULE.nestModule],
    notifierProvider: {
      provide: FILE_NOTIFIER,
      inject: [NotificationSender],
      useFactory: (sender: NotificationSender) => new FileNotifierAdapter(sender),
    },

    resolveActorId: (request: unknown) => resolvePrincipal(request)?.userId,

    // ⚠ THE SAME ENGINE every module publishes into; a second one is a silent list.
    pubsubProvider: { provide: FILE_PUBSUB, useValue: realtimePubSub() },
  }),

  CRM_SERVER_MODULE,
  POS_SERVER_MODULE,

  BOOKS_SERVER_MODULE,

  /*
   * Payroll — a workspace sub-app (#283, #286): employees who are CRM
   * contacts, paid by salary, day or hour, weekly, twice a month or monthly,
   * in runs drafted, finalized, reopened, voided or corrected. Its ports read
   * the CRM (people, and who each contact is), names and the workspace's
   * zone. The adapters are in ./payroll/.
   */
  payrollServerModule({
    prismaWriteProvider: payrollWritePrismaProvider,

    // The `payroll:employees` cap from the plan. Omitted, the module holds its declared default.
    limitCheckerProvider: { provide: PAYROLL_LIMIT_CHECKER, useExisting: PermissionsLimitChecker },
    // Without it, a run's history names nobody.
    memberDirectoryProvider: {
      provide: PAYROLL_MEMBER_DIRECTORY,
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) => new PayrollMemberDirectoryAdapter(prisma),
    },
    // The workspace's zone: which pay period "today" is in. Without it, Asia/Manila.
    workspaceTimeZoneProvider: {
      provide: PAYROLL_WORKSPACE_TIME_ZONE,
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) => new PayrollWorkspaceTimeZoneAdapter(prisma),
    },

    /*
     * ⚠ THE CRM'S OWN MODULE INSTANCE, imported so its directory can be
     * injected — never a second `crmServerModule()`. Employees are its
     * contacts, and who each contact IS comes from its account link (#284).
     * Without the people port, no run can be finalized (fail closed).
     */
    imports: [CRM_SERVER_MODULE.nestModule, BOOKS_SERVER_MODULE.nestModule, NOTIFICATION_SERVER_MODULE.nestModule],
    contactDirectoryProvider: {
      provide: PAYROLL_CONTACT_DIRECTORY,
      inject: [CrmDirectoryService],
      useFactory: (crm: CrmDirectoryService) => new CrmContactDirectory(crm),
    },
    peopleProvider: {
      provide: PAYROLL_PEOPLE,
      inject: [CrmDirectoryService],
      useFactory: (crm: CrmDirectoryService) => new PayrollPeopleAdapter(crm),
    },
    /*
     * A paid run goes into the books (#288) as one `payroll` entry, through
     * the books' own service from their one module instance, imported above.
     * Without it, runs are paid and read "Books not connected".
     */
    booksLedgerProvider: {
      provide: PAYROLL_BOOKS_LEDGER,
      inject: [BooksEntryService],
      useFactory: (books: BooksEntryService) => new PayrollBooksLedgerAdapter(books),
    },
    // Workspace names on My payslips (#289), across the organization.
    workspaceDirectoryProvider: {
      provide: PAYROLL_WORKSPACE_DIRECTORY,
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) => new PayrollWorkspaceDirectoryAdapter(prisma),
    },
    // "Your payslip is ready" when a run is paid (#289) — never the amount.
    notifierProvider: {
      provide: PAYROLL_NOTIFIER,
      inject: [NotificationSender],
      useFactory: (sender: NotificationSender) => new PayrollNotifierAdapter(sender),
    },

    resolveActorId: (request: unknown) => resolvePrincipal(request)?.userId,

    // ⚠ THE SAME ENGINE every module publishes into.
    pubsubProvider: { provide: PAYROLL_PUBSUB, useValue: realtimePubSub() },
  }),

  /*
   * Stock — a workspace sub-app: what the store counts, goods and materials,
   * what each product uses up, deliveries, waste and stock takes
   * (INVENTORY-PLAN). Its ports read names and the POS's items and feed, and
   * tell the till when stock moved. The adapters are in ./stock/. It declares
   * a BACKGROUND PROCESS too (`stock.catch_up`, run by the runner below).
   */
  stockServerModule({
    prismaProvider: stockPrismaProvider,
    prismaWriteProvider: stockWritePrismaProvider,

    // The `stock:items` cap from the plan. Omitted, the module holds its declared default.
    limitCheckerProvider: { provide: STOCK_LIMIT_CHECKER, useExisting: PermissionsLimitChecker },
    // Without it, the history names nobody.
    memberDirectoryProvider: {
      provide: STOCK_MEMBER_DIRECTORY,
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) => new StockMemberDirectoryAdapter(prisma),
    },

    /*
     * ⚠ THE POS'S OWN MODULE INSTANCE, imported so its services can be injected —
     * the same descriptor object that is in this list, never a second
     * `posServerModule()`, as the books do. Without the catalogue no list can be
     * hung on a product; without the feed a lost push is never caught up;
     * without the listener the till re-reads its counts only on its own.
     */
    imports: [POS_SERVER_MODULE.nestModule, CRM_SERVER_MODULE.nestModule],
    sourceCatalogueProvider: {
      provide: STOCK_SOURCE_CATALOGUE,
      inject: [PosStockService],
      useFactory: (pos: PosStockService) => new StockPosSource(pos),
    },
    saleFeedProvider: {
      provide: STOCK_SALE_FEED,
      inject: [PosStockService],
      useFactory: (pos: PosStockService) => new StockPosSource(pos),
    },
    /*
     * A delivery's supplier is a CRM contact (#255), through the CRM's own
     * directory from its one module instance (imported below). Without it,
     * suppliers are typed in.
     */
    supplierDirectoryProvider: {
      provide: STOCK_SUPPLIER_DIRECTORY,
      inject: [CrmDirectoryService],
      useFactory: (crm: CrmDirectoryService) => new CrmContactDirectory(crm),
    },
    changeListenerProvider: {
      provide: STOCK_CHANGE_LISTENER,
      inject: [PosEventPublisher],
      useFactory: (events: PosEventPublisher) => new StockToPosChangeListener(events),
    },

    resolveActorId: (request: unknown) => resolvePrincipal(request)?.userId,

    // ⚠ THE SAME ENGINE every module publishes into; a second one is a silent stockroom.
    pubsubProvider: { provide: STOCK_PUBSUB, useValue: realtimePubSub() },
  }),

  /*
   * Booking — a workspace sub-app: services, the staff, places and equipment
   * that perform them, opening hours and the day's reservations. Its ports read
   * other modules' tables (the workspace's zone, who works the desk, names) and
   * the sender for notices; it declares a BACKGROUND PROCESS too
   * (`booking.upcoming_sessions`, run by the runner below). The adapters are in
   * ./booking/.
   */
  bookingServerModule({
    prismaProvider: bookingPrismaProvider,
    prismaWriteProvider: bookingWritePrismaProvider,

    // The `booking:resources` cap from the plan. Omitted, the module holds its declared default.
    limitCheckerProvider: { provide: BOOKING_LIMIT_CHECKER, useExisting: PermissionsLimitChecker },

    // The workspace's zone: what 9:00 means there. Without it, every shop opens on Asia/Manila time.
    workspaceTimeZoneProvider: {
      provide: BOOKING_WORKSPACE_TIME_ZONE,
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) => new BookingWorkspaceTimeZoneAdapter(prisma),
    },
    // ⚠ Without it, nobody has a name, no member can be linked to a resource, and no reminder reaches anyone.
    memberDirectoryProvider: {
      provide: BOOKING_MEMBER_DIRECTORY,
      inject: [PermissionsService, PrismaService],
      useFactory: (permissions: PermissionsService, prisma: PrismaService) =>
        new BookingMemberDirectoryAdapter(permissions, prisma),
    },

    /*
     * ⚠ THE SAME notification module object, imported so `NotificationSender`
     * can be injected — as tasks do, and for the same reason: a second
     * `notificationServerModule()` would build a second, disconnected sender.
     */
    imports: [NOTIFICATION_SERVER_MODULE.nestModule, CRM_SERVER_MODULE.nestModule],
    notifierProvider: {
      provide: BOOKING_NOTIFIER,
      inject: [NotificationSender],
      useFactory: (sender: NotificationSender) => new BookingNotifierAdapter(sender),
    },
    /*
     * Staff bookings' customers are the organization's CRM contacts (#254),
     * through the CRM's own directory from its one module instance, imported
     * above. ⚠ Staff only: the public resolver never reaches it. Without it,
     * customers are typed in.
     */
    customerDirectoryProvider: {
      provide: BOOKING_CUSTOMER_DIRECTORY,
      inject: [CrmDirectoryService],
      useFactory: (crm: CrmDirectoryService) => new CrmContactDirectory(crm),
    },

    resolveActorId: (request: unknown) => resolvePrincipal(request)?.userId,

    // ⚠ THE SAME ENGINE every module publishes into; a second one is a silent day list.
    pubsubProvider: { provide: BOOKING_PUBSUB, useValue: realtimePubSub() },
  }),

  /*
   * The workspace's Apps page: saved layouts, nothing else. No ports — the
   * guard has already answered who is asking and whether they are a member.
   */
  appHubServerModule({
    prismaProvider: appHubPrismaProvider,
    resolveActorId: (request: unknown) => resolvePrincipal(request)?.userId,
  }),

  /*
   * Database → Backups (issue #2), and the daily 9 PM backup. Files in
   * BACKUP_DIR, nothing in the database; the audit trail is the log. Its
   * `BackupMaintenanceGuard` is this app's FIRST global guard (below).
   */
  backupServerModule({
    resolveActorId: (request: unknown) => resolvePrincipal(request)?.userId,
    // Passed explicitly: the defaults live in this app's zod schema, which never reaches `process.env`.
    timeZone: env.BACKUP_TIME_ZONE ?? DEFAULT_TIME_ZONE,
    keep: env.BACKUP_KEEP,
    storeProvider: { provide: BACKUP_STORE, useFactory: () => createBackupStore(env) },
    // The restore's step-up: module-auth checks the password, as for adding a second factor.
    passwordCheckProvider: {
      provide: BACKUP_PASSWORD_CHECK,
      inject: [AuthService],
      useFactory: (auth: AuthService) => (userId: string, password: string) => auth.confirmPassword(userId, password),
    },
    // After a restore: every account signed out, every earlier access token refused (module-auth).
    endSessionsProvider: {
      provide: BACKUP_END_SESSIONS,
      inject: [AuthAdminService],
      useFactory: (admin: AuthAdminService) => () => admin.endEverySession(),
    },
  }),

  /*
   * Server → Local Network (#66): the shop's local certificate and the address
   * phones open. ⚠ Composed whatever LOCAL_NETWORK says, so the schema (and
   * the committed schema.graphql) is the same on every machine; off, its one
   * query answers `off` and reads nothing (#84). This app knows the path and
   * the address; the module knows neither. Only root.crt is named, never its
   * folder, which holds the authority's private keys.
   */
  localNetworkServerModule({
    enabled: env.LOCAL_NETWORK === 'on',
    certificatePath: env.LOCAL_NETWORK_CERTIFICATE_PATH ?? LOCAL_NETWORK_CERTIFICATE_PATH,
    origin: env.LOCAL_NETWORK_ORIGIN,
    publishedOrigin: env.FRONTEND_URL,
    resolveActorId: (request: unknown) => resolvePrincipal(request)?.userId,
  }),

  /*
   * Platform billing (#88, #93): an organization requests a plan, pays
   * outside the app, and platform staff approve it. Every port reads
   * permissions' tables, so the app answers; the adapters are in
   * ./platform-billing/.
   */
  platformBillingServerModule({
    prismaProvider: platformBillingPrismaProvider,
    prismaWriteProvider: platformBillingWritePrismaProvider,

    /*
     * ⚠ REQUIRED, and the shared transaction: the adapter hands billing's own
     * transaction to PermissionsWriteService, so an approval's subscription
     * and its receipt commit together (subscriptions.ts, `sharedTransaction`).
     */
    subscriptionsProvider: {
      provide: PLATFORM_BILLING_SUBSCRIPTIONS,
      inject: [PrismaService, PermissionsWriteService],
      useFactory: (prisma: PrismaService, permissions: PermissionsWriteService) =>
        new PlatformBillingSubscriptionsAdapter(prisma, permissions),
    },
    // ⚠ REQUIRED: the plans, and the caps a downgrade is checked against (D6).
    plansProvider: {
      provide: PLATFORM_BILLING_PLANS,
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) => new PlatformBillingPlansAdapter(prisma),
    },
    // Unbound, every approver would be flagged as a member (D15).
    peopleProvider: {
      provide: PLATFORM_BILLING_PEOPLE,
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) => new PlatformBillingPeopleAdapter(prisma),
    },

    /*
     * Reminders, the approvers' digest and the request notices, spoken by
     * module-notification (#95). Unbound, the daily check would tell nobody,
     * and nobody would hear a request was approved.
     */
    imports: [NOTIFICATION_SERVER_MODULE.nestModule],
    notifierProvider: {
      provide: PLATFORM_BILLING_NOTIFIER,
      inject: [PrismaService, NotificationSender],
      useFactory: (prisma: PrismaService, sender: NotificationSender) =>
        new PlatformBillingNotifierAdapter(prisma, sender),
    },

    resolveActorId: (request: unknown) => resolvePrincipal(request)?.userId,
  }),
];

/**
 * EVERY MODULE THIS SERVER COMPOSES: the ones above, and the background runner.
 *
 * `module-jobs` is CORE, not a feature (JOBS-PLAN D9): it runs the processes of
 * whichever modules are listed above, and with none it boots and runs nothing.
 * So it is LAST and built from the rest — `composeProcesses` reads each
 * descriptor's `processes`, and adopting a module that declares one changes
 * nothing here.
 *
 * It runs INSIDE this server (the operator's decision, 2026-10-05; JOBS-PLAN
 * §8). Moving it to a worker is `JOBS_RUNNER=off` here and the same modules
 * booted there: the queue and its locks are in Postgres, not in this process.
 */
const SERVER_MODULES: readonly ServerModuleDescriptor[] = [
  ...DECLARING_MODULES,

  jobsServerModule({
    // The read client is the admin page's; the runner itself only writes.
    prismaProvider: jobsPrismaProvider,
    prismaWriteProvider: jobsWritePrismaProvider,

    /*
     * ⚠ Composed from the descriptors ABOVE, handlers and all. The same
     * declarations, without handlers, are composed in `seed/registry.ts` for
     * `db:sync`; a process missing there has no row and is never run.
     */
    processes: composeProcesses(DECLARING_MODULES),

    /*
     * ⚠ Without it, a process serving a feature reaches NO workspace — fail
     * closed. Plans are permissions' tables, so the app answers which
     * workspaces an organization's plan entitles. See ./jobs/.
     */
    entitledWorkspacesProvider: {
      provide: JOBS_ENTITLED_WORKSPACES,
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) => new JobsEntitledWorkspacesAdapter(prisma),
    },
    // Every organization, for a process that reaches them all, gated by no plan (#94).
    organizationsProvider: {
      provide: JOBS_ORGANIZATIONS,
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) => new JobsOrganizationsAdapter(prisma),
    },

    /*
     * Names for "paused by", "forced by" and "set by" on the admin page, from
     * `auth_user`. Unbound, the page would say "an administrator" throughout.
     * See ./jobs/actor-directory.ts.
     */
    actorDirectoryProvider: {
      provide: JOBS_ACTOR_DIRECTORY,
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) => new JobsActorDirectoryAdapter(prisma),
    },

    // Who pressed Pause or Run now: the principal the app's guard proved.
    resolveActorId: (request: unknown) => resolvePrincipal(request)?.userId,

    // Passed explicitly: the default lives in this app's zod schema, which never reaches `process.env`.
    runner: env.JOBS_RUNNER === 'on',
  }),
];

/**
 * Mounts any module that asked for a prefix, via Nest's RouterModule.
 *
 * Empty today — `AuthController` is `@Controller('auth')` under a global
 * `/api/v1`, and the permissions controller does its own — so this registers
 * nothing and costs nothing. It is here so that adopting a module which DOES
 * want a prefix is still one line in SERVER_MODULES.
 *
 * The cast narrows `module: unknown` to Nest's `Type<any>`. module-kit types it
 * loosely on purpose — it carries Nest modules as opaque values so it never
 * imports Nest — and the app is the layer that already does, which is exactly
 * where the narrowing belongs. Same arrangement as `requestFromContext` in
 * ./graphql/graphql.options.ts.
 */
const ROUTE_PREFIXES = serverRoutePrefixes(SERVER_MODULES) as Parameters<typeof RouterModule.register>[0];

@Module({
  imports: [
    PrismaModule,

    /**
     * Per-IP limits. The other half of the per-account lockout inside
     * AuthService: lockout alone lets an attacker deny service to a NAMED
     * person, and an IP limit alone lets a botnet spread guesses across
     * accounts. Neither is sufficient; both together are.
     */
    ThrottlerModule.forRoot([
      { name: 'default', ttl: 60_000, limit: env.THROTTLE_DEFAULT_LIMIT },
      /*
       * The tight bucket for endpoints where somebody is GUESSING a secret —
       * sign-in, the 2FA challenge, forgot- and reset-password.
       *
       * Pointed at them by CredentialThrottlerGuard rather than by a @Throttle
       * decorator, because the handlers live in @kwtech/module-auth and that
       * package must not depend on @nestjs/throttler. The module publishes the
       * list; see ./auth/credential-throttler.guard.ts.
       */
      { name: 'credential', ttl: 60_000, limit: env.THROTTLE_CREDENTIAL_LIMIT },
      /*
       * #285: the per-ADDRESS ceiling on guessing when the credential bucket
       * counts per account too (THROTTLE_CREDENTIAL_SCOPE=address_and_account).
       * Skipped by the guard in the default `address` scope.
       */
      { name: 'credential_shared', ttl: 60_000, limit: env.THROTTLE_CREDENTIAL_SHARED_LIMIT },
    ]),

    /*
     * ONE registration, and no module is named in it.
     *
     * Code-first means a module's resolver is just a provider it already
     * declares, so its queries reach the schema by the module being imported —
     * see ./graphql/graphql.options.ts. Adding the tenth module costs nothing
     * here.
     */
    /*
     * `forRootAsync`, because the WebSocket handshake needs the app's
     * `TokenService` to verify a ticket — see graphql.options.ts. That is the
     * one thing GraphQL configuration cannot derive for itself: authentication
     * belongs to `@kwtech/module-auth`, and injecting it keeps this file from
     * importing a verifier of its own. One issuer, one verification path, for
     * REST, GraphQL and the socket alike (§12.8).
     */
    GraphQLModule.forRootAsync<ApolloDriverConfig>({
      // Asserted BEFORE the factory runs, so it cannot come from inside it.
      driver: GRAPHQL_DRIVER,
      /*
       * ⚠ `imports` IS REQUIRED HERE AND IS EASY TO MISS.
       *
       * `forRootAsync` resolves its `inject` tokens against the DYNAMIC
       * MODULE'S OWN injector, not against this one — so a provider exported by
       * a module that AppModule imports is still invisible to it. `TokenService`
       * happens to resolve because the auth module is global; chat is not, and
       * the failure is at boot with "make sure the argument is available in the
       * GraphQLModule module", which names the symptom rather than the cause.
       *
       * The SAME dynamic module object `SERVER_MODULES` holds — Nest dedupes by
       * reference, so this imports that instance rather than constructing a
       * second one. A second `chatServerModule()` call here would give the
       * socket a presence store nothing else could read, and nothing would
       * report it.
       */
      imports: [
        CHAT_SERVER_MODULE.nestModule as NonNullable<ModuleMetadata['imports']>[number],
        QUEUE_SERVER_MODULE.nestModule as NonNullable<ModuleMetadata['imports']>[number],
        PRINT_SERVER_MODULE.nestModule as NonNullable<ModuleMetadata['imports']>[number],
      ],
      inject: [TokenService, ChatPresenceService, QueueDisplayService, PrintAgentService],
      /*
       * ⚠ THE SEAM THAT KEEPS `graphql.options.ts` FREE OF MODULE NAMES.
       *
       * A socket opening and closing is a fact about the transport; what it
       * MEANS — somebody arrived, somebody left — belongs to a module. So the
       * options file takes callbacks and this file, which already knows which
       * modules it composed, supplies them. The same arrangement as
       * `resolvePrincipal` and the user directory.
       *
       * ⚠ And they are fire-and-forget on purpose: a handshake must not fail
       * because a presence store was slow, and `disconnected` is deliberately
       * synchronous — it records the moment and lets the sweep decide, because
       * the grace period is the whole point.
       */
      useFactory: (
        tokens: TokenService,
        presence: ChatPresenceService,
        displays: QueueDisplayService,
        printAgents: PrintAgentService,
      ) =>
        graphqlOptions(
          tokens,
          {
            opened: (userId, socketId) => void presence.connected(userId, socketId),
            closed: (userId, socketId) => presence.disconnected(userId, socketId),
            alive: (userId, socketId) => presence.heartbeat(userId, socketId),
          },
          /*
           * ⚠ A SOCKET WITH NO TICKET IS OFFERED TO THE QUEUE: a TV presenting its
           * display pass. What it admits carries no principal, so it reaches the
           * public board and nothing else — see ./graphql/ws-context.ts.
           *
           * ⚠ OR TO THE PRINTING SIDE, ROUTED BY CONNECTION PARAMETER: a socket
           * presenting `printAgentSecret` is a paired computer and is offered to
           * that module ONLY. Routed rather than tried in turn, so a secret one
           * module refuses is never handed to the other, and a refusal costs one
           * lookup. What each admits is tagged with its own `kind`, so neither
           * module can read the other's admission as its own.
           */
          (params) => (isPrintAgentHandshake(params) ? printAgents.admit(params) : displays.admit(params)),
        ),
    }),

    /*
     * Every module in SERVER_MODULES, in one line. Adding the tenth is an entry
     * in that array and nothing in this decorator.
     *
     * The cast is the same narrowing as ROUTE_PREFIXES below and for the same
     * reason: `serverModuleImports` returns `unknown[]` because module-kit
     * carries Nest modules as opaque values so it never imports Nest. The app
     * is the layer that already depends on Nest, so the narrowing belongs here.
     */
    ...(serverModuleImports(SERVER_MODULES) as ModuleMetadata['imports'] & unknown[]),
    ...(ROUTE_PREFIXES.length > 0 ? [RouterModule.register(ROUTE_PREFIXES)] : []),
  ],
  // The user manual's access notes (#309): public, built-in roles and plans only.
  controllers: [HealthController, ManualController],
  providers: [
    // Order matters: guards run in registration order, so a caller is
    // identified, then rate-limited, then authorised. Authorising an
    // unidentified request would be answering a question about nobody.
    //
    // `useExisting`, not `useClass`. useClass would construct a SECOND instance
    // of each guard in this module's injector — where `Reflector` is not
    // provided, because Nest only auto-provides it in the root injector and
    // each module supplies its own. The guards these modules already export are
    // fully wired; this just points APP_GUARD at them.
    /*
     * ⚠ FIRST: while a restore replaces the database, every request is
     * answered 503 before anything reads a session from it (module-backup).
     */
    { provide: APP_GUARD, useExisting: BackupMaintenanceGuard },
    { provide: APP_GUARD, useExisting: JwtAuthGuard },
    { provide: APP_GUARD, useClass: CredentialThrottlerGuard },
    { provide: APP_GUARD, useExisting: FeatureGuard },

    /*
     * The one resolver this app owns, rather than composing from a module.
     *
     * It exists because turning an email into a userId needs `auth_user` (which
     * module-auth owns) AND a permissions key to guard it (which
     * module-permissions owns), and neither module may import the other. The
     * app is the only layer that already depends on both — the same reason
     * `resolvePrincipal` lives here. See ./users/users.resolver.ts.
     */
    UsersResolver,
    /*
     * Accepting an invitation, including from somebody with no account yet.
     * Composes AuthService with PermissionsWriteService — which is why it is
     * here and not in either module (PLAN §9).
     */
    InvitationsResolver,
  ],
})
export class AppModule {}
