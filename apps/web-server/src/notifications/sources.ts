import type { NotificationSource } from '@kwtech/module-notification';

/**
 * The kinds of notification THIS app sends, declared once.
 *
 * `module-notification` refuses a send naming a source that is not here, so a
 * raw key never reaches a screen, and the preferences page can list every
 * source by its label. The module adds `platform` itself (the compose screen).
 *
 * ⚠ Add a source in the same change as the producer that uses it. A source
 * declared with no producer is a switch on the preferences page that does
 * nothing.
 *
 * `mutable: false` is for what must always arrive: security notices, and
 * billing's warnings that access is about to end (`billing.reminder`). Each
 * producer reaches this through a port its own module declares (PLAN §9).
 */
export const NOTIFICATION_SOURCES: readonly NotificationSource[] = [
  /*
   * The dev-only demo script (`notify:demo`) sends under this, so the inbox can
   * be seen working before any real producer exists. Harmless in production:
   * nothing else sends under it.
   */
  { key: 'demo', label: 'Demo', mutable: true },

  /*
   * Task boards (`./task/notifier.ts`): somebody assigned you, and somebody
   * commented on a task you are on. Two sources because they are two things a
   * person may want to hear about differently — a busy thread is worth muting,
   * being handed work rarely is.
   *
   * And a third, sent by nobody: the `task.due_today` background process, on
   * the day a task is due. Its own source so a person can keep the reminders
   * and mute the chatter, or the other way round.
   */
  { key: 'task.assigned', label: 'Tasks: assigned to you', mutable: true },
  { key: 'task.comment', label: 'Tasks: comments', mutable: true },
  { key: 'task.due', label: 'Tasks: due today', mutable: true },

  /*
   * Files (`./file/notifier.ts`): somebody shared a file with you by name.
   * Mutable: a person sent many files can stop hearing about each.
   */
  { key: 'file.shared', label: 'Files: shared with you', mutable: true },

  /*
   * Payroll (`./payroll/notifier.ts`, #289): a run you are on was paid, and
   * your payslip is ready. Never the amount. Mutable — the payslip is on My
   * payslips whether or not anybody is told.
   */
  { key: 'payroll.paid', label: 'Payroll: your payslip is ready', mutable: true },

  /*
   * Booking (`./booking/notifier.ts`), sent by nobody: the
   * `booking.upcoming_sessions` background process, shortly before a confirmed
   * booking starts. Mutable — and a workspace can turn the reminders off for
   * everybody in its booking settings.
   */
  { key: 'booking.upcoming', label: 'Bookings: starting soon', mutable: true },
  /*
   * And two for what a CUSTOMER did on the public booking page or their manage
   * link: asked for a booking (which waits for the desk and holds its time),
   * and cancelled or moved one. Apart, because a request asks for an answer
   * and the other is news.
   */
  { key: 'booking.request', label: 'Bookings: requests to confirm', mutable: true },
  { key: 'booking.customer', label: 'Bookings: cancelled or moved by the customer', mutable: true },

  /*
   * Platform billing (`./platform-billing/notifier.ts`, #95). Three sources:
   * - the daily check's countdown, overdue days and expiry. NOT mutable: it
   *   is the only warning before an organization loses access, and muting it
   *   would let that arrive unannounced;
   * - a request's steps (approved, rejected, kept as credit, details still
   *   missing), to the organization's owner and admins;
   * - what approvers have to check: a new request, new payment details, and
   *   the daily count of requests waiting more than a day.
   */
  { key: 'billing.reminder', label: 'Billing: renewal and expiry reminders', mutable: false },
  { key: 'billing.request', label: 'Billing: your requests', mutable: true },
  { key: 'billing.approvals', label: 'Billing: requests to approve', mutable: true },

  /*
   * The CRM (`./crm/notifier.ts`, #284): your account was linked to a contact,
   * or unlinked. NOT mutable: the link decides what the apps show you as your
   * own (your payslips, #283), so a change to it always arrives, like a
   * security notice.
   */
  { key: 'crm.account_link', label: 'CRM: your account linked to a contact', mutable: false },
];
