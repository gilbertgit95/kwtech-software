import type { AppHubPrismaClient } from '@kwtech/module-app-hub/server';
import type { AuthTransaction } from '@kwtech/module-auth/server';
import type { BooksPrismaClient, BooksTransaction } from '@kwtech/module-basic-bookkeeping/server';
import type { StockPrismaClient, StockTransaction } from '@kwtech/module-basic-inventory/server';
import type { PosPrismaClient, PosTransaction } from '@kwtech/module-basic-pos/server';
import type { BookingPrismaClient, BookingTransaction } from '@kwtech/module-booking/server';
import type { ChatPrismaClient, ChatTransaction } from '@kwtech/module-chat/server';
import type { CrmPrismaClient, CrmTransaction } from '@kwtech/module-crm/server';
import type { FilePrismaClient, FileTransaction } from '@kwtech/module-file-manager/server';
import type { JobsSyncClient, JobsTransaction } from '@kwtech/module-jobs/server';
import type { NotePrismaClient, NoteTransaction } from '@kwtech/module-note/server';
import type { NotificationPrismaClient, NotificationTransaction } from '@kwtech/module-notification/server';
import type { PayrollTransaction } from '@kwtech/module-payroll/server';
import type { PermissionsPrismaClient, PermissionsTransaction } from '@kwtech/module-permissions/server';
import type { PlatformBillingPrismaClient, PlatformBillingTransaction } from '@kwtech/module-platform-billing/server';
import type { PrintPrismaClient, PrintTransaction } from '@kwtech/module-print/server';
import type { StudioPrismaClient, StudioTransaction } from '@kwtech/module-print-studio/server';
import type { QueuePrismaClient, QueueTransaction } from '@kwtech/module-queuing-window/server';
import type { TaskPrismaClient, TaskTransaction } from '@kwtech/module-task/server';
import type { PrismaService } from './prisma.service.js';

/**
 * Proof, at compile time, that this app's client actually fits the modules it
 * is bound to.
 *
 * `{ provide: AUTH_PRISMA, useExisting: PrismaService }` is typed as `Provider`
 * — a token and a class, with no relationship between them that TypeScript
 * checks. So the property the entire database-agnostic design rests on, that
 * PrismaService structurally satisfies each module's narrow interface, was
 * being taken on trust in the one place it matters.
 *
 * Now a module adding a field to its client interface, or a schema change that
 * renames a model, breaks THIS file at build time — with a message naming the
 * missing method — instead of throwing on the first request that reaches it.
 *
 * Nothing imports this; it exists to be typechecked. That is why it declares
 * types and no values.
 */

declare const client: PrismaService;

/**
 * The read client, bound with `useExisting`, must fit outright.
 */
export const _permissionsReadClientFits: PermissionsPrismaClient = client;
export const _chatReadClientFits: ChatPrismaClient = client;

/**
 * For the two modules that write, what has to hold is that every DELEGATE fits
 * — which is what `Tx` is: the client minus `$transaction`. ./module-clients.ts
 * supplies the dispatcher itself, so asserting the whole interface here would
 * be asserting something the app deliberately does not use.
 *
 * These are the assertions that actually catch drift: a module adding a method
 * to its client interface, or a schema change renaming a model, breaks this
 * file at build time with a message naming the missing delegate, instead of
 * throwing on the first request that reaches it.
 */
export const _authDelegatesFit: AuthTransaction = client;
export const _permissionsWriteDelegatesFit: PermissionsTransaction = client;
export const _chatWriteDelegatesFit: ChatTransaction = client;

export const _queueReadClientFits: QueuePrismaClient = client;
export const _queueWriteDelegatesFit: QueueTransaction = client;

export const _crmReadClientFits: CrmPrismaClient = client;
export const _crmWriteDelegatesFit: CrmTransaction = client;

export const _noteReadClientFits: NotePrismaClient = client;
export const _noteWriteDelegatesFit: NoteTransaction = client;

export const _platformBillingReadClientFits: PlatformBillingPrismaClient = client;
export const _platformBillingWriteDelegatesFit: PlatformBillingTransaction = client;

export const _printReadClientFits: PrintPrismaClient = client;
export const _printWriteDelegatesFit: PrintTransaction = client;

export const _studioReadClientFits: StudioPrismaClient = client;
export const _studioWriteDelegatesFit: StudioTransaction = client;

export const _fileReadClientFits: FilePrismaClient = client;
export const _fileWriteDelegatesFit: FileTransaction = client;

export const _taskReadClientFits: TaskPrismaClient = client;
export const _taskWriteDelegatesFit: TaskTransaction = client;
export const _posReadClientFits: PosPrismaClient = client;
export const _posWriteDelegatesFit: PosTransaction = client;
export const _booksReadClientFits: BooksPrismaClient = client;
export const _booksWriteDelegatesFit: BooksTransaction = client;
/** Payroll reads through its write client too (one client, #286): the delegates are what must fit. */
export const _payrollWriteDelegatesFit: PayrollTransaction = client;
export const _stockReadClientFits: StockPrismaClient = client;
export const _stockWriteDelegatesFit: StockTransaction = client;
export const _bookingReadClientFits: BookingPrismaClient = client;
export const _bookingWriteDelegatesFit: BookingTransaction = client;
export const _notificationReadClientFits: NotificationPrismaClient = client;
export const _notificationWriteDelegatesFit: NotificationTransaction = client;

/** One client, reads and single writes alike — see `appHubPrismaProvider`. */
export const _appHubClientFits: AppHubPrismaClient = client;

/**
 * The runner writes only, and the sync (`syncJobProcesses`, run by the seeder
 * with a plain client) needs two of the same delegates.
 */
export const _jobsWriteDelegatesFit: JobsTransaction = client;
export const _jobsSyncClientFits: JobsSyncClient = client;
