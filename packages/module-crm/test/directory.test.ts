import { crmChosenDetail, crmEntryDetails } from '../src/domain/directory.js';
import { CrmWriteError } from '../src/server/crm.errors.js';
import { harness, ORG, OTHER_ORG, SCOPE } from './harness.js';

const detail = (id: string, kind: 'mobile' | 'email' | 'address' | 'telephone', primary = false) => ({
  id,
  kind,
  value: `${kind}-${id}`,
  label: '',
  primary,
});

describe('which detail a linked record uses (#252)', () => {
  it('the one picked, else the primary phone, else an e-mail — never an address', () => {
    const details = [detail('a', 'address', true), detail('e', 'email', true), detail('m', 'mobile', true)];
    expect(crmChosenDetail(details, 'e')?.id).toBe('e');
    expect(crmChosenDetail(details, null)?.id).toBe('m');
    expect(crmChosenDetail(details, 'a')?.id).toBe('m');
    expect(crmChosenDetail([detail('a', 'address', true)], null)).toBeNull();
  });

  it('a company entry uses its own details, else the personal ones', () => {
    const personal = [detail('p', 'mobile', true)];
    expect(crmEntryDetails(personal, null)).toBe(personal);
    expect(crmEntryDetails(personal, [detail('k', 'telephone', true)]).map((d) => d.id)).toEqual(['k']);
    // An address alone at the company is not a way to reach him: the personal phone still is.
    expect(crmEntryDetails(personal, [detail('x', 'address')]).map((d) => d.id)).toEqual(['p']);
  });
});

async function seed() {
  const h = harness();
  const companyA = await h.writes.createCompany(SCOPE, 'u1', { name: 'Company A' });
  const mark = await h.writes.createContact(SCOPE, 'u1', {
    name: 'Mark Santos',
    details: [
      { kind: 'mobile', value: '0917 123 4567', primary: true },
      { kind: 'email', value: 'mark@example.ph' },
    ],
  });
  const link = await h.writes.linkCompanyContact(ORG, 'u1', mark, companyA, 'Owner');
  await h.writes.addDetail(
    ORG,
    'u1',
    { kind: 'company_contact', companyContactId: link },
    {
      kind: 'telephone',
      value: '02 8123 4567',
    },
  );
  return { ...h, companyA, mark, link };
}

describe('the directory other apps read through their ports', () => {
  it('searches live contacts, each with every way to pick them and their details', async () => {
    const { directory, mark, companyA } = await seed();
    const [group] = await directory.search(ORG, 'mark');
    expect(group?.contactId).toBe(mark);
    expect(group?.entries.map((entry) => [entry.label, entry.details.map((d) => d.value)])).toEqual([
      ['Mark Santos (Personal)', ['0917 123 4567', 'mark@example.ph']],
      ['Mark Santos (Company A)', ['02 8123 4567']],
    ]);
    expect(group?.entries[1]?.companyId).toBe(companyA);
  });

  it('⚠ never offers an archived contact, and another organization reads as nothing', async () => {
    const { directory, writes, mark } = await seed();
    expect(await directory.search(OTHER_ORG, 'mark')).toEqual([]);
    await writes.setContactArchived(ORG, 'u1', mark, 1, true);
    expect(await directory.search(ORG, 'mark')).toEqual([]);
    expect(await directory.entry(ORG, { contactId: mark, companyId: null })).toBeNull();
  });

  it('reads today’s values for references — renamed, and archived ones still answer', async () => {
    const { directory, writes, mark, companyA } = await seed();
    await writes.updateContact(ORG, 'u1', mark, 1, { name: 'Mark A. Santos' });
    const [now] = await directory.current(ORG, [{ contactId: mark, companyId: companyA, detailId: null }]);
    expect(now).toMatchObject({
      contactName: 'Mark A. Santos',
      companyName: 'Company A',
      contact: '02 8123 4567',
      contactArchived: false,
    });
    await writes.setContactArchived(ORG, 'u1', mark, 2, true);
    const [archived] = await directory.current(ORG, [{ contactId: mark, companyId: null, detailId: null }]);
    expect(archived).toMatchObject({ contactName: 'Mark A. Santos', contactArchived: true, contact: '0917 123 4567' });
    expect(await directory.current(OTHER_ORG, [{ contactId: mark, companyId: null, detailId: null }])).toEqual([]);
  });

  it('adds a contact from another app and answers with the entry to pick — at a company by name', async () => {
    const { directory, companyA } = await seed();
    const ana = await directory.add(SCOPE, 'u2', {
      name: 'Ana Cruz',
      phone: '0918 555 0000',
      companyName: 'company a',
    });
    expect(ana).toMatchObject({ contactName: 'Ana Cruz', companyId: companyA, companyName: 'Company A' });
    expect(ana.details.map((d) => d.value)).toEqual(['0918 555 0000']);
    const personal = await directory.add(SCOPE, 'u2', { name: 'Ben' });
    expect(personal).toMatchObject({ companyId: null, label: 'Ben (Personal)' });
  });

  it('⚠ a quick add is capped like any other', async () => {
    const h = harness({ cap: 0 });
    await expect(h.directory.add(SCOPE, 'u1', { name: 'Over the cap' })).rejects.toBeInstanceOf(CrmWriteError);
  });

  it('hints at duplicates by name or phone, live ones only', async () => {
    const { directory, mark } = await seed();
    const byPhone = await directory.duplicates(ORG, { name: 'Somebody', phone: '+63 917 123 4567' });
    expect(byPhone.map((d) => d.contactId)).toEqual([mark]);
    expect((await directory.duplicates(ORG, { name: 'Mark Santos' })).map((d) => d.contactId)).toEqual([mark]);
  });
});
