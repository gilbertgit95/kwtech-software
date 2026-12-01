import {
  crmAccountKey,
  crmDetailHref,
  crmPhoneKey,
  crmSearchDetailKey,
  planPrimary,
  prepareCrmDetail,
} from '../src/domain/details.js';
import { crmDuplicateNameProbes, crmNameLikeness, rankCrmDuplicates } from '../src/domain/duplicates.js';
import { crmEntryHint, crmEntryLabel, crmPickEntries } from '../src/domain/entries.js';
import { crmFieldChanges, crmNameHistory } from '../src/domain/history.js';
import { crmInitials, crmNameKey, prepareCrmName, prepareCrmNote, prepareCrmTitle } from '../src/domain/names.js';
import {
  crmPageSize,
  crmSearchTokens,
  decodeCrmCursor,
  encodeCrmCursor,
  escapeLikePattern,
} from '../src/domain/search.js';

describe('names', () => {
  it('tidies spaces and keys without case or accents', () => {
    expect(prepareCrmName('  José   Santos ')).toEqual({ name: 'José Santos', nameKey: 'jose santos' });
    expect(crmNameKey('ÑOÑO  Reyes')).toBe('nono reyes');
  });

  it('refuses an empty name, a too long one, and invisible formatting', () => {
    expect(prepareCrmName('   ')).toEqual({ refused: 'invalid' });
    expect(prepareCrmName('x'.repeat(121))).toEqual({ refused: 'invalid' });
    expect(prepareCrmName('Ma​rk')).toEqual({ refused: 'invalid' });
    expect(prepareCrmName('Mark‮skraM')).toEqual({ refused: 'invalid' });
  });

  it('keeps a note’s line breaks and allows it empty', () => {
    expect(prepareCrmNote(' line one\nline two ')).toEqual({ note: 'line one\nline two' });
    expect(prepareCrmNote('')).toEqual({ note: '' });
    expect(prepareCrmTitle('  Owner ')).toEqual({ title: 'Owner' });
  });

  it('makes initials for an avatar', () => {
    expect(crmInitials('Mark A. Santos')).toBe('MS');
    expect(crmInitials('Ünal')).toBe('Ü');
    expect(crmInitials('')).toBe('?');
  });
});

describe('details', () => {
  it('folds Philippine numbers so one number is one key', () => {
    expect(crmPhoneKey('+63 917 123 4567')).toBe('09171234567');
    expect(crmPhoneKey('0917-123-4567')).toBe('09171234567');
    expect(crmPhoneKey('917 123 4567')).toBe('09171234567');
    expect(crmPhoneKey('(02) 8123 4567')).toBe('0281234567');
  });

  it('checks a phone and an e-mail, and names the problem', () => {
    expect(prepareCrmDetail('mobile', 'call me')).toEqual({ refused: 'not_a_phone' });
    expect(prepareCrmDetail('mobile', '12')).toEqual({ refused: 'not_a_phone' });
    expect(prepareCrmDetail('email', 'mark@')).toEqual({ refused: 'not_an_email' });
    expect(prepareCrmDetail('email', ' Mark@Example.com ')).toEqual({
      kind: 'email',
      value: 'Mark@Example.com',
      valueKey: 'mark@example.com',
      label: '',
    });
    expect(prepareCrmDetail('fax', '123')).toEqual({ refused: 'invalid_kind' });
    expect(prepareCrmDetail('address', '  ')).toEqual({ refused: 'empty' });
  });

  it('keys messaging accounts without scheme, www, @ or trailing slash', () => {
    expect(crmAccountKey('https://www.facebook.com/Mark.Santos/')).toBe('facebook.com/mark.santos');
    expect(crmAccountKey('@MarkS')).toBe('marks');
    expect(crmAccountKey('+63 917 123 4567')).toBe('09171234567');
    // ⚠ Many slashes that do not end the value: linear, not a regex that backtracks.
    expect(crmAccountKey(`${'/'.repeat(50_000)}x`)).toHaveLength(50_001);
  });

  it('turns a typed phone into a detail key, and words into lower case', () => {
    expect(crmSearchDetailKey('0917')).toBe('0917');
    expect(crmSearchDetailKey('+63 917')).toBe('0917');
    expect(crmSearchDetailKey('Mark@')).toBe('mark@');
  });

  it('links only to calls, mail and https — never a typed javascript:', () => {
    expect(crmDetailHref('mobile', '0917 123 4567')).toBe('tel:09171234567');
    expect(crmDetailHref('email', 'a@b.co')).toBe('mailto:a@b.co');
    expect(crmDetailHref('facebook', 'javascript:alert(1)')).toBeNull();
    expect(crmDetailHref('facebook', 'https://facebook.com/x')).toBe('https://facebook.com/x');
    expect(crmDetailHref('whatsapp', '+63 917 123 4567')).toBe('https://wa.me/639171234567');
    expect(crmDetailHref('address', 'Makati')).toBeNull();
  });

  it('keeps one primary per kind: the first is primary, a later one takes it when asked', () => {
    expect(planPrimary([], 'mobile', false)).toEqual({ primary: true, unset: [] });
    const existing = [{ id: 'a', kind: 'mobile' as const, primary: true }];
    expect(planPrimary(existing, 'mobile', false)).toEqual({ primary: false, unset: [] });
    expect(planPrimary(existing, 'mobile', true)).toEqual({ primary: true, unset: ['a'] });
    expect(planPrimary(existing, 'email', false)).toEqual({ primary: true, unset: [] });
    // Editing the only one of its kind keeps it primary.
    expect(planPrimary(existing, 'mobile', false, 'a')).toEqual({ primary: true, unset: [] });
  });
});

