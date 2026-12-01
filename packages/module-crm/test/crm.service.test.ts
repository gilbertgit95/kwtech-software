import { harness, ORG, OTHER_ORG, SCOPE } from './harness.js';

async function seed() {
  const h = harness();
  const { writes } = h;
  const companyA = await writes.createCompany(SCOPE, 'u1', {
    name: 'Company A',
    details: [{ kind: 'telephone', value: '02 8123 4567' }],
  });
  const mark = await writes.createContact(SCOPE, 'u1', {
    name: 'Mark Santos',
    details: [{ kind: 'mobile', value: '+63 917 123 4567' }],
  });
  await writes.linkCompanyContact(ORG, 'u1', mark, companyA, 'Owner');
  const markReyes = await writes.createContact(SCOPE, 'u1', {
    name: 'Mark Reyes',
    details: [{ kind: 'mobile', value: '0998 765 4321' }],
  });
  const maria = await writes.createContact(SCOPE, 'u1', { name: 'Maria Aquino' });
  return { ...h, companyA, mark, markReyes, maria };
}

describe('listing and searching', () => {
  it('lists contacts by name with their companies and phone', async () => {
    const { reads } = await seed();
    const page = await reads.listContacts(ORG, {});
    expect(page.items.map((item) => [item.name, item.companies, item.phone])).toEqual([
      ['Maria Aquino', [], null],
      ['Mark Reyes', [], '0998 765 4321'],
      ['Mark Santos', ['Company A'], '+63 917 123 4567'],
    ]);
  });

  it('finds by name words, by phone however typed, and by company', async () => {
    const { reads } = await seed();
    const names = async (search: string) => (await reads.listContacts(ORG, { search })).items.map((item) => item.name);
    expect(await names('mark')).toEqual(['Mark Reyes', 'Mark Santos']);
    expect(await names('santos mark')).toEqual(['Mark Santos']);
    expect(await names('0917 123')).toEqual(['Mark Santos']);
    expect(await names('company a')).toEqual(['Mark Santos']);
    expect(await names('100%')).toEqual([]);
  });

  it('pages with a cursor', async () => {
    const { reads } = await seed();
    const first = await reads.listContacts(ORG, { limit: 2 });
    expect(first.items).toHaveLength(2);
    const second = await reads.listContacts(ORG, { limit: 2, cursor: first.nextCursor });
    expect(second.items.map((item) => item.name)).toEqual(['Mark Santos']);
    expect(second.nextCursor).toBeNull();
  });

  it('⚠ shows nothing of another organization', async () => {
    const { reads, mark } = await seed();
    expect((await reads.listContacts(OTHER_ORG, {})).items).toEqual([]);
    expect(await reads.contactPage(OTHER_ORG, mark)).toBeNull();
  });

  it('lists company contacts by company, then person', async () => {
    const { reads } = await seed();
    const page = await reads.listCompanyContacts(ORG, {});
    expect(page.items.map((item) => [item.companyName, item.contactName, item.row.title, item.phone])).toEqual([
      ['Company A', 'Mark Santos', 'Owner', '+63 917 123 4567'],
    ]);
  });
});

describe('one contact', () => {
  it('shows personal and company entries, the way every picker will', async () => {
    const { reads, mark } = await seed();
    const page = await reads.contactPage(ORG, mark);
    expect(page?.entries.map((entry) => [entry.label, entry.phone])).toEqual([
      ['Mark Santos (Personal)', '+63 917 123 4567'],
      ['Mark Santos (Company A)', '+63 917 123 4567'],
    ]);
  });

  it('shows the name history after a rename', async () => {
    const { reads, writes, mark } = await seed();
    await writes.updateContact(ORG, 'u2', mark, 1, { name: 'Mark A. Santos' });
    const page = await reads.contactPage(ORG, mark);
    expect(page?.nameHistory.map((period) => [period.name, period.until === null])).toEqual([
      ['Mark Santos', false],
      ['Mark A. Santos', true],
    ]);
  });

  it('lists another Mark Santos as a possible duplicate — never itself, nor a different Mark', async () => {
    const { reads, writes, mark } = await seed();
    const twin = await writes.createContact(SCOPE, 'u1', { name: 'mark  santos' });
    const page = await reads.contactPage(ORG, mark);
    expect(page?.duplicates.map((duplicate) => [duplicate.contactId, duplicate.reasons])).toEqual([
      [twin, ['same_name']],
    ]);
  });
});

describe('possible duplicates while adding', () => {
  it('finds a shared phone first, with every entry of that person', async () => {
    const { reads, mark } = await seed();
    const found = await reads.contactDuplicates(ORG, 'M. Santos', [{ kind: 'mobile', value: '0917-123-4567' }]);
    expect(found[0]).toMatchObject({ contactId: mark, reasons: ['same_phone'] });
    expect(found[0]?.entries.map((entry) => entry.label)).toEqual([
      'Mark Santos (Personal)',
      'Mark Santos (Company A)',
    ]);
  });

  it('finds similar names', async () => {
    const { reads } = await seed();
    const found = await reads.contactDuplicates(ORG, 'Mark', []);
    expect(found.map((duplicate) => duplicate.name)).toEqual(['Mark Reyes', 'Mark Santos']);
  });

  it('finds a company by its telephone', async () => {
    const { reads, companyA } = await seed();
    const found = await reads.companyDuplicates(ORG, { name: 'Another name' }, [
      { kind: 'telephone', value: '(02) 8123-4567' },
    ]);
    expect(found.map((duplicate) => [duplicate.companyId, duplicate.reasons])).toEqual([[companyA, ['same_phone']]]);
  });
});

describe('the change log', () => {
  it('lists one contact’s changes newest first', async () => {
    const { reads, writes, mark } = await seed();
    await writes.updateContact(ORG, 'u2', mark, 1, { note: 'VIP' });
    const { rows } = await reads.changes(ORG, { contactId: mark });
    expect(rows.map((row) => row.field)).toEqual(['note', 'created', 'created']);
  });
});
