import { PosEventPublisher } from '@kwtech/module-basic-pos/server';
import type { CrmChangeEvent } from '@kwtech/module-crm';
import type { CrmChangeListener } from '@kwtech/module-crm/server';
import type { ModuleRef } from '@nestjs/core';

/**
 * A contact or company changed in the CRM, after its commit: every app that
 * shows CRM names re-reads them on its open screens (#252, "Live"). Relayed
 * as each app's OWN event, because each app's screens listen to their own
 * stream and nothing else — the POS's `customers`, for the whole organization.
 *
 * ## ⚠ WHY IT FINDS THE PUBLISHERS LATE, through `ModuleRef`
 *
 * The POS imports the CRM's module (its customer picker reads the CRM's
 * directory, `pos/contact-directory.ts`). For the CRM to inject the POS's
 * publisher it would have to import the POS's module too: a cycle Nest refuses
 * at boot. So this looks each publisher up the first time it is needed, as
 * `stock/pos-stock-bridge.ts` does; by then every module is built. An app that
 * is not mounted is simply not told.
 *
 * ⚠ NO CONTENT: the events carry the organization only, and each screen reads
 * the names again through its own guarded queries.
 */
export class CrmToAppsChangeListener implements CrmChangeListener {
  private pos: PosEventPublisher | null | undefined;

  constructor(private readonly moduleRef: ModuleRef) {}

  async crmChanged(event: CrmChangeEvent): Promise<void> {
    await this.findPos()?.customersChanged(event.organizationId, event.actorId);
  }

  private findPos(): PosEventPublisher | null {
    if (this.pos !== undefined) return this.pos;
    let found: PosEventPublisher | null = null;
    try {
      found = this.moduleRef.get(PosEventPublisher, { strict: false });
    } catch {
      // The POS is not mounted in this app: remember it, and tell nobody.
    }
    this.pos = found;
    return found;
  }
}
