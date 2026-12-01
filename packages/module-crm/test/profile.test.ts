import { CRM_COUNTRIES, crmCountryName, isCrmCountryCode, searchCrmCountries } from '../src/domain/countries.js';
import { crmDetailHref, prepareCrmDetail } from '../src/domain/details.js';
import {
  crmBirthdayText,
  prepareCrmBirthday,
  prepareCrmCompanyNumber,
  prepareCrmCountry,
  prepareCrmNickname,
} from '../src/domain/profile.js';
import { changeSentence } from '../src/react/view/crm-view.js';
import {
  birthdayDayCount,
  birthdayDraftOf,
  birthdayFromDraft,
  listCountry,
  shownNickname,
  startingCountry,
} from '../src/react/view/profile-view.js';
import { CrmWriteError } from '../src/server/crm.errors.js';
import { CrmEventPublisher } from '../src/server/crm.events.js';
import { CrmMergeService } from '../src/server/crm-merge.service.js';
import { harness, ORG, SCOPE } from './harness.js';

async function refusal(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof CrmWriteError) return error.reason;
    throw error;
  }
  throw new Error('expected a refusal');
}

describe('countries (#268)', () => {
  it('has each ISO code once, two capital letters', () => {
    const codes = CRM_COUNTRIES.map((country) => country.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const code of codes) expect(code).toMatch(/^[A-Z]{2}$/);
    expect(codes.length).toBeGreaterThan(240);
  });

  it('finds a country by its code, the start of its name, a word, or another name', () => {
    expect(searchCrmCountries('jp')[0]?.name).toBe('Japan');
    expect(searchCrmCountries('jap')[0]?.name).toBe('Japan');
    expect(searchCrmCountries('JAPAN')[0]?.code).toBe('JP');
    expect(searchCrmCountries('usa')[0]?.code).toBe('US');
    expect(searchCrmCountries('uk')[0]?.code).toBe('GB');
    expect(searchCrmCountries('korea').map((country) => country.code)).toEqual(expect.arrayContaining(['KR', 'KP']));
    expect(searchCrmCountries('cote')[0]?.code).toBe('CI');
    expect(searchCrmCountries('zzzz')).toEqual([]);
  });

  it('offers the shops’ own country first when nothing is typed', () => {
    expect(searchCrmCountries('')[0]?.code).toBe('PH');
    expect(searchCrmCountries('')).toHaveLength(CRM_COUNTRIES.length);
  });

  it('names a code, and shows an unknown stored code as itself rather than breaking', () => {
    expect(crmCountryName('PH')).toBe('Philippines');
    expect(crmCountryName('XX')).toBe('XX');
    expect(crmCountryName(null)).toBe('');
    expect(isCrmCountryCode('ph')).toBe(false);
  });

  it('accepts a code from the list, clears with empty, and refuses free text', () => {
    expect(prepareCrmCountry('jp')).toEqual({ countryCode: 'JP' });
    expect(prepareCrmCountry('')).toEqual({ countryCode: null });
    expect(prepareCrmCountry('Japan')).toEqual({ refused: 'invalid' });
  });
});

