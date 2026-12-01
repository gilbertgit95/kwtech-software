import {
  type ContactPickerEntry,
  chosenDetail,
  contactInitials,
  detailChoiceLabel,
  draftFromSearch,
  duplicateReasonText,
  entryChip,
  entryHint,
  flattenEntries,
  highlightParts,
  looksLikeEmail,
  looksLikePhone,
  reachDetails,
} from '../src/react/contact-picker-rules.js';

function entry(over: Partial<ContactPickerEntry> = {}): ContactPickerEntry {
  return {
    contactId: 'c1',
    contactName: 'Mark Santos',
    companyId: null,
    companyName: null,
    title: '',
    label: 'Mark Santos (Personal)',
    phone: null,
    email: null,
    details: [],
    ...over,
  };
}

describe('highlightParts', () => {
  it('marks every word of the search, wherever it is in the name', () => {
    expect(highlightParts('Mark Santos', 'mar san')).toEqual([
      { text: 'Mar', match: true },
      { text: 'k ', match: false },
      { text: 'San', match: true },
      { text: 'tos', match: false },
    ]);
  });

  it('matches across case and accents, keeping the name as written', () => {
    expect(highlightParts('José', 'jose')).toEqual([{ text: 'José', match: true }]);
  });

  it('marks nothing for an empty search', () => {
    expect(highlightParts('Mark', '  ')).toEqual([{ text: 'Mark', match: false }]);
  });

  it('merges overlapping words into one run', () => {
    expect(highlightParts('Maria', 'mar ari')).toEqual([
      { text: 'Mari', match: true },
      { text: 'a', match: false },
    ]);
  });
});

describe('what a row says', () => {
  it('initials: first and last word', () => {
    expect(contactInitials('Mark A. Santos')).toBe('MS');
    expect(contactInitials('mark')).toBe('M');
    expect(contactInitials('  ')).toBe('?');
  });

  it('the chip is the company, else Personal', () => {
    expect(entryChip(entry())).toBe('Personal');
    expect(entryChip(entry({ companyName: 'Company A' }))).toBe('Company A');
  });

  it('the hint is the phone, else the e-mail', () => {
    expect(entryHint(entry({ phone: '0917', email: 'm@x.ph' }))).toBe('0917');
    expect(entryHint(entry({ email: 'm@x.ph' }))).toBe('m@x.ph');
    expect(entryHint(entry())).toBeNull();
  });

  it('flattens groups in the order shown, for the arrow keys', () => {
    const a = entry();
    const b = entry({ companyId: 'k', companyName: 'K' });
    const c = entry({ contactId: 'c2' });
    expect(
      flattenEntries([
        { contactId: 'c1', name: 'Mark', entries: [a, b] },
        { contactId: 'c2', name: 'M', entries: [c] },
      ]),
    ).toEqual([a, b, c]);
  });

  it('names why a duplicate is listed', () => {
    expect(duplicateReasonText(['same_phone', 'similar_name'])).toBe('same phone, similar name');
  });
});

describe('the add form, filled from the search', () => {
  it('a number goes in Phone', () => {
    expect(looksLikePhone('0917 123 4567')).toBe(true);
    expect(looksLikePhone('+63 (917) 123-4567')).toBe(true);
    expect(draftFromSearch(' 0917 123 4567 ')).toEqual({
      name: '',
      phone: '0917 123 4567',
      email: '',
      companyName: '',
    });
  });

  it('an address goes in E-mail', () => {
    expect(looksLikeEmail('mark@example.ph')).toBe(true);
    for (const text of ['mark', 'mark@', '@example.ph', 'mark@example', 'mark@example.', 'a@b@c.ph', 'ma rk@x.ph']) {
      expect(looksLikeEmail(text)).toBe(false);
    }
    // A long run of what used to make the regex backtrack is answered at once.
    expect(looksLikeEmail(`!@!.${'!.'.repeat(50_000)}x`)).toBe(true);
    expect(looksLikeEmail(`!@!.${'!.'.repeat(50_000)}`)).toBe(false);
    expect(draftFromSearch('mark@example.ph').email).toBe('mark@example.ph');
  });

  it('anything else is the name — three digits are not a phone', () => {
    expect(looksLikePhone('123')).toBe(false);
    expect(draftFromSearch('Mark 2')).toEqual({ name: 'Mark 2', phone: '', email: '', companyName: '' });
  });
});

describe('which number an entry uses', () => {
  const details = [
    { id: 'addr', kind: 'address', value: '12 Rizal St', label: '', primary: true },
    { id: 'mail', kind: 'email', value: 'm@x.ph', label: '', primary: true },
    { id: 'm2', kind: 'mobile', value: '0918', label: 'work', primary: false },
    { id: 'm1', kind: 'mobile', value: '0917', label: '', primary: true },
  ];

  it('offers reach kinds only, phones first and the primary first within a kind', () => {
    expect(reachDetails(entry({ details })).map((detail) => detail.id)).toEqual(['m1', 'm2', 'mail']);
  });

  it('uses the one chosen, else the primary phone', () => {
    expect(chosenDetail({ entry: entry({ details }), detailId: 'mail' })?.id).toBe('mail');
    expect(chosenDetail({ entry: entry({ details }), detailId: null })?.id).toBe('m1');
    // A number no longer among the entry's falls back too.
    expect(chosenDetail({ entry: entry({ details }), detailId: 'gone' })?.id).toBe('m1');
    expect(chosenDetail({ entry: entry(), detailId: null })).toBeNull();
  });

  it('reads a choice as its value, kind and label', () => {
    expect(detailChoiceLabel({ id: 'm2', kind: 'mobile', value: '0918', label: 'work', primary: false })).toBe(
      '0918 (Mobile, work)',
    );
    expect(detailChoiceLabel({ id: 'mail', kind: 'email', value: 'm@x.ph', label: '', primary: true })).toBe(
      'm@x.ph (E-mail)',
    );
  });
});
