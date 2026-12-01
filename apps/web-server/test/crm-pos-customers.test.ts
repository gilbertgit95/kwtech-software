import { facebookKind, planPosCustomerContact } from '../src/seed/seeders/crm-pos-customers.js';

const customer = (over: Partial<Parameters<typeof planPosCustomerContact>[0]> = {}) => ({
  name: 'Juan Dela Cruz',
  phone: null,
  email: null,
  facebookUrl: null,
  note: null,
  ...over,
});

describe('a POS customer as the CRM contact it becomes (#252)', () => {
  it('turns the phone, e-mail and Facebook link into details of those kinds', () => {
    const plan = planPosCustomerContact(
      customer({ phone: '0917 123 4567', email: 'juan@example.com', facebookUrl: 'https://facebook.com/juan' }),
      'Main store',
    );
    expect(plan.details.map((detail) => [detail.kind, detail.value])).toEqual([
      ['mobile', '0917 123 4567'],
      ['email', 'juan@example.com'],
      ['facebook', 'https://facebook.com/juan'],
    ]);
    expect(plan.note).toBe('');
    expect(plan.nameKey).toBe('juan dela cruz');
  });

  it('a Messenger link is a Messenger detail', () => {
    expect(facebookKind('https://m.me/juan')).toBe('messenger');
    expect(facebookKind('https://www.messenger.com/t/juan')).toBe('messenger');
    expect(facebookKind('https://facebook.com/juan')).toBe('facebook');
  });

  it('⚠ loses nothing: a detail the CRM refuses goes into the note, as typed, marked with its store', () => {
    const plan = planPosCustomerContact(customer({ phone: 'call the shop', note: 'Pays on Fridays' }), 'Main store');
    expect(plan.details).toEqual([]);
    expect(plan.note).toBe("From Main store's point of sale: Pays on Fridays\nPhone: call the shop");
  });

  it('keeps the name as it was, and matches nobody by it (no detail, no match key)', () => {
    const plan = planPosCustomerContact(customer({ name: '  Mark  ' }), 'Branch');
    expect(plan.name).toBe('Mark');
    expect(plan.details).toEqual([]);
  });
});
