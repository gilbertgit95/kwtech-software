import type { LimitChecker } from '@kwtech/module-kit';
import type { PosFeatureKey } from '../src/feature-keys.js';
import { PosCatalogueResolver } from '../src/server/graphql/pos-catalogue.resolver.js';
import { PosOrderResolver } from '../src/server/graphql/pos-order.resolver.js';
import type { PosAccessCheck, PosStockEvent, PosStockEvents, PosStockLevels } from '../src/server/ports.js';
import { PosEventPublisher } from '../src/server/pos.events.js';
import type { PosEvent, PosPubSub } from '../src/server/pos.pubsub.js';
import { PosAccessService } from '../src/server/pos-access.service.js';
import { PosCatalogueService } from '../src/server/pos-catalogue.service.js';
import { PosContactService } from '../src/server/pos-contact.service.js';
import { PosOrderService } from '../src/server/pos-order.service.js';
import { PosOrderWriteService } from '../src/server/pos-order-write.service.js';
import { PosRankItemsProcess } from '../src/server/pos-rank.process.js';
import { PosRefundService } from '../src/server/pos-refund.service.js';
import { PosReportService } from '../src/server/pos-report.service.js';
import { PosSettingsService } from '../src/server/pos-settings.service.js';
import { PosSetupService } from '../src/server/pos-setup.service.js';
import { PosStockService } from '../src/server/pos-stock.service.js';
import { PosTimeZoneService } from '../src/server/pos-time-zone.service.js';
import { type FakeClient, fakeClient } from './fake-client.js';
import { type FakeContacts, fakeContacts } from './fake-contacts.js';

/** Shared set-up for the service and resolver suites. */

export const SCOPE = { organizationId: 'org-1', workspaceId: 'ws-1' };
export const OTHER_STORE = { organizationId: 'org-2', workspaceId: 'ws-2' };
export const ANA = 'user-ana';
export const BEN = 'user-ben';

/**
 * A recording engine: every publish kept, and streamed to whoever subscribed
 * after it — like the app's in-memory engine, which has no replay. Only
 * `pos.realtime.test.ts` subscribes; the other suites read `sent`.
 */
export function recordingPubSub(): PosPubSub & { sent: PosEvent[] } {
  const waiting = new Set<(payload: unknown) => void>();
  const engine = {
    sent: [] as PosEvent[],
    async publish(_trigger: string, payload: unknown) {
      engine.sent.push(payload as PosEvent);
      for (const deliver of [...waiting]) deliver(payload);
    },
    asyncIterableIterator<T>(): AsyncIterableIterator<T> {
      const queued: T[] = [];
      let wake: (() => void) | null = null;
      let done = false;
      const deliver = (payload: unknown) => {
        queued.push(payload as T);
        wake?.();
      };
      waiting.add(deliver);
      const iterator: AsyncIterableIterator<T> = {
        async next(): Promise<IteratorResult<T>> {
          while (queued.length === 0 && !done) await new Promise<void>((resolve) => (wake = resolve));
          wake = null;
          const value = queued.shift();
          return value === undefined ? { value: undefined, done: true } : { value, done: false };
        },
        async return(): Promise<IteratorResult<T>> {
          done = true;
          waiting.delete(deliver);
          wake?.();
          return { value: undefined, done: true };
        },
        [Symbol.asyncIterator]() {
          return iterator;
        },
      };
      return iterator;
    },
  };
  return engine;
}

export interface HarnessOptions {
  limits?: LimitChecker;
  /** The workspace's zone as the app would answer. Omitted: the port is UNBOUND (Asia/Manila). */
  timeZone?: string | null;
  /** Who holds which key beyond what the guard checked. Omitted: the access port is UNBOUND. */
  holders?: Partial<Record<PosFeatureKey, readonly string[]>>;
  /** The stock app. Omitted: both stock ports UNBOUND — the store counts no stock. */
  stock?: { events?: PosStockEvents; levels?: PosStockLevels };
  /** The CRM (#252). Omitted: an in-memory one; `null`: the port is UNBOUND — walk-ins only. */
  crm?: FakeContacts | null;
}

/** A stock app that keeps every event it is told, or throws when told to. */
export function recordingStock(options: { fail?: boolean } = {}): PosStockEvents & { told: PosStockEvent[] } {
  const stock = {
    told: [] as PosStockEvent[],
    async record(_org: string, _ws: string, events: readonly PosStockEvent[]) {
      if (options.fail) throw new Error('stock is down');
      stock.told.push(...events);
    },
  };
  return stock;
}

export function harness(options: HarnessOptions = {}) {
  const prisma: FakeClient = fakeClient();
  const pubsub = recordingPubSub();
  const events = new PosEventPublisher(pubsub);
  const accessPort: PosAccessCheck | undefined = options.holders
    ? { holds: async (_org, _ws, userId, key) => (options.holders?.[key] ?? []).includes(userId) }
    : undefined;
  const access = new PosAccessService(accessPort);
  const catalogue = new PosCatalogueService(prisma, events, options.limits);
  const crm = options.crm === undefined ? fakeContacts() : options.crm;
  const contacts = new PosContactService(prisma, prisma, crm ?? undefined);
  const zones = new PosTimeZoneService(
    options.timeZone === undefined ? undefined : { timeZoneOf: async () => options.timeZone ?? null },
  );
  const settings = new PosSettingsService(prisma, events, zones);
  const moduleOptions = { resolveActorId: (request: unknown) => (request as { userId?: string } | undefined)?.userId };
  const stock = new PosStockService(prisma, options.stock?.events, options.stock?.levels);
  const setup = new PosSetupService(prisma, events, catalogue);
  const resolver = new PosCatalogueResolver(catalogue, settings, access, stock, setup, moduleOptions, pubsub);
  const orders = new PosOrderService(prisma, zones);
  const writes = new PosOrderWriteService(prisma, events, access, stock);
  const refunds = new PosRefundService(prisma, events, stock);
  const reports = new PosReportService(prisma, zones, {
    describe: async (ids) => ids.map((userId) => ({ userId, displayName: userId.replace('user-', '') })),
  });
  const orderResolver = new PosOrderResolver(orders, writes, refunds, reports, access, contacts, moduleOptions);
  const ranker = new PosRankItemsProcess(prisma);
  return {
    prisma,
    pubsub,
    events,
    access,
    catalogue,
    crm,
    contacts,
    settings,
    resolver,
    orders,
    writes,
    refunds,
    reports,
    stock,
    orderResolver,
    ranker,
    setup,
  };
}

/** A GraphQL context for `userId`. */
export function as(userId: string): { req: { userId: string } } {
  return { req: { userId } };
}

/** A limit checker with a fixed cap. */
export function capAt(limit: number): LimitChecker {
  return {
    async check({ current }) {
      return { allowed: current < limit, limit, current, remaining: Math.max(limit - current, 0) };
    },
  };
}
