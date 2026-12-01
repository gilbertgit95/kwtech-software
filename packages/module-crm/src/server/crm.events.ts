import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { CRM_EVENT, type CrmChangeEvent } from '../domain/events.js';
import { type CrmPubSub, NULL_CRM_PUBSUB } from './crm.pubsub.js';
import { CRM_PUBSUB } from './crm.tokens.js';

/**
 * Announcing a change to a contact or company.
 *
 * ⚠ AFTER THE COMMIT, NEVER INSIDE IT: a publish inside the transaction would
 * announce a change a rollback then undoes.
 *
 * ⚠ AND IT MUST NOT FAIL THE WRITE. The record was saved; the socket is an
 * enhancement.
 */
@Injectable()
export class CrmEventPublisher {
  private readonly logger = new Logger('CrmEvents');

  constructor(@Optional() @Inject(CRM_PUBSUB) private readonly pubsub?: CrmPubSub) {}

  async changed(event: CrmChangeEvent): Promise<void> {
    try {
      await (this.pubsub ?? NULL_CRM_PUBSUB).publish(CRM_EVENT.changed, event);
    } catch (error) {
      this.logger.error(`A CRM event could not be published: ${(error as Error).message}`);
    }
  }
}
