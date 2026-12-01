/**
 * The narrow slice of a pub/sub engine the CRM needs — declared structurally,
 * a deliberate copy of the other modules' ports: importing theirs would make
 * this module depend on another. The app's one engine satisfies all of them.
 */
export interface CrmPubSub {
  publish(trigger: string, payload: unknown): Promise<void>;
  asyncIterableIterator<T>(triggers: string | readonly string[]): AsyncIterableIterator<T>;
}

/**
 * A no-op engine, for a host that mounts the CRM without subscriptions.
 * Subscribing returns a stream that ENDS rather than one that hangs.
 */
export const NULL_CRM_PUBSUB: CrmPubSub = {
  async publish() {
    // Deliberately nothing.
  },
  async *asyncIterableIterator<T>(): AsyncIterableIterator<T> {
    // Deliberately empty.
  },
};
