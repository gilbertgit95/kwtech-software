'use client';

import type { ContactPickerAdding, ContactPickerProps } from '@kwtech/web-ui/react';
import { useMemo } from 'react';
import type { BookingClient, BookingScopeView } from './booking-client.js';

/**
 * The web-ui `ContactPicker`'s callbacks, wired to booking's own STAFF
 * operations (#254): `bookingContacts`, `bookingContactDuplicates`,
 * `addBookingContact` — guarded by `booking:manage_appointments`. Never used
 * on a public page. Stable across renders.
 */
export function useBookingContactPicker(
  client: BookingClient,
  scope: BookingScopeView,
): { search: ContactPickerProps['search']; adding: ContactPickerAdding } {
  return useMemo(
    () => ({
      search: (text: string) => client.contacts(scope, text),
      adding: {
        duplicates: (draft) => client.contactDuplicates(scope, draft),
        create: (draft) => client.addContact(scope, draft),
      },
    }),
    [client, scope],
  );
}
