import { APP_HUB_PRISMA } from '@kwtech/module-app-hub/server';
import { AUTH_PRISMA, type AuthPrismaClient, type AuthTransaction } from '@kwtech/module-auth/server';
import {
  BOOKS_PRISMA,
  BOOKS_PRISMA_WRITE,
  type BooksTransaction,
  type BooksWriteClient,
} from '@kwtech/module-basic-bookkeeping/server';
import {
  STOCK_PRISMA,
  STOCK_PRISMA_WRITE,
  type StockTransaction,
  type StockWriteClient,
} from '@kwtech/module-basic-inventory/server';
import {
  POS_PRISMA,
  POS_PRISMA_WRITE,
  type PosTransaction,
  type PosWriteClient,
} from '@kwtech/module-basic-pos/server';
import {
  BOOKING_PRISMA,
  BOOKING_PRISMA_WRITE,
  type BookingTransaction,
  type BookingWriteClient,
} from '@kwtech/module-booking/server';
import {
  CHAT_PRISMA,
  CHAT_PRISMA_WRITE,
  type ChatPrismaClient,
  type ChatTransaction,
  type ChatWriteClient,
} from '@kwtech/module-chat/server';
import {
  CRM_PRISMA,
  CRM_PRISMA_WRITE,
  type CrmMergeDelegates,
  type CrmTransaction,
  type CrmWriteClient,
} from '@kwtech/module-crm/server';
import {
  FILE_PRISMA,
  FILE_PRISMA_WRITE,
  type FileTransaction,
  type FileWriteClient,
} from '@kwtech/module-file-manager/server';
import { JOBS_PRISMA, JOBS_PRISMA_WRITE, type JobsTransaction, type JobsWriteClient } from '@kwtech/module-jobs/server';
import { NOTE_PRISMA, NOTE_PRISMA_WRITE, type NoteTransaction, type NoteWriteClient } from '@kwtech/module-note/server';
import {
  NOTIFICATION_PRISMA,
  NOTIFICATION_PRISMA_WRITE,
  type NotificationTransaction,
  type NotificationWriteClient,
} from '@kwtech/module-notification/server';
import { PAYROLL_PRISMA_WRITE, type PayrollTransaction, type PayrollWriteClient } from '@kwtech/module-payroll/server';
import {
  PERMISSIONS_PRISMA,
  PERMISSIONS_PRISMA_WRITE,
  type PermissionsPrismaClient,
  type PermissionsTransaction,
  type PermissionsWriteClient,
} from '@kwtech/module-permissions/server';
import {
  PLATFORM_BILLING_PRISMA,
  PLATFORM_BILLING_PRISMA_WRITE,
  type PlatformBillingTransaction,
  type PlatformBillingWriteClient,
} from '@kwtech/module-platform-billing/server';
import {
  PRINT_PRISMA,
  PRINT_PRISMA_WRITE,
  type PrintTransaction,
  type PrintWriteClient,
} from '@kwtech/module-print/server';
import {
  STUDIO_PRISMA,
  STUDIO_PRISMA_WRITE,
  type StudioTransaction,
  type StudioWriteClient,
} from '@kwtech/module-print-studio/server';
import {
  QUEUE_PRISMA,
  QUEUE_PRISMA_WRITE,
  type QueueTransaction,
  type QueueWriteClient,
} from '@kwtech/module-queuing-window/server';
import { TASK_PRISMA, TASK_PRISMA_WRITE, type TaskTransaction, type TaskWriteClient } from '@kwtech/module-task/server';
import type { Provider } from '@nestjs/common';
import type { PrismaClient } from '../generated/client.js';
import { PrismaService } from './prisma.service.js';

/**
 * Binds this app's Prisma client to each module's structural interface.
 *
 * The modules' READ interfaces are satisfied by PrismaService directly — that
 * is checked, not assumed, in ./satisfies-modules.ts — so those bind with
 * `useExisting` and nothing here would be needed at all if reads were the whole
 * story.
 *
 * `$transaction` is the exception, and the reason this file exists. Prisma's
 * `$transaction` is OVERLOADED — an array form and a callback form — and
 * TypeScript cannot match the callback overload against the modules' single
 * callback signature once Prisma's generated generics are involved: it gives up
 * on the structural comparison and reports the array overload instead. The
 * delegates all fit; only the dispatcher does not.
 *
 * So the adapter is one line per model plus one narrowed `$transaction`. The
 * alternative — loosening the modules' `$transaction` to take `any` — would buy
 * the same wiring by discarding the type of the transaction handle inside every
 * write in both modules, which is exactly where it is worth most.
 */

