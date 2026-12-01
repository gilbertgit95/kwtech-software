import {
  POS_CUSTOMER_ARCHIVED,
  POS_CUSTOMER_UNAVAILABLE,
  pickerValueOfOrder,
  posCustomerLine,
  posCustomerShown,
} from '../src/react/view/customer.js';
import { isPosEventFor, type PosEvent } from '../src/server/pos.pubsub.js';

const now = (
  name: string,
  over: Partial<{ companyName: string | null; contact: string | null; archived: boolean }> = {},
) => ({
  name,
  companyName: null,
  contact: '0917 123 4567',
  archived: false,
  ...over,
});

describe('how an order’s customer is shown (#252)', () => {
  it('a walk-in: what was typed, as typed', () => {
    expect(posCustomerShown({ customerName: 'Ana', customerContact: '0917' })).toEqual({
      name: 'Ana',
      company: null,
      contact: '0917',
      linked: false,
      atTheTime: null,
      note: null,
    });
  });

  it('a linked order: TODAY’s values, nothing beside them when unchanged', () => {
    const shown = posCustomerShown({
      crmContactId: 'c',
      customerName: 'Mark Santos',
      customerContact: '0917 123 4567',
      customerNow: now('Mark Santos'),
      customerNowUnavailable: false,
    });
    expect(shown).toMatchObject({ name: 'Mark Santos', linked: true, atTheTime: null, note: null });
  });

  it('a rename shows the new name, and the old one "at the time"', () => {
    const shown = posCustomerShown({
      crmContactId: 'c',
      customerName: 'Mark Santos',
      customerCompanyName: 'Company A',
      customerContact: '0917 123 4567',
      customerNow: now('Mark A. Santos', { companyName: 'Company A' }),
      customerNowUnavailable: false,
    });
    expect(shown.name).toBe('Mark A. Santos');
    expect(shown.atTheTime).toBe('was Mark Santos (Company A) at the time');
  });

  it('a new number shows, and the old one "at the time"', () => {
    const shown = posCustomerShown({
      crmContactId: 'c',
      customerName: 'Mark',
      customerContact: '0917 000 0000',
      customerNow: now('Mark'),
      customerNowUnavailable: false,
    });
    expect(shown.atTheTime).toBe('was 0917 000 0000 at the time');
  });

  it('⚠ the CRM unreachable: the values at the time, saying so — never a blank', () => {
    const shown = posCustomerShown({
      crmContactId: 'c',
      customerName: 'Mark',
      customerNow: null,
      customerNowUnavailable: true,
    });
    expect(shown).toMatchObject({ name: 'Mark', note: POS_CUSTOMER_UNAVAILABLE });
  });

  it('archived since: still shown, marked', () => {
    const shown = posCustomerShown({
      crmContactId: 'c',
      customerName: 'Mark',
      customerNow: now('Mark', { archived: true }),
    });
    expect(shown.note).toBe(POS_CUSTOMER_ARCHIVED);
  });

  it('a list line names the company', () => {
    expect(
      posCustomerLine({ crmContactId: 'c', customerName: 'M', customerNow: now('Mark', { companyName: 'Company A' }) }),
    ).toBe('Mark (Company A)');
    expect(posCustomerLine({ customerName: null })).toBeNull();
  });

  it('a linked order opens its dialog with the entry it holds', () => {
    const value = pickerValueOfOrder({
      crmContactId: 'c',
      crmCompanyId: 'k',
      crmDetailId: 'd',
      customerName: 'Mark',
      customerNow: now('Mark', { companyName: 'Company A' }),
    });
    expect(value?.entry).toMatchObject({ contactId: 'c', companyId: 'k', companyName: 'Company A' });
    expect(value?.detailId).toBe('d');
    expect(pickerValueOfOrder({ customerName: 'Ana' })).toBeNull();
  });
});

describe('a CRM change on the POS’s live stream', () => {
  const viewer = { organizationId: 'org', workspaceId: 'ws' };
  const event = (over: Partial<PosEvent>): PosEvent => ({
    organizationId: 'org',
    workspaceId: 'ws',
    change: 'order',
    orderId: null,
    actorId: 'u',
    ...over,
  });

  it('reaches every store of the organization when it is about customers', () => {
    expect(isPosEventFor(event({ workspaceId: null, change: 'customers' }), viewer)).toBe(true);
    expect(isPosEventFor(event({ workspaceId: null, change: 'customers', organizationId: 'other' }), viewer)).toBe(
      false,
    );
  });

  it('⚠ fails closed: anything else with no workspace reaches nobody', () => {
    expect(isPosEventFor(event({ workspaceId: null, change: 'order' }), viewer)).toBe(false);
    expect(isPosEventFor(event({ workspaceId: 'other-ws' }), viewer)).toBe(false);
  });
});
