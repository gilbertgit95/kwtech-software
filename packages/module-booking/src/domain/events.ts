/**
 * Who hears about a change in the booking app, and as what.
 *
 * Every booking in a workspace is open to everybody holding `booking:read`
 * there — there is no private booking — so the filter is the WORKSPACE alone.
 * The subscription is authorised once, by its binding to that key.
 */

/**
 * What changed.
 *
 *   appointment — a booking: made, moved, cancelled, marked
 *   catalogue   — services, resources, hours or exceptions (so the slots did too)
 *   settings    — the workspace's booking settings
 *   contacts    — a customer changed in the CRM (#254): staff screens re-read
 *                 the names. Sent for the whole ORGANIZATION (`workspaceId`
 *                 null), because CRM contacts are the organization's.
 */
export type BookingEventChange = 'appointment' | 'catalogue' | 'settings' | 'contacts';

/** The facts a delivery decision reads. */
export interface BookingEventFacts {
  organizationId: string;
  /** Null: every workspace of the organization — only ever for `contacts`. */
  workspaceId: string | null;
  change: BookingEventChange;
}

/** Who is listening, on which workspace. */
export interface BookingEventViewer {
  organizationId: string;
  workspaceId: string;
}

/** What the viewer is told to read again, or null: this workspace is not theirs to hear about. */
export function bookingEventFor(event: BookingEventFacts, viewer: BookingEventViewer): BookingEventChange | null {
  if (event.organizationId !== viewer.organizationId) return null;
  // ⚠ Organization-wide ONLY for a CRM change: anything else with no workspace reaches nobody (fail closed).
  if (event.workspaceId === null) return event.change === 'contacts' ? 'contacts' : null;
  return event.workspaceId === viewer.workspaceId ? event.change : null;
}