/** Everything except the dispatcher is a straight pass-through of the delegate. */
function withTransaction<Tx, Client extends { $transaction: unknown }>(
  prisma: PrismaClient,
  delegates: Omit<Client, '$transaction'>,
): Client {
  return {
    ...delegates,
    $transaction: <T>(fn: (tx: Tx) => Promise<T>, options?: { timeout?: number; maxWait?: number }) =>
      // The single cast in the wiring, and a narrow one: Prisma hands the
      // callback its interactive transaction client, which carries every
      // delegate above. What it does NOT carry is `$transaction` itself — which
      // is precisely what the modules' `Tx` type omits, so the shapes agree at
      // runtime and only the compiler needs telling.
      //
      // `options` passed on, not dropped: a module whose write is long by nature
      // (the POS setup import, issue #35) asks for a longer timeout than the 5 s
      // default, and silently losing it would fail that import at 5 s.
      prisma.$transaction(fn as unknown as (tx: unknown) => Promise<T>, options),
  } as Client;
}

export const authPrismaProvider: Provider = {
  provide: AUTH_PRISMA,
  inject: [PrismaService],
  useFactory: (prisma: PrismaService): AuthPrismaClient =>
    withTransaction<AuthTransaction, AuthPrismaClient>(prisma, {
      authUser: prisma.authUser,
      authCredential: prisma.authCredential,
      authSession: prisma.authSession,
      authPasswordReset: prisma.authPasswordReset,
      authMfaFactor: prisma.authMfaFactor,
      authMfaEmailCode: prisma.authMfaEmailCode,
      authIdentity: prisma.authIdentity,
      authRecoveryCode: prisma.authRecoveryCode,
      authDisplayPreference: prisma.authDisplayPreference,
    }),
};

/** Reads need no adapter — PrismaService satisfies this interface outright. */
export const permissionsPrismaProvider: Provider = {
  provide: PERMISSIONS_PRISMA,
  useExisting: PrismaService,
};

export const permissionsWritePrismaProvider: Provider = {
  provide: PERMISSIONS_PRISMA_WRITE,
  inject: [PrismaService],
  useFactory: (prisma: PrismaService): PermissionsWriteClient =>
    withTransaction<PermissionsTransaction, PermissionsWriteClient>(prisma, {
      permOrganization: prisma.permOrganization,
      permUserRole: prisma.permUserRole,
      permMembership: prisma.permMembership,
      // The platform's defaults. Written from one admin screen and read by the
      // three creation paths that consult them.
      permDefault: prisma.permDefault,
      permWorkspace: prisma.permWorkspace,
      permWorkspaceMember: prisma.permWorkspaceMember,
      /*
       * Subscriptions are written now, not only read.
       *
       * That reverses an explicit earlier decision — billing was to own this
       * table — and the reversal, with the idempotency questions it had to
       * answer first, is recorded in docs/PLAN.md §12 and on
       * `PermissionsWriteService`. Binding the delegate here is the app's half
       * of it: the module still opens no connection.
       */
      permSubscription: prisma.permSubscription,
      // A plan is the entitlement counterpart of a role: the definition, its
      // feature rows and its caps, all replaced wholesale on every save.
      permPlan: prisma.permPlan,
      permPlanFeature: prisma.permPlanFeature,
      permPlanLimit: prisma.permPlanLimit,
      permRole: prisma.permRole,
      // Role definitions are written now, not only read: see the roles admin
      // screens. The feature rows are replaced wholesale on every save.
      permRoleFeature: prisma.permRoleFeature,
      // The role editor's caps — see PLAN §12.27. Before 2026-09-11 only the
      // seeder wrote this table.
      permRoleLimit: prisma.permRoleLimit,
      permMembershipRole: prisma.permMembershipRole,
      permWorkspaceMemberRole: prisma.permWorkspaceMemberRole,
      /*
       * Invitations: created, revoked and accepted, never deleted. The delegate
       * the module declares has no `delete` on it at all, which is the rule
       * expressed as a type rather than as a comment — a revoked invitation is
       * the record of somebody having been asked and the asking undone.
       */
      permInvitation: prisma.permInvitation,
    }),
};

