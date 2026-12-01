import {
  POS_CONTACT_LINE_KINDS,
  posChosenDetail,
  posCustomerRefKey,
  posOrderCustomerRef,
  posRecentContactIds,
} from '../src/domain/customers.js';

const detail = (id: string, kind: string, primary = false) => ({ id, kind, value: `${kind}-${id}`, primary });

describe('the contact line an order copies from a CRM entry (#252)', () => {
  const details = [
    detail('a', 'address', true),
    detail('e', 'email', true),
    detail('t', 'telephone', true),
    detail('m2', 'mobile'),
    detail('m1', 'mobile', true),
  ];

  it('is the one picked, when it is one of the entry’s', () => {
    expect(posChosenDetail(details, 'e')?.id).toBe('e');
  });

  it('is otherwise the primary mobile, then a telephone, then an e-mail', () => {
    expect(posChosenDetail(details, null)?.id).toBe('m1');
    expect(
      posChosenDetail(
        details.filter((d) => d.kind !== 'mobile'),
        null,
      )?.id,
    ).toBe('t');
    expect(posChosenDetail([detail('e', 'email'), detail('f', 'facebook', true)], null)?.id).toBe('e');
  });

  it('⚠ falls back when the picked one is gone, and is never an address', () => {
    expect(posChosenDetail(details, 'archived-since')?.id).toBe('m1');
    expect(posChosenDetail(details, 'a')?.id).toBe('m1');
    expect(posChosenDetail([detail('a', 'address', true)], null)).toBeNull();
  });

  it('reaches for the kinds in the CRM’s own order (a copy of CRM_CONTACT_LINE_KINDS, pinned by value)', () => {
    expect(POS_CONTACT_LINE_KINDS).toEqual([
      'mobile',
      'telephone',
      'email',
      'messenger',
      'facebook',
      'viber',
      'whatsapp',
      'telegram',
      'instagram',
    ]);
  });
});

describe('an order’s CRM reference', () => {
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

  it('keys "Mark (Personal)" and "Mark (Company A)" apart', () => {
    const personal = posCustomerRefKey({ contactId: 'c', companyId: null, detailId: null });
    const atCompany = posCustomerRefKey({ contactId: 'c', companyId: 'k', detailId: null });
    expect(personal).not.toBe(atCompany);
  });
});

describe('recently used customers', () => {
  it('are distinct, newest first, walk-ins skipped, at most the cap', () => {
    expect(posRecentContactIds(['b', null, 'a', 'b', 'c'], 2)).toEqual(['b', 'a']);
    expect(posRecentContactIds([null, null])).toEqual([]);
  });
});