describe('the fields beside a name (#268)', () => {
  it('keeps a nickname tidied, with its search key', () => {
    expect(prepareCrmNickname('  Tita   Tína ')).toEqual({ nickname: 'Tita Tína', nicknameKey: 'tita tina' });
    expect(prepareCrmNickname('')).toEqual({ nickname: '', nicknameKey: '' });
    expect(prepareCrmNickname('x'.repeat(61))).toEqual({ refused: 'invalid' });
  });

  it('keys an org number or TIN by its letters and digits, however typed', () => {
    expect(prepareCrmCompanyNumber('123-456-789-000')).toEqual({ value: '123-456-789-000', key: '123456789000' });
    expect(prepareCrmCompanyNumber('cs 2019/123')).toEqual({ value: 'cs 2019/123', key: 'CS2019123' });
    expect(prepareCrmCompanyNumber('')).toEqual({ value: null, key: null });
    expect(prepareCrmCompanyNumber('<script>')).toEqual({ refused: 'invalid' });
    expect(prepareCrmCompanyNumber('---')).toEqual({ refused: 'invalid' });
  });

  it('keeps a birthday with or without its year, and refuses a day that does not exist', () => {
    expect(prepareCrmBirthday('1990-03-05', 2026)).toEqual({ birthday: '1990-03-05' });
    expect(prepareCrmBirthday('--02-29', 2026)).toEqual({ birthday: '--02-29' });
    expect(prepareCrmBirthday('2023-02-29', 2026)).toEqual({ refused: 'invalid' });
    expect(prepareCrmBirthday('2024-02-29', 2026)).toEqual({ birthday: '2024-02-29' });
    expect(prepareCrmBirthday('--04-31', 2026)).toEqual({ refused: 'invalid' });
    expect(prepareCrmBirthday('2030-01-01', 2026)).toEqual({ refused: 'invalid' });
    expect(prepareCrmBirthday('1850-01-01', 2026)).toEqual({ refused: 'invalid' });
    expect(prepareCrmBirthday('5 March', 2026)).toEqual({ refused: 'invalid' });
    expect(prepareCrmBirthday('', 2026)).toEqual({ birthday: null });
    expect(crmBirthdayText('--03-05')).toBe('5 March');
    expect(crmBirthdayText('1990-03-05')).toBe('5 March 1990');
  });

  it('keeps a website with its https, opens it, and refuses what is not one', () => {
    const site = prepareCrmDetail('website', 'shop.example.ph/menu');
    expect(site).toMatchObject({ value: 'https://shop.example.ph/menu', valueKey: 'shop.example.ph/menu' });
    expect(crmDetailHref('website', 'https://shop.example.ph/menu')).toBe('https://shop.example.ph/menu');
    expect(prepareCrmDetail('website', 'javascript:alert(1)')).toEqual({ refused: 'not_a_website' });
    expect(prepareCrmDetail('website', 'not a site')).toEqual({ refused: 'not_a_website' });
    expect(prepareCrmDetail('website', 'localhost')).toEqual({ refused: 'not_a_website' });
  });
});

describe('the screens’ rules (#268)', () => {
  it('reads three birthday boxes: none, a day, or what is missing', () => {
    expect(birthdayFromDraft({ day: '', month: '', year: '' }, 2026)).toEqual({ value: '' });
    expect(birthdayFromDraft({ day: '5', month: '3', year: '' }, 2026)).toEqual({ value: '--03-05' });
    expect(birthdayFromDraft({ day: '5', month: '3', year: '1990' }, 2026)).toEqual({ value: '1990-03-05' });
    expect(birthdayFromDraft({ day: '5', month: '', year: '' }, 2026)).toHaveProperty('error');
    expect(birthdayFromDraft({ day: '5', month: '3', year: '90' }, 2026)).toHaveProperty('error');
    expect(birthdayFromDraft({ day: '31', month: '4', year: '' }, 2026)).toHaveProperty('error');
    expect(birthdayDraftOf('--03-05')).toEqual({ day: '5', month: '3', year: '' });
  });

  it('offers 29 days in February with no year or a leap year, 28 otherwise', () => {
    expect(birthdayDayCount('2', '')).toBe(29);
    expect(birthdayDayCount('2', '2024')).toBe(29);
    expect(birthdayDayCount('2', '2023')).toBe(28);
    expect(birthdayDayCount('4', '')).toBe(30);
    expect(birthdayDayCount('', '')).toBe(31);
  });

  it('names only another country in a list, and only a nickname that adds something', () => {
    expect(listCountry('PH')).toBeNull();
    expect(listCountry(null)).toBeNull();
    expect(listCountry('JP')).toBe('Japan');
    expect(shownNickname('Virginia', 'Gigi')).toBe('Gigi');
    expect(shownNickname('Gigi', 'gigi')).toBeNull();
    expect(shownNickname('Gigi', '')).toBeNull();
  });

  it('starts a new person in their company’s country, else the shops’ own', () => {
    expect(startingCountry('JP')).toBe('JP');
    expect(startingCountry(null)).toBe('PH');
  });

  it('says each change in words, naming the country and the day', () => {
    const at = { subject: 'contact', fromValue: '' };
    expect(changeSentence({ ...at, field: 'country', toValue: 'JP' })).toBe('Country set to Japan');
    expect(changeSentence({ ...at, field: 'country', toValue: '' })).toBe('Cleared the country');
    expect(changeSentence({ ...at, field: 'birthday', toValue: '--03-05' })).toBe('Birthday set to 5 March');
    expect(changeSentence({ ...at, field: 'tax_id', toValue: '123' })).toBe('TIN set to 123');
  });
});

