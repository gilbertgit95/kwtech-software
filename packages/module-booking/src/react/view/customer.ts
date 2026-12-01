import { type ContactShown, contactLabel, contactShown } from '@kwtech/module-kit';
import type { ContactPickerValue } from '@kwtech/web-ui/react';
import type { BookingAppointmentView, BookingPickInput } from '../booking-client.js';

/**
 * WHO A BOOKING IS FOR, ON STAFF SCREENS (#254): what the CRM says TODAY for a
 * linked booking, and the details on the booking beside it when they differ —
 * module-kit's `contactShown`. A booking not linked shows what is on it.
 *
 * ⚠ STAFF ONLY. The public pages show the typed details and nothing else.
 */
export function bookingCustomerShown(
  booking: Pick<
    BookingAppointmentView,
    | 'crmContactId'
    | 'customerName'
    | 'customerCompanyName'
    | 'customerPhone'
    | 'customerEmail'
    | 'customerNow'
    | 'customerNowUnavailable'
  >,
): ContactShown {
  return contactShown({
    linked: Boolean(booking.crmContactId) || booking.customerNow !== null || booking.customerNowUnavailable,
    atTime: {
      name: booking.customerName,
      company: booking.customerCompanyName,
      contact: booking.customerPhone ?? booking.customerEmail,
    },
    now: booking.customerNow,
  });
}

/** "Mark (Company A)", or the name on the booking. */
export function bookingCustomerLine(booking: Parameters<typeof bookingCustomerShown>[0]): string {
  const shown = bookingCustomerShown(booking);
  return contactLabel(shown.name, shown.company);
}

/** What the server takes for a picked entry. */
export function bookingPickOf(value: ContactPickerValue | null): BookingPickInput | null {
  if (!value) return null;
  return { crmContactId: value.entry.contactId, crmCompanyId: value.entry.companyId, crmDetailId: value.detailId };
}

/** Whether a booking was asked for on the public page: its typed details are the customer's, forever. */
export function isPublicRequest(booking: Pick<BookingAppointmentView, 'createdById'>): boolean {
  return booking.createdById === null;
}
