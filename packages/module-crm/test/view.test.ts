import {
  CRM_TABS,
  changeSentence,
  detailLineErrors,
  detailLineProbes,
  detailLinesInput,
  duplicateReasonText,
  newDetailLine,
  seedFromSearch,
  sortDetails,
} from '../src/react/view/crm-view.js';

describe('the tabs', () => {
  it('come in the order asked for: Company contacts, Contacts, Companies', () => {
    expect(CRM_TABS.map((tab) => tab.label)).toEqual(['Company contacts', 'Contacts', 'Companies']);
  });
});

describe('the details editor', () => {
  const line = (kind: 'mobile' | 'email', value: string, key: string) => ({ ...newDetailLine(kind, key), value });

  it('ignores an empty line and names the problem of a bad one', () => {
    const errors = detailLineErrors([line('mobile', '', 'a'), line('mobile', 'call me', 'b')]);
    expect(Object.keys(errors)).toEqual(['b']);
    expect(errors.b).toMatch(/phone number/);
  });

  it('sends only filled lines, trimmed', () => {
    expect(detailLinesInput([line('mobile', ' 0917 123 4567 ', 'a'), line('email', '', 'b')])).toEqual([
      { kind: 'mobile', value: '0917 123 4567', label: '', primary: false },
    ]);
  });

  it('probes duplicates only with details that make sense', () => {
    expect(detailLineProbes([line('mobile', '0917', 'a'), line('mobile', 'x', 'b')])).toEqual([
      { kind: 'mobile', value: '0917' },
    ]);
  });

  it('starts an Add form from a search: a phone, an e-mail or a name', () => {
    expect(seedFromSearch('0917 123 4567')).toEqual({ name: '', kind: 'mobile', value: '0917 123 4567' });
    expect(seedFromSearch('mark@x.com')).toEqual({ name: '', kind: 'email', value: 'mark@x.com' });
    expect(seedFromSearch(' Mark ')).toEqual({ name: 'Mark', kind: null, value: '' });
  });
});

describe('what the screens say', () => {
  it('reads reasons', () => {
    expect(duplicateReasonText(['same_phone', 'similar_name'])).toBe('Same phone · Similar name');
  });

  it('orders details by kind, the main one first', () => {
    const sorted = sortDetails([
      { kind: 'email' as const, primary: true },
      { kind: 'mobile' as const, primary: false },
      { kind: 'mobile' as const, primary: true },
    ]);
    expect(sorted).toEqual([
      { kind: 'mobile', primary: true },
      { kind: 'mobile', primary: false },
      { kind: 'email', primary: true },
    ]);
  });

  it('writes the change log as sentences', () => {
    expect(changeSentence({ subject: 'contact', field: 'name', fromValue: 'Mark', toValue: 'Mark A.' })).toBe(
      'Renamed from “Mark” to “Mark A.”',
    );
    expect(changeSentence({ subject: 'company_contact', field: 'archived', fromValue: null, toValue: null })).toBe(
      'Unlinked from the company',
    );
    expect(changeSentence({ subject: 'detail', field: 'created', fromValue: null, toValue: 'Mobile: 0917' })).toBe(
      'Added Mobile: 0917',
    );
  });
});