describe('writing the fields (#268)', () => {
  it('adds a contact with a country, nickname and birthday', async () => {
    const { writes, client } = harness();
    await writes.createContact(SCOPE, 'u1', {
      name: 'Virginia Cruz',
      countryCode: 'ph',
      nickname: 'Gigi',
      birthday: '--03-05',
    });
    expect(client.state.crmContact[0]).toMatchObject({
      countryCode: 'PH',
      nickname: 'Gigi',
      nicknameKey: 'gigi',
      birthday: '--03-05',
    });
  });

  it('adds a company with no country when none is given, and its numbers keyed', async () => {
    const { writes, client } = harness();
    await writes.createCompany(SCOPE, 'u1', { name: 'Acme', registrationNumber: 'CS-2019-123', taxId: '' });
    expect(client.state.crmCompany[0]).toMatchObject({
      countryCode: null,
      registrationNumber: 'CS-2019-123',
      registrationKey: 'CS2019123',
      taxId: null,
      taxIdKey: null,
    });
  });

  it('refuses a country, nickname, birthday or number that cannot be kept, keeping nothing', async () => {
    const { writes, client } = harness();
    expect(await refusal(writes.createContact(SCOPE, 'u1', { name: 'A', countryCode: 'Japan' }))).toBe(
      'invalid_country',
    );
    expect(await refusal(writes.createContact(SCOPE, 'u1', { name: 'A', birthday: '--02-30' }))).toBe(
      'invalid_birthday',
    );
    expect(await refusal(writes.createContact(SCOPE, 'u1', { name: 'A', nickname: 'x'.repeat(61) }))).toBe(
      'invalid_nickname',
    );
    expect(await refusal(writes.createCompany(SCOPE, 'u1', { name: 'A', taxId: '<b>' }))).toBe(
      'invalid_company_number',
    );
    expect(client.state.crmContact).toHaveLength(0);
    expect(client.state.crmCompany).toHaveLength(0);
  });

  it('edits each field, logs each change, leaves an absent one alone, and clears with empty', async () => {
    const { writes, client } = harness();
    const id = await writes.createContact(SCOPE, 'u1', { name: 'Virginia', countryCode: 'PH', nickname: 'Gigi' });
    await writes.updateContact(ORG, 'u2', id, 1, { countryCode: 'JP', birthday: '1990-03-05' });
    expect(client.state.crmContact[0]).toMatchObject({ countryCode: 'JP', nickname: 'Gigi', birthday: '1990-03-05' });
    const logged = client.state.crmChange.slice(1).map((row) => [row.field, row.fromValue, row.toValue]);
    expect(logged).toEqual([
      ['country', 'PH', 'JP'],
      ['birthday', '', '1990-03-05'],
    ]);
    await writes.updateContact(ORG, 'u2', id, 2, { nickname: '', countryCode: '' });
    expect(client.state.crmContact[0]).toMatchObject({ countryCode: null, nickname: '', nicknameKey: '' });
  });

  it('edits a company’s numbers and logs them', async () => {
    const { writes, client } = harness();
    const id = await writes.createCompany(SCOPE, 'u1', { name: 'Acme' });
    await writes.updateCompany(ORG, 'u1', id, 1, { taxId: '123 456 789' });
    expect(client.state.crmCompany[0]).toMatchObject({ taxId: '123 456 789', taxIdKey: '123456789' });
    expect(client.state.crmChange.at(-1)).toMatchObject({ field: 'tax_id', fromValue: '', toValue: '123 456 789' });
  });
});