/** Reads need no adapter here either — the delegates fit outright. */
export const chatPrismaProvider: Provider = {
  provide: CHAT_PRISMA,
  useExisting: PrismaService,
};

export const chatWritePrismaProvider: Provider = {
  provide: CHAT_PRISMA_WRITE,
  inject: [PrismaService],
  useFactory: (prisma: PrismaService): ChatWriteClient =>
    withTransaction<ChatTransaction, ChatWriteClient>(prisma, {
      chatConversation: prisma.chatConversation,
      chatParticipant: prisma.chatParticipant,
      chatMessage: prisma.chatMessage,
      /*
       * Blocking is written by the person doing it and never by an
       * administrator: §12.42 leaves the platform with no remedy of its own, so
       * this table is the only one users maintain directly.
       */
      chatBlock: prisma.chatBlock,
      /*
       * ⚠ Written by the person it describes and by nobody else. Availability
       * is DECLARED — the durable half of a feature whose other half never
       * touches a database at all.
       */
      chatAvailability: prisma.chatAvailability,
    }),
};

/** Reads need no adapter — the delegates fit outright. */
export const queuePrismaProvider: Provider = {
  provide: QUEUE_PRISMA,
  useExisting: PrismaService,
};

export const queueWritePrismaProvider: Provider = {
  provide: QUEUE_PRISMA_WRITE,
  inject: [PrismaService],
  useFactory: (prisma: PrismaService): QueueWriteClient =>
    withTransaction<QueueTransaction, QueueWriteClient>(prisma, {
      queueSettings: prisma.queueSettings,
      queueLine: prisma.queueLine,
      queueWindow: prisma.queueWindow,
      queueWindowLine: prisma.queueWindowLine,
      queueSeat: prisma.queueSeat,
      queueSession: prisma.queueSession,
      queueDisplayPass: prisma.queueDisplayPass,
      /*
       * ⚠ The allocator's compare-and-set runs against this delegate, inside the
       * transaction `withTransaction` dispatches. Reads bound to the read client
       * must never be used to allocate.
       */
      queueSequence: prisma.queueSequence,
      queueTicket: prisma.queueTicket,
      queueStaffNickname: prisma.queueStaffNickname,
    }),
};

/** Reads need no adapter — the delegates fit outright. */
export const crmPrismaProvider: Provider = {
  provide: CRM_PRISMA,
  useExisting: PrismaService,
};

export const crmWritePrismaProvider: Provider = {
  provide: CRM_PRISMA_WRITE,
  inject: [PrismaService],
  useFactory: (prisma: PrismaService): CrmWriteClient =>
    withTransaction<CrmTransaction & CrmMergeDelegates, CrmWriteClient>(prisma, {
      /*
       * ⚠ Every CRM edit is a compare-and-set on `version`, and its change-log
       * row is written in the same transaction `withTransaction` dispatches.
       * A merge's own row is written in the transaction that moves the
       * CRM's part (#256).
       */
      crmContact: prisma.crmContact,
      crmCompany: prisma.crmCompany,
      crmCompanyContact: prisma.crmCompanyContact,
      crmDetail: prisma.crmDetail,
      crmChange: prisma.crmChange,
      crmMerge: prisma.crmMerge,
      crmMergeStep: prisma.crmMergeStep,
    }),
};

/** Reads need no adapter — the delegates fit outright. */
export const notePrismaProvider: Provider = {
  provide: NOTE_PRISMA,
  useExisting: PrismaService,
};

export const noteWritePrismaProvider: Provider = {
  provide: NOTE_PRISMA_WRITE,
  inject: [PrismaService],
  useFactory: (prisma: PrismaService): NoteWriteClient =>
    withTransaction<NoteTransaction, NoteWriteClient>(prisma, {
      /*
       * ⚠ Every note write is a compare-and-set on `version`, and a save with a
       * revision runs both inside the transaction `withTransaction` dispatches.
       */
      note: prisma.note,
      notePin: prisma.notePin,
      noteRevision: prisma.noteRevision,
      notePreference: prisma.notePreference,
    }),
};

/** Reads need no adapter — the delegates fit outright. */
export const printPrismaProvider: Provider = {
  provide: PRINT_PRISMA,
  useExisting: PrismaService,
};

