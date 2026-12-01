import {
  type ContactDraft,
  type ContactDuplicate,
  type ContactEntry,
  type ContactGroup,
  type ContactLink,
  type ContactLookup,
  type ContactPicking,
  type ContactRef,
  createContactPicking,
} from '@kwtech/module-kit';
import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { refusalError } from './booking.errors.js';
import type { BookingAppointmentRow, BookingPrismaClient, BookingWriteClient, InScope } from './booking.repository.js';
import { BOOKING_CUSTOMER_DIRECTORY, BOOKING_PRISMA, BOOKING_PRISMA_WRITE } from './booking.tokens.js';
import type { BookingCustomerDirectory } from './ports.js';

/** How many bookings the desk reads to find its recently used customers. */
const RECENT_BOOKINGS = 80;

/** The CRM reference a booking holds, or null when it is not linked. */
export function bookingContactRef(
  row: Pick<BookingAppointmentRow, 'crmContactId' | 'crmCompanyId' | 'crmDetailId'>,
): ContactRef | null {
  if (!row.crmContactId) return null;
  return { contactId: row.crmContactId, companyId: row.crmCompanyId, detailId: row.crmDetailId };
}

/**
 * The desk's customers, who are the CRM's contacts (#254): the picker's
 * search, recently used, duplicates and quick add; the link a staff booking
 * stores; the suggestions for a public request; and today's names for the
 * desk's screens and reminders, in one call.
 *
 * ⚠ STAFF ONLY. Guarded by booking's staff keys (the bindings); the public
 * resolver and `BookingPublicService` never inject this
 * (`test/public-surface.test.ts`).
 */
@Injectable()
export class BookingContactService {
  private readonly logger = new Logger('BookingContacts');
  private readonly picking: ContactPicking;

  constructor(
    @Inject(BOOKING_PRISMA) private readonly prisma: BookingPrismaClient,
    @Inject(BOOKING_PRISMA_WRITE) private readonly writes: BookingWriteClient,
    /** Unbound: names are typed in — see `BOOKING_CUSTOMER_DIRECTORY`. */
    @Optional() @Inject(BOOKING_CUSTOMER_DIRECTORY) directory?: BookingCustomerDirectory,
  ) {
    this.picking = createContactPicking(directory, {
      refuse: (reason) => refusalError(reason),
      warn: (message) => this.logger.warn(message),
    });
  }

  /** Live contacts matching the term; blank, the customers on the desk's latest linked bookings. */
  async search(scope: InScope, term: string): Promise<readonly ContactGroup[]> {
    return this.picking.search(scope.organizationId, term, () => this.recentIds(scope));
  }

  async duplicates(scope: InScope, draft: ContactDraft): Promise<readonly ContactDuplicate[]> {
    return this.picking.duplicates(scope.organizationId, draft);
  }

  /** A new CRM contact from the desk, under the CRM's caps and throttle. */
  async add(scope: InScope, actorId: string, draft: ContactDraft): Promise<ContactEntry> {
    return this.picking.add(scope, actorId, draft);
  }

  /** What a booking linked to this entry stores. Asked before the booking's own write. */
  async link(scope: InScope, pick: ContactRef): Promise<ContactLink> {
    return this.picking.link(scope.organizationId, pick);
  }

  /**
   * Contacts a public request may be (#250, "Booking"): the same phone or
   * e-mail, or a similar name — SHOWN TO STAFF ONLY, to link on confirming.
   * Never decided for them: the request stays unlinked until somebody picks.
   */
  async suggestions(
    scope: InScope,
    request: Pick<BookingAppointmentRow, 'customerName' | 'customerPhone' | 'customerEmail'>,
  ): Promise<readonly ContactDuplicate[]> {
    return this.picking.duplicates(scope.organizationId, {
      name: request.customerName,
      phone: request.customerPhone,
      email: request.customerEmail,
    });
  }

  /** Today's names for these bookings, in ONE call. Never throws: a screen shows the names on the bookings instead. */
  async lookup(scope: InScope, refs: readonly (ContactRef | null)[]): Promise<ContactLookup> {
    return this.picking.lookup(scope.organizationId, refs);
  }

  /**
   * A CRM merge (#256): every row in the organization that names `from`
   * names `to` instead; the values at the time are untouched. Safe to run
   * again: a second call finds none left.
   */
  async relink(organizationId: string, from: string, to: string): Promise<number> {
    const moved = await this.writes.bookingAppointment.updateMany({
      where: { organizationId, crmContactId: from },
      data: { crmContactId: to },
    });
    return moved.count;
  }

  private async recentIds(scope: InScope): Promise<readonly (string | null)[]> {
    const rows = await this.prisma.bookingAppointment.findMany({
      where: { ...scope, crmContactId: { not: null } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: RECENT_BOOKINGS,
    });
    return rows.map((row) => row.crmContactId);
  }
}
