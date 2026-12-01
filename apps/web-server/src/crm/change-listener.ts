import { BooksEventPublisher } from '@kwtech/module-basic-bookkeeping/server';
import { StockEventPublisher } from '@kwtech/module-basic-inventory/server';
import { PosEventPublisher } from '@kwtech/module-basic-pos/server';
import { BookingEventPublisher } from '@kwtech/module-booking/server';
import type { CrmChangeEvent } from '@kwtech/module-crm';
import type { CrmChangeListener } from '@kwtech/module-crm/server';
import type { ModuleRef } from '@nestjs/core';

/**
 * A contact or company changed in the CRM, after its commit: every app that
 * shows CRM names re-reads them on its open screens (#252, "Live"). Relayed
 * as each app's OWN event, because each app's screens listen to their own
 * stream and nothing else — the POS's `customers`, the books', booking's and
 * stock's `contacts`, for the whole organization.
 *
 * ## ⚠ WHY IT FINDS THE PUBLISHERS LATE, through `ModuleRef`
 *
 * The POS, the books, booking and stock import the CRM's module (their pickers read the CRM's
 * directory, `crm/contact-directory.ts`). For the CRM to inject their
 * publishers it would have to import their modules too: a cycle Nest refuses
 * at boot. So this looks each publisher up the first time it is needed, as
 * `stock/pos-stock-bridge.ts` does; by then every module is built. An app that
 * is not mounted is simply not told.
 *
 * ⚠ NO CONTENT: the events carry the organization only, and each screen reads
 * the names again through its own guarded queries.
 */
export class CrmToAppsChangeListener implements CrmChangeListener {
  private readonly found = new Map<unknown, unknown>();

  constructor(private readonly moduleRef: ModuleRef) {}

  async crmChanged(event: CrmChangeEvent): Promise<void> {
    const { organizationId, actorId } = event;
    // Each app on its own: one that throws must not keep the next from hearing.
    const told = await Promise.allSettled([
      this.find(PosEventPublisher)?.customersChanged(organizationId, actorId),
      this.find(BooksEventPublisher)?.contactsChanged(organizationId, actorId),
      this.find(BookingEventPublisher)?.contactsChanged(organizationId, actorId),
      this.find(StockEventPublisher)?.contactsChanged(organizationId, actorId),
    ]);
    const failed = told.find((outcome) => outcome.status === 'rejected');
    if (failed) throw (failed as PromiseRejectedResult).reason;
  }

  /** An app's publisher, looked up once; null when that app is not mounted here. */
  private find<T>(type: new (...args: never[]) => T): T | null {
    if (this.found.has(type)) return this.found.get(type) as T | null;
    let found: T | null = null;
    try {
      found = this.moduleRef.get(type, { strict: false });
    } catch {
      // That app is not mounted in this app: remember it, and tell nobody there.
    }
    this.found.set(type, found);
    return found;
  }
}