export const printWritePrismaProvider: Provider = {
  provide: PRINT_PRISMA_WRITE,
  inject: [PrismaService],
  useFactory: (prisma: PrismaService): PrintWriteClient =>
    withTransaction<PrintTransaction, PrintWriteClient>(prisma, {
      /*
       * ⚠ Pairing claims the code, counts the workspace's computers and inserts
       * one in a single transaction, and a report rewrites a computer's
       * printers in one — both dispatched over these.
       */
      printAgent: prisma.printAgent,
      printPairingCode: prisma.printPairingCode,
      printPrinter: prisma.printPrinter,
      printReceiptPrinter: prisma.printReceiptPrinter,
      printReceiptDefault: prisma.printReceiptDefault,
    }),
};

/** Reads need no adapter — the delegates fit outright. */
export const studioPrismaProvider: Provider = {
  provide: STUDIO_PRISMA,
  useExisting: PrismaService,
};

export const studioWritePrismaProvider: Provider = {
  provide: STUDIO_PRISMA_WRITE,
  inject: [PrismaService],
  useFactory: (prisma: PrismaService): StudioWriteClient =>
    withTransaction<StudioTransaction, StudioWriteClient>(prisma, {
      /*
       * ⚠ A new layout is counted against the per-person cap and inserted in
       * one transaction, which `withTransaction` dispatches over these.
       */
      studioLayout: prisma.studioLayout,
      studioCalibration: prisma.studioCalibration,
      studioLog: prisma.studioLog,
      studioSettings: prisma.studioSettings,
    }),
};

/** Reads need no adapter — the delegates fit outright. */
export const taskPrismaProvider: Provider = {
  provide: TASK_PRISMA,
  useExisting: PrismaService,
};

export const taskWritePrismaProvider: Provider = {
  provide: TASK_PRISMA_WRITE,
  inject: [PrismaService],
  useFactory: (prisma: PrismaService): TaskWriteClient =>
    withTransaction<TaskTransaction, TaskWriteClient>(prisma, {
      /*
       * ⚠ A board's columns, a removed column's tasks, the unassigning when a
       * board goes private and a comment's count all move together, inside the
       * transaction `withTransaction` dispatches.
       */
      taskBoard: prisma.taskBoard,
      taskColumn: prisma.taskColumn,
      task: prisma.task,
      taskAssignee: prisma.taskAssignee,
      taskChecklistItem: prisma.taskChecklistItem,
      taskComment: prisma.taskComment,
      // The due-reminder process's claim: one row per task per due day, written before anybody is told.
      taskDueReminder: prisma.taskDueReminder,
      taskPreference: prisma.taskPreference,
    }),
};

/** The Files app (issue #138). Reads need no adapter — the delegates fit outright. */
export const filePrismaProvider: Provider = {
  provide: FILE_PRISMA,
  useExisting: PrismaService,
};

export const fileWritePrismaProvider: Provider = {
  provide: FILE_PRISMA_WRITE,
  inject: [PrismaService],
  useFactory: (prisma: PrismaService): FileWriteClient =>
    withTransaction<FileTransaction, FileWriteClient>(prisma, {
      /*
       * ⚠ A file's row and its shares are written together, and an upload's
       * room is re-counted inside the same transaction as its insert.
       */
      fileEntry: prisma.fileEntry,
      fileShare: prisma.fileShare,
      fileSettings: prisma.fileSettings,
      fileTicket: prisma.fileTicket,
    }),
};

/** Reads need no adapter — the delegates fit outright. */
export const posPrismaProvider: Provider = {
  provide: POS_PRISMA,
  useExisting: PrismaService,
};

export const posWritePrismaProvider: Provider = {
  provide: POS_PRISMA_WRITE,
  inject: [PrismaService],
  useFactory: (prisma: PrismaService): PosWriteClient =>
    withTransaction<PosTransaction, PosWriteClient>(prisma, {
      /*
       * ⚠ An item and its variants, an order's lines and its totals, the order
       * number and the payment, a refund and its lines — each moves together,
       * inside the transaction `withTransaction` dispatches. A number taken
       * outside it would skip when the payment rolled back.
       */
      posCategory: prisma.posCategory,
      posOrderType: prisma.posOrderType,
      posItem: prisma.posItem,
      posItemVariant: prisma.posItemVariant,
      posOrder: prisma.posOrder,
      posOrderLine: prisma.posOrderLine,
      posRefund: prisma.posRefund,
      posRefundLine: prisma.posRefundLine,
      posCounter: prisma.posCounter,
      posSettings: prisma.posSettings,
      posUserSettings: prisma.posUserSettings,
      posItemRank: prisma.posItemRank,
      posVariantRank: prisma.posVariantRank,
      posRanking: prisma.posRanking,
    }),
};

