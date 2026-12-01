import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { CRM_EVENT, type CrmChangeEvent } from '../domain/events.js';
import { type CrmPubSub, NULL_CRM_PUBSUB } from './crm.pubsub.js';
import { CRM_CHANGE_LISTENER, CRM_PUBSUB } from './crm.tokens.js';
import type { CrmChangeListener } from './ports.js';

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

  constructor(
    @Optional() @Inject(CRM_PUBSUB) private readonly pubsub?: CrmPubSub,
    /** Unbound: the other apps see a change on their next read — see `CRM_CHANGE_LISTENER`. */
    @Optional() @Inject(CRM_CHANGE_LISTENER) private readonly listener?: CrmChangeListener,
  ) {}

  async changed(event: CrmChangeEvent): Promise<void> {
    try {
      await (this.pubsub ?? NULL_CRM_PUBSUB).publish(CRM_EVENT.changed, event);
    } catch (error) {
      this.logger.error(`A CRM event could not be published: ${(error as Error).message}`);
    }
    if (!this.listener) return;
    try {
      await this.listener.crmChanged(event);
    } catch (error) {
      this.logger.error(`The other apps could not be told of a CRM change: ${(error as Error).message}`);
    }
  }
}
