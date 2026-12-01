import { posOrderCustomerRef } from '../src/domain/customers.js';

describe('an order’s CRM reference (#252)', () => {
  it('is null for a walk-in', () => {
    expect(posOrderCustomerRef({ crmContactId: null, crmCompanyId: null, crmDetailId: null })).toBeNull();
  });

  it('keeps the company and the detail picked', () => {
    expect(posOrderCustomerRef({ crmContactId: 'c', crmCompanyId: 'k', crmDetailId: 'd' })).toEqual({
      contactId: 'c',
      companyId: 'k',
      detailId: 'd',
    });
  });
});
