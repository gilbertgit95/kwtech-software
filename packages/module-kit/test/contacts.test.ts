import {
  CONTACT_ARCHIVED_NOTE,
  CONTACT_LINE_KINDS,
  CONTACT_LOOKUP_UNAVAILABLE,
  CONTACT_UNAVAILABLE_NOTE,
  type ContactEntry,
  chosenContactDetail,
  contactLinkOf,
  contactLookupOf,
  contactNowOf,
  contactRefKey,
  contactShown,
  recentContactIds,
} from '../src/contacts.js';

const detail = (id: string, kind: string, primary = false) => ({
  id,
  kind,
  value: `${kind}-${id}`,
  label: '',
  primary,
});

describe('the contact line a record copies from a CRM entry (#250)', () => {
  const details = [
    detail('a', 'address', true),
    detail('e', 'email', true),
    detail('t', 'telephone', true),
    detail('m2', 'mobile'),
    detail('m1', 'mobile', true),
  ];

  it('is the one picked, when it is one of the entry’s', () => {
    expect(chosenContactDetail(details, 'e')?.id).toBe('e');
  });

  it('is otherwise the primary mobile, then a telephone, then an e-mail', () => {
    expect(chosenContactDetail(details, null)?.id).toBe('m1');
    expect(
      chosenContactDetail(
        details.filter((d) => d.kind !== 'mobile'),
        null,
      )?.id,
    ).toBe('t');
    expect(chosenContactDetail([detail('e', 'email'), detail('f', 'facebook', true)], null)?.id).toBe('e');
  });

  it('⚠ falls back when the picked one is gone, and is never an address', () => {
    expect(chosenContactDetail(details, 'archived-since')?.id).toBe('m1');
    expect(chosenContactDetail(details, 'a')?.id).toBe('m1');
    expect(chosenContactDetail([detail('a', 'address', true)], null)).toBeNull();
  });

  it('reaches for the kinds in the CRM’s own order (`CRM_CONTACT_LINE_KINDS`, pinned by value there too)', () => {
    expect(CONTACT_LINE_KINDS).toEqual([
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

describe('a link and its lookups', () => {
  const entry: ContactEntry = {
    contactId: 'c',
    contactName: 'Mark',
    companyId: 'k',
    companyName: 'Company A',
    title: '',
    label: 'Mark (Company A)',
    phone: '02 8123',
    email: null,
    details: [detail('t', 'telephone', true)],
  };

  it('stores the references and the values at the time; a stray detail falls back', () => {
    expect(contactLinkOf(entry, 'not-his')).toEqual({
      contactId: 'c',
      companyId: 'k',
      detailId: 't',
      name: 'Mark',
      companyName: 'Company A',
      contact: 'telephone-t',
    });
  });

  it('keys "Mark (Personal)" and "Mark (Company A)" apart', () => {
    expect(contactRefKey({ contactId: 'c', companyId: null, detailId: null })).not.toBe(
      contactRefKey({ contactId: 'c', companyId: 'k', detailId: null }),
    );
  });

  it('finds today’s values again, and says when the CRM could not be asked', () => {
    const ref = { contactId: 'c', companyId: null, detailId: null };
    const lookup = contactLookupOf([
      {
        ...ref,
        contactName: 'Mark A.',
        contactArchived: false,
        companyName: null,
        companyArchived: false,
        contact: '0917',
      },
    ]);
    expect(contactNowOf(ref, lookup)).toEqual({
      now: { name: 'Mark A.', companyName: null, contact: '0917', archived: false },
      unavailable: false,
    });
    expect(contactNowOf(ref, CONTACT_LOOKUP_UNAVAILABLE)).toEqual({ now: null, unavailable: true });
    expect(contactNowOf(null, lookup)).toEqual({ now: null, unavailable: false });
  });

  it('recently used: distinct, newest first, unlinked skipped, capped', () => {
    expect(recentContactIds(['b', null, 'a', 'b', 'c'], 2)).toEqual(['b', 'a']);
  });
});

describe('how a linked person is shown (#250, "Live AND historical")', () => {
  const atTime = { name: 'Mark Santos', company: 'Company A', contact: '0917 000 0000' };

  it('typed text is shown as typed', () => {
    expect(contactShown({ linked: false, atTime, now: null })).toMatchObject({ name: 'Mark Santos', linked: false });
  });

  it('today’s values, and what changed "at the time"', () => {
    const shown = contactShown({
      linked: true,
      atTime,
      now: { name: 'Mark A. Santos', companyName: 'Company A', contact: '0917 111 1111', archived: false },
    });
    expect(shown.name).toBe('Mark A. Santos');
    expect(shown.atTheTime).toBe('was Mark Santos (Company A), 0917 000 0000 at the time');
  });

  it('nothing beside them when nothing changed', () => {
    const now = { name: 'Mark Santos', companyName: 'Company A', contact: '0917 000 0000', archived: false };
    expect(contactShown({ linked: true, atTime, now }).atTheTime).toBeNull();
  });

  it('⚠ the CRM unreachable: the values at the time, saying so', () => {
    expect(contactShown({ linked: true, atTime, now: null })).toMatchObject({
      name: 'Mark Santos',
      note: CONTACT_UNAVAILABLE_NOTE,
    });
  });

  it('archived since: still shown, marked', () => {
    const now = { name: 'Mark Santos', companyName: 'Company A', contact: null, archived: true };
    expect(contactShown({ linked: true, atTime, now }).note).toBe(CONTACT_ARCHIVED_NOTE);
  });
});