/** Reads need no adapter — the delegates fit outright. */
export const booksPrismaProvider: Provider = {
  provide: BOOKS_PRISMA,
  useExisting: PrismaService,
};

export const booksWritePrismaProvider: Provider = {
  provide: BOOKS_PRISMA_WRITE,
  inject: [PrismaService],
  useFactory: (prisma: PrismaService): BooksWriteClient =>
    withTransaction<BooksTransaction, BooksWriteClient>(prisma, {
      /*
       * ⚠ The settings row's lock, an entry and the balances it was checked
       * against — and a profit share with its entries and the moved watermark —
       * each move together, inside the transaction `withTransaction` dispatches.
       * The lock taken outside it would guard nothing.
       */
      booksInvestor: prisma.booksInvestor,
      booksLoan: prisma.booksLoan,
      booksEntry: prisma.booksEntry,
      booksSalesImport: prisma.booksSalesImport,
      booksProfitShare: prisma.booksProfitShare,
      booksSettings: prisma.booksSettings,
    }),
};

/**
 * Payroll writes only through this one client (#286). ⚠ A run's version,
 * its payslips and their lines move together inside the transaction
 * `withTransaction` dispatches: the version moved FIRST is what holds the run
 * while the rest changes.
 */
export const payrollWritePrismaProvider: Provider = {
  provide: PAYROLL_PRISMA_WRITE,
  inject: [PrismaService],
  useFactory: (prisma: PrismaService): PayrollWriteClient =>
    withTransaction<PayrollTransaction, PayrollWriteClient>(prisma, {
      payrollEmployee: prisma.payrollEmployee,
      payrollRecurringLine: prisma.payrollRecurringLine,
      payrollRun: prisma.payrollRun,
      payrollPayslip: prisma.payrollPayslip,
      payrollLine: prisma.payrollLine,
      payrollChange: prisma.payrollChange,
      payrollSettings: prisma.payrollSettings,
    }),
};

/** Reads need no adapter — the delegates fit outright. */
export const stockPrismaProvider: Provider = {
  provide: STOCK_PRISMA,
  useExisting: PrismaService,
};

export const stockWritePrismaProvider: Provider = {
  provide: STOCK_PRISMA_WRITE,
  inject: [PrismaService],
  useFactory: (prisma: PrismaService): StockWriteClient =>
    withTransaction<StockTransaction, StockWriteClient>(prisma, {
      /*
       * ⚠ A sale's movements and the check that its key is not taken yet, a
       * stock take closed with its count movements, and a list replaced line
       * for line — each move together, inside the transaction `withTransaction`
       * dispatches. A delegate missing here would write outside it.
       */
      stockCategory: prisma.stockCategory,
      stockItem: prisma.stockItem,
      stockUse: prisma.stockUse,
      stockMove: prisma.stockMove,
      stockTake: prisma.stockTake,
      stockTakeLine: prisma.stockTakeLine,
      stockFeedCursor: prisma.stockFeedCursor,
    }),
};

/** Reads need no adapter — the delegates fit outright. */
export const bookingPrismaProvider: Provider = {
  provide: BOOKING_PRISMA,
  useExisting: PrismaService,
};

export const bookingWritePrismaProvider: Provider = {
  provide: BOOKING_PRISMA_WRITE,
  inject: [PrismaService],
  useFactory: (prisma: PrismaService): BookingWriteClient =>
    withTransaction<BookingTransaction, BookingWriteClient>(prisma, {
      /*
       * ⚠ The look for a clash and the booking it allows, a move and the
       * history row saying where from, a resource and the cap it was counted
       * against — each moves together, inside the transaction
       * `withTransaction` dispatches. And when two writes pass that look at
       * once, the row itself is refused by the database
       * (`booking_appointment_no_overlap`).
       */
      bookingService: prisma.bookingService,
      bookingResource: prisma.bookingResource,
      bookingServiceResource: prisma.bookingServiceResource,
      bookingHours: prisma.bookingHours,
      bookingException: prisma.bookingException,
      bookingAppointment: prisma.bookingAppointment,
      bookingChange: prisma.bookingChange,
      // The reminder process's claim: one row per booking per start, written before anybody is told.
      bookingReminder: prisma.bookingReminder,
      bookingSettings: prisma.bookingSettings,
    }),
};

