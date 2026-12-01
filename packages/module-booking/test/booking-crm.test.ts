import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { bookingEventFor } from '../src/domain/events.js';
import { ANA, harness, manila, SCOPE, shop } from './harness.js';

/** "Mark" in the CRM: personal, with a mobile and an e-mail. */
function markInCrm(h: ReturnType<typeof harness>) {
  h.crm?.put({
    contactId: 'mark',
    contactName: 'Mark Santos',
    companyId: null,
    companyName: null,
    details: [
      { id: 'mark-m', kind: 'mobile', value: '0917 123 4567', label: '', primary: true },
      { id: 'mark-e', kind: 'email', value: 'mark@example.ph', label: '', primary: true },
    ],
  });
}

describe('staff bookings from the CRM (#254)', () => {
  it('a pick becomes the customer: the references, and its values at the time', async () => {
    const h = harness();
    markInCrm(h);
    const ids = await shop(h);
    const link = await h.contacts.link(SCOPE, { contactId: 'mark', companyId: null, detailId: 'mark-e' });
    const made = await h.writes.create(
      SCOPE,
      ANA,
      { ...ids, startsAt: manila('10:00'), customerName: 'typed but ignored', note: 'Haircut' },
      link,
    );
    expect(made).toMatchObject({
      crmContactId: 'mark',
      customerName: 'Mark Santos',
      customerPhone: null,
      customerEmail: 'mark@example.ph',
      note: 'Haircut',
    });
  });

  it('shows today’s name to staff after a rename, and keeps the one on the booking', async () => {
    const h = harness();
    markInCrm(h);
    const ids = await shop(h);
    const link = await h.contacts.link(SCOPE, { contactId: 'mark', companyId: null, detailId: null });
    const made = await h.writes.create(SCOPE, ANA, { ...ids, startsAt: manila('10:00'), customerName: 'x' }, link);
    h.crm?.rename('mark', 'Mark A. Santos');
    const shown = await h.resolver.bookingAppointment(SCOPE.organizationId, SCOPE.workspaceId, made.id);
    expect([shown?.customerName, shown?.customerNow?.name]).toEqual(['Mark Santos', 'Mark A. Santos']);
  });

  it('⚠ linking a PUBLIC REQUEST adds the references and never replaces what the customer typed', async () => {
    const h = harness();
    markInCrm(h);
    const ids = await shop(h);
    const request = await h.writes.request(
      SCOPE,
      { ...ids, startsAt: manila('11:00'), customerName: 'Marky', customerPhone: '0917 123 4567' },
      'hash',
    );
    const link = await h.contacts.link(SCOPE, { contactId: 'mark', companyId: null, detailId: null });
    const linked = await h.writes.linkCustomer(SCOPE, ANA, request.id, link);
    expect(linked).toMatchObject({ crmContactId: 'mark', customerName: 'Marky', customerPhone: '0917 123 4567' });
    const unlinked = await h.writes.linkCustomer(SCOPE, ANA, request.id, null);
    expect(unlinked).toMatchObject({ crmContactId: null, customerName: 'Marky' });
  });

  it('a CRM merge moves every booking naming one contact to another (#256)', async () => {
    const h = harness();
    markInCrm(h);
    const ids = await shop(h);
    const link = await h.contacts.link(SCOPE, { contactId: 'mark', companyId: null, detailId: null });
    await h.writes.create(SCOPE, ANA, { ...ids, startsAt: manila('10:00'), customerName: 'x' }, link);
    expect(await h.contacts.relink(SCOPE.organizationId, 'mark', 'mark-kept')).toBe(1);
    expect(await h.contacts.relink(SCOPE.organizationId, 'mark', 'mark-kept')).toBe(0);
  });

  it('a CRM change reaches every workspace of the organization; nothing else does without one', () => {
    const viewer = { organizationId: 'org', workspaceId: 'ws' };
    expect(bookingEventFor({ organizationId: 'org', workspaceId: null, change: 'contacts' }, viewer)).toBe('contacts');
    expect(bookingEventFor({ organizationId: 'org', workspaceId: null, change: 'appointment' }, viewer)).toBeNull();
    expect(bookingEventFor({ organizationId: 'other', workspaceId: null, change: 'contacts' }, viewer)).toBeNull();
  });
});

describe('⚠ the public booking link never touches the CRM (#250, "Booking")', () => {
  const read = (file: string) => readFileSync(join(__dirname, '..', 'src', 'server', file), 'utf8');

  it('neither the public resolver nor the public service reaches the CRM', () => {
    for (const file of ['graphql/booking-public.resolver.ts', 'booking-public.service.ts']) {
      const source = read(file);
      expect([
        file,
        /BookingContactService|BOOKING_CUSTOMER_DIRECTORY|crmContactId|crmCompanyId/u.test(source),
      ]).toEqual([file, false]);
    }
  });

  it('the public answer carries no CRM field', () => {
    const types = read('graphql/booking.types.ts');
    // Every public type: what a stranger's page can be told.
    const publicTypes = [
      ...types.matchAll(/@ObjectType\('BookingPublic[^']*'\)\s*export class \w+ \{([\s\S]*?)\n\}/gu),
    ];
    expect(publicTypes.length).toBeGreaterThan(0);
    for (const [, body] of publicTypes) expect(/crm|customerNow/u.test(body ?? '')).toBe(false);
  });
});
