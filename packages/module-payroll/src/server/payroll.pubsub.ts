/**
 * The narrow slice of a pub/sub engine payroll needs — declared structurally,
 * a deliberate copy of the other modules' ports. The app's one engine
 * satisfies them all.
 */
export interface PayrollPubSub {
  publish(trigger: string, payload: unknown): Promise<void>;
  asyncIterableIterator<T>(triggers: string | readonly string[]): AsyncIterableIterator<T>;
}

/** The one trigger, for every workspace. Each event carries its workspace, and every subscriber filters. */
export const PAYROLL_EVENT = {
  changed: 'payroll.changed',
} as const;

/**
 * One change, as it travels.
 *
 * ⚠ IDS ONLY, NEVER PAY. No amounts and no names: the screen reads again
 * through the guarded queries, so nobody learns a colleague's pay from an
 * event. JSON-safe, for Redis.
 */
export interface PayrollEvent {
  organizationId: string;
  /** Null: every workspace of the organization — only for a CRM change (names). */
  workspaceId: string | null;
  /** The run that changed, or null (an employee, the settings, names). */
  runId: string | null;
  actorId: string;
}

/** Whether an event is for a subscriber in this workspace. */
export function isPayrollEventFor(
  event: PayrollEvent,
  viewer: { organizationId: string; workspaceId: string },
): boolean {
  if (event.organizationId !== viewer.organizationId) return false;
  return event.workspaceId === null || event.workspaceId === viewer.workspaceId;
}

/** A no-op engine. Subscribing returns a stream that ENDS rather than one that hangs. */
export const NULL_PAYROLL_PUBSUB: PayrollPubSub = {
  async publish() {
    // Deliberately nothing.
  },
  async *asyncIterableIterator<T>(): AsyncIterableIterator<T> {
    // Deliberately empty.
  },
};