/** Reads need no adapter — the delegates fit outright. */
export const notificationPrismaProvider: Provider = {
  provide: NOTIFICATION_PRISMA,
  useExisting: PrismaService,
};

/**
 * The notification write client over any client of this app's schema — the
 * Nest provider below, and the dev-only demo script, which runs outside Nest.
 */
export function notificationWriteClient(prisma: PrismaClient): NotificationWriteClient {
  return withTransaction<NotificationTransaction, NotificationWriteClient>(prisma, {
    /*
     * ⚠ A send writes its batch, its rows and its group folds in ONE
     * transaction dispatched through here, so a failed send leaves no batch
     * claiming recipients it never reached.
     */
    notificationItem: prisma.notificationItem,
    notificationBatch: prisma.notificationBatch,
  });
}

export const notificationWritePrismaProvider: Provider = {
  provide: NOTIFICATION_PRISMA_WRITE,
  inject: [PrismaService],
  useFactory: (prisma: PrismaService): NotificationWriteClient => notificationWriteClient(prisma),
};

export type { ChatPrismaClient, PermissionsPrismaClient };

/**
 * The Apps page's one client. It writes, but only single upserts and deletes —
 * no `$transaction` to dispatch — so the delegates fit outright, as a read
 * client's do. Checked in ./satisfies-modules.ts.
 */
export const appHubPrismaProvider: Provider = {
  provide: APP_HUB_PRISMA,
  useExisting: PrismaService,
};

/**
 * The background processes page's read client: the list and the history. The
 * delegates fit outright, as every read client's do. Checked in
 * ./satisfies-modules.ts.
 */
export const jobsPrismaProvider: Provider = {
  provide: JOBS_PRISMA,
  useExisting: PrismaService,
};

/**
 * The background runner's write client. Queueing and claiming a run are
 * compare-and-sets inside the transaction `withTransaction` dispatches — the
 * queue lock taken outside it would serialise nothing — and a control action
 * is the change and its audit row (`jobControl`) in one.
 */
export const jobsWritePrismaProvider: Provider = {
  provide: JOBS_PRISMA_WRITE,
  inject: [PrismaService],
  useFactory: (prisma: PrismaService): JobsWriteClient =>
    withTransaction<JobsTransaction, JobsWriteClient>(prisma, {
      jobProcess: prisma.jobProcess,
      jobRun: prisma.jobRun,
      jobControl: prisma.jobControl,
      jobQueueLock: prisma.jobQueueLock,
    }),
};

/** Reads need no adapter — PrismaService satisfies this interface outright. */
export const platformBillingPrismaProvider: Provider = {
  provide: PLATFORM_BILLING_PRISMA,
  useExisting: PrismaService,
};

/**
 * ⚠ BILLING'S TRANSACTION IS PERMISSIONS' TOO (#93, the phase-4 spike).
 *
 * `withTransaction` hands billing's callback Prisma's interactive transaction
 * client, which carries EVERY delegate — `permSubscription` included — not
 * only the billing ones listed here. So the app's subscription adapter
 * (`platform-billing/subscriptions.ts`) can pass the very same transaction to
 * `PermissionsWriteService`, and an approval's subscription, receipt, number
 * and credit commit together or not at all. See `sharedTransaction` there.
 */
export const platformBillingWritePrismaProvider: Provider = {
  provide: PLATFORM_BILLING_PRISMA_WRITE,
  inject: [PrismaService],
  useFactory: (prisma: PrismaService): PlatformBillingWriteClient =>
    withTransaction<PlatformBillingTransaction, PlatformBillingWriteClient>(prisma, {
      platformBillingRequest: prisma.platformBillingRequest,
      platformBillingPayment: prisma.platformBillingPayment,
      platformBillingBill: prisma.platformBillingBill,
      platformBillingReceipt: prisma.platformBillingReceipt,
      platformBillingCredit: prisma.platformBillingCredit,
      platformBillingPrice: prisma.platformBillingPrice,
      platformBillingSettings: prisma.platformBillingSettings,
      platformBillingAutoRenew: prisma.platformBillingAutoRenew,
      platformBillingLock: prisma.platformBillingLock,
      platformBillingNotice: prisma.platformBillingNotice,
      platformBillingCounter: prisma.platformBillingCounter,
      platformBillingEvent: prisma.platformBillingEvent,
    }),
};