describe('reading the fields (#268)', () => {
  it('finds a contact by nickname, and a company by its TIN however typed', async () => {
    const { writes, reads } = harness();
    await writes.createContact(SCOPE, 'u1', { name: 'Virginia Cruz', nickname: 'Gigi' });
    await writes.createContact(SCOPE, 'u1', { name: 'Mark' });
    await writes.createCompany(SCOPE, 'u1', { name: 'Acme', taxId: '123-456-789-000' });
    const contacts = await reads.listContacts(ORG, { search: 'gigi' });
    expect(contacts.items.map((item) => [item.name, item.nickname])).toEqual([['Virginia Cruz', 'Gigi']]);
    const companies = await reads.listCompanies(ORG, { search: '123456789' });
    expect(companies.items.map((item) => item.name)).toEqual(['Acme']);
  });

  it('⚠ does not offer a same-named company in ANOTHER country, but does in the same or an unknown one', async () => {
    const { writes, reads } = harness();
    const japan = await writes.createCompany(SCOPE, 'u1', { name: 'Acme Trading', countryCode: 'JP' });
    const unknown = await writes.createCompany(SCOPE, 'u1', { name: 'Acme Trading' });
    const ids = async (countryCode: string | null) =>
      (await reads.companyDuplicates(ORG, { name: 'Acme Trading', countryCode }, [])).map((hit) => hit.companyId);
    expect(await ids('PH')).toEqual([unknown]);
    expect((await ids('JP')).sort()).toEqual([japan, unknown].sort());
    expect((await ids(null)).sort()).toEqual([japan, unknown].sort());
  });

  it('offers a company with the same org number or TIN first, whatever its name', async () => {
    const { writes, reads } = harness();
    const acme = await writes.createCompany(SCOPE, 'u1', { name: 'Acme', countryCode: 'PH', taxId: '123-456-789' });
    await writes.createCompany(SCOPE, 'u1', { name: 'Acme Two', countryCode: 'PH' });
    const found = await reads.companyDuplicates(ORG, { name: 'Acme', countryCode: 'PH', taxId: '123456789' }, []);
    expect(found[0]).toMatchObject({ companyId: acme, countryCode: 'PH' });
    expect(found[0]?.reasons).toEqual(expect.arrayContaining(['same_tax_id', 'same_name']));
    // The same TIN in another country is another company's.
    const abroad = await reads.companyDuplicates(ORG, { name: 'Zeta', countryCode: 'JP', taxId: '123456789' }, []);
    expect(abroad).toEqual([]);
  });
});

describe('merging the fields (#268)', () => {
  it('fills what the kept contact lacks from the merged one, and never overwrites', async () => {
    const h = harness();
    const merges = new CrmMergeService(h.client, new CrmEventPublisher(), []);
    const kept = await h.writes.createContact(SCOPE, 'u1', { name: 'Virginia Cruz', countryCode: 'PH' });
    const merged = await h.writes.createContact(SCOPE, 'u1', {
      name: 'Gigi',
      countryCode: 'JP',
      nickname: 'Gigi',
      birthday: '--03-05',
    });
    await merges.merge(ORG, 'u1', kept, merged);
    expect(h.client.state.crmContact.find((row) => row.id === kept)).toMatchObject({
      countryCode: 'PH',
      nickname: 'Gigi',
      birthday: '--03-05',
    });
    const logged = h.client.state.crmChange.filter((row) => row.contactId === kept).map((row) => row.field);
    expect(logged).toEqual(expect.arrayContaining(['nickname', 'birthday', 'merged']));
    expect(logged).not.toContain('country');
  });
});
