import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { NULL_POS_PUBSUB, POS_EVENT, type PosChange, type PosEvent, type PosPubSub } from './pos.pubsub.js';
import type { InScope } from './pos.repository.js';
import { POS_PUBSUB } from './pos.tokens.js';

/**
 * Announcing what just happened in a store.
 *
 * ⚠ AFTER THE COMMIT, NEVER INSIDE IT. A publish inside the transaction would
 * announce a change that a rollback then undoes.
 *
 * ⚠ AND IT MUST NOT FAIL THE WRITE. The sale was saved; the socket is an
 * enhancement. A pub/sub error that propagated would turn a saved sale into an
 * error, and the retry would ring it up again.
 */
@Injectable()
export class PosEventPublisher {
  private readonly logger = new Logger('PosEvents');

  constructor(@Optional() @Inject(POS_PUBSUB) private readonly pubsub?: PosPubSub) {}

  async changed(scope: InScope, change: PosChange, actorId: string, orderId: string | null = null): Promise<void> {
    const event: PosEvent = {
      organizationId: scope.organizationId,
      workspaceId: scope.workspaceId,
      change,
      orderId,
      actorId,
    };
    await this.publish(event);
  }

  /**
   * A customer changed in the CRM (#252): every store of the organization
   * re-reads the names it shows. Told by the app's CRM listener, after the
   * CRM's commit; it carries no names — the screens read again.
   */
  async customersChanged(organizationId: string, actorId: string): Promise<void> {
    await this.publish({ organizationId, workspaceId: null, change: 'customers', orderId: null, actorId });
  }

  private async publish(event: PosEvent): Promise<void> {
    try {
      await (this.pubsub ?? NULL_POS_PUBSUB).publish(POS_EVENT.changed, event);
    } catch (error) {
      this.logger.error(`A POS event could not be published: ${(error as Error).message}`);
    }
  }
}