describe('pick entries', () => {
  const personal = [{ kind: 'mobile' as const, value: '0917 123 4567', primary: true }];
  const atA = {
    companyContactId: 'l1',
    companyId: 'a',
    companyName: 'Company A',
    title: 'Owner',
    details: [{ kind: 'email' as const, value: 'mark@a.com', primary: true }],
  };
  const atB = { companyContactId: 'l2', companyId: 'b', companyName: 'B Corp', title: '', details: [] };

  it('lists personal first, then each company by name', () => {
    const entries = crmPickEntries({ id: 'm', name: 'Mark' }, personal, [atA, atB]);
    expect(entries.map((entry) => entry.label)).toEqual(['Mark (Personal)', 'Mark (B Corp)', 'Mark (Company A)']);
  });

  it('falls back to the personal phone at a company with none of its own', () => {
    const [, atBCorp, atCompanyA] = crmPickEntries({ id: 'm', name: 'Mark' }, personal, [atA, atB]);
    expect(atBCorp?.phone).toBe('0917 123 4567');
    expect(atCompanyA?.email).toBe('mark@a.com');
    expect(atCompanyA?.companyId).toBe('a');
  });

  it('labels and hints the way the picker shows them', () => {
    expect(crmEntryLabel('Mark', null)).toBe('Mark (Personal)');
    expect(crmEntryHint({ phone: null, email: 'x@y.z' })).toBe('x@y.z');
  });
});

describe('possible duplicates', () => {
  it('compares the same and similar names, never by one letter', () => {
    expect(crmNameLikeness('Mark Santos', 'mark  santos')).toBe('same_name');
    expect(crmNameLikeness('Mark Santos', 'Mark A Santos')).toBe('similar_name');
    expect(crmNameLikeness('Mark', 'Mark Reyes')).toBe('similar_name');
    expect(crmNameLikeness('Mark Santos', 'Maria Santos')).toBeNull();
    expect(crmDuplicateNameProbes('Al')).toEqual([]);
    expect(crmDuplicateNameProbes('Mark Santos')).toEqual(['mark santos', 'mark']);
  });

  it('ranks shared phones before names, and caps the list', () => {
    const ranked = rankCrmDuplicates([
      { id: '1', name: 'Mark Reyes', reasons: ['similar_name'] },
      { id: '2', name: 'Zed', reasons: ['same_phone'] },
      { id: '3', name: 'Mark', reasons: ['same_name'] },
      { id: '4', name: 'none', reasons: [] },
    ]);
    expect(ranked.map((hit) => hit.id)).toEqual(['2', '3', '1']);
  });
});

describe('name history', () => {
  const created = new Date('2026-12-01T00:00:00Z');
  const renamed = new Date('2026-12-10T00:00:00Z');

  it('lists the old names with their dates, ending with the current one', () => {
    const history = crmNameHistory(
      [{ field: 'name', fromValue: 'Mark Santos', toValue: 'Mark A. Santos', createdAt: renamed }],
      'Mark A. Santos',
      created,
    );
    expect(history).toEqual([
      { name: 'Mark Santos', since: created, until: renamed },
      { name: 'Mark A. Santos', since: renamed, until: null },
    ]);
  });

  it('is one period for a record never renamed', () => {
    expect(crmNameHistory([], 'Mark', created)).toEqual([{ name: 'Mark', since: created, until: null }]);
  });

  it('logs only the fields that really changed', () => {
    expect(crmFieldChanges({ name: 'A', note: 'x' }, { name: 'A', note: 'y' })).toEqual([
      { field: 'note', fromValue: 'x', toValue: 'y' },
    ]);
  });
});

describe('search', () => {
  it('escapes LIKE wildcards', () => {
    expect(escapeLikePattern('100%_\\')).toBe('100\\%\\_\\\\');
  });

  it('splits a term into name keys', () => {
    expect(crmSearchTokens('  Mark  SANTOS ')).toEqual(['mark', 'santos']);
    expect(crmSearchTokens('   ')).toEqual([]);
  });

  it('round-trips a cursor, and resumes from the start on a bad one', () => {
    const cursor = encodeCrmCursor({ nameKey: 'mark', id: 'c1' });
    expect(decodeCrmCursor(cursor)).toEqual({ nameKey: 'mark', id: 'c1' });
    expect(decodeCrmCursor('nonsense')).toBeNull();
    expect(decodeCrmCursor(null)).toBeNull();
  });

  it('serves a sane page size', () => {
    expect(crmPageSize(undefined)).toBe(40);
    expect(crmPageSize(1000)).toBe(100);
    expect(crmPageSize(-1)).toBe(40);
  });
});
