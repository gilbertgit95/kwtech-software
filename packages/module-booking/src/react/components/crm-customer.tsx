'use client';

import { ContactPicker, type ContactPickerValue, cn } from '@kwtech/web-ui/react';
import { Link2, Unlink } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { BookingAppointmentView, BookingContactDuplicateView, BookingPickInput } from '../booking-client.js';
import type { BookingAppState } from '../booking-state.js';
import { useBookingAction } from '../use-booking-data.js';
import { useBookingContactPicker } from '../use-contact-picker.js';
import { bookingCustomerShown, bookingPickOf, isPublicRequest } from '../view/customer.js';
import { buttonClass } from './controls.js';
import { Alert } from './layout.js';

/**
 * WHO THE BOOKING IS IN THE CRM (#254), on its staff detail — and on a public
 * request, the place to link it while confirming.
 *
 * - **Linked:** who it is today, "was … at the time" when the booking's own
 *   details differ, and — to whoever manages bookings — change or unlink.
 * - **A public request not linked:** the contacts with the same phone or
 *   e-mail, or a similar name, offered to staff ONLY, to link with one press;
 *   or find anybody with the picker; or leave it unlinked. What the customer
 *   typed is never replaced: the public pages show only that.
 * - **A staff booking not linked** (a walk-in typed in): link it with the
 *   picker.
 *
 * Every refusal shows as it comes, in the server's words.
 */
export function CrmCustomer({
  state,
  booking,
  editable,
  onChanged,
}: {
  state: BookingAppState;
  booking: BookingAppointmentView;
  /** Whoever may manage bookings, and the booking not over yet. */
  editable: boolean;
  onChanged: () => Promise<void>;
}) {
  const { client, scope } = state;
  const picker = useBookingContactPicker(client, scope);
  const action = useBookingAction('Could not link the booking.');
  const [suggestions, setSuggestions] = useState<readonly BookingContactDuplicateView[] | null>(null);
  const shown = bookingCustomerShown(booking);
  const linked = booking.crmContactId !== null;
  const request = isPublicRequest(booking);

  // The suggestions are for a public request still to be linked — read once per request, staff only.
  useEffect(() => {
    if (linked || !request || !editable) return;
    let cancelled = false;
    client
      .requestSuggestions(scope, booking.id)
      .then((found) => {
        if (!cancelled) setSuggestions(found);
      })
      // A hint, never a blocker: without it the picker still links.
      .catch(() => {
        if (!cancelled) setSuggestions([]);
      });
    return () => {
      cancelled = true;
    };
  }, [client, scope, booking.id, linked, request, editable]);

  const link = async (pick: BookingPickInput | null) => {
    if (await action.run(() => client.linkCustomer(scope, booking.id, pick))) await onChanged();
  };
  const onPick = (value: ContactPickerValue | null) => {
    if (value) void link(bookingPickOf(value));
  };

  return (
    <section aria-label="In the CRM" className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3.5">
      <h3 className="text-sm font-semibold">In the CRM</h3>
      <Alert message={action.error} onDismiss={action.dismissError} />
      {linked ? (
        <div className="flex flex-col gap-0.5 text-sm">
          <span className="font-medium">
            {shown.name}
            {shown.company ? <span className="text-muted-foreground"> ({shown.company})</span> : null}
          </span>
          {shown.contact ? <span className="text-muted-foreground">{shown.contact}</span> : null}
          {shown.atTheTime || shown.note ? (
            <span className="text-xs text-muted-foreground">
              {[shown.atTheTime, shown.note].filter(Boolean).join(' · ')}
            </span>
          ) : null}
          {request ? (
            <span className="text-xs text-muted-foreground">
              The customer’s own page still shows what they typed: {booking.customerName}.
            </span>
          ) : null}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          {request
            ? 'Not linked. Link it to the person in the CRM — or leave it: a one-off booking need not be.'
            : 'Not linked: typed in as a walk-in.'}
        </p>
      )}

      {editable && !linked && suggestions && suggestions.length > 0 ? (
        <div className="flex flex-col gap-1.5 rounded-lg border border-border p-2">
          <p className="text-xs font-medium">Possibly the same person — only staff see this</p>
          {suggestions.flatMap((group) =>
            group.entries.map((entry) => (
              <div key={`${entry.contactId}:${entry.companyId ?? ''}`} className="flex min-h-11 items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-sm">
                  {entry.label}
                  <span className="text-xs text-muted-foreground"> · {entry.phone ?? entry.email ?? '—'}</span>
                </span>
                <button
                  type="button"
                  className={cn(buttonClass('secondary', 'sm'), 'shrink-0')}
                  disabled={action.busy}
                  onClick={() =>
                    void link({ crmContactId: entry.contactId, crmCompanyId: entry.companyId, crmDetailId: null })
                  }
                >
                  <Link2 aria-hidden="true" className="size-3.5" />
                  Link
                </button>
              </div>
            )),
          )}
        </div>
      ) : null}

      {editable ? (
        <div className="flex flex-col gap-1.5">
          <ContactPicker
            label={linked ? 'Somebody else' : 'Customer'}
            value={null}
            onChange={onPick}
            search={picker.search}
            adding={picker.adding}
            disabled={action.busy}
            placeholder={linked ? 'Change who it is: search the CRM' : 'Link: search name, company, phone or e-mail'}
          />
          {linked ? (
            <button
              type="button"
              className={cn(buttonClass('ghost', 'sm'), 'self-start')}
              disabled={action.busy}
              onClick={() => void link(null)}
            >
              <Unlink aria-hidden="true" className="size-3.5" />
              Unlink from the CRM
            </button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
