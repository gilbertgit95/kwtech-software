import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { NULL_PAYROLL_PUBSUB, PAYROLL_EVENT, type PayrollEvent, type PayrollPubSub } from './payroll.pubsub.js';
import { PAYROLL_PUBSUB } from './payroll.tokens.js';

/**
 * Announcing a change. ⚠ AFTER THE COMMIT, never inside it, and it never
 * fails the write: the record was saved, the socket is an enhancement.
 */
@Injectable()
export class PayrollEventPublisher {
  private readonly logger = new Logger('PayrollEvents');

  constructor(@Optional() @Inject(PAYROLL_PUBSUB) private readonly pubsub?: PayrollPubSub) {}

  async changed(event: PayrollEvent): Promise<void> {
    try {
      await (this.pubsub ?? NULL_PAYROLL_PUBSUB).publish(PAYROLL_EVENT.changed, event);
    } catch (error) {
      this.logger.error(`A payroll event could not be published: ${(error as Error).message}`);
    }
  }
}
