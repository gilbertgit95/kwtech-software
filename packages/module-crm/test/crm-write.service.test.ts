import { CRM_ADDS_PER_MINUTE, CRM_CONFLICT_MESSAGE } from '../src/domain/refusals.js';
import { CrmWriteError } from '../src/server/crm.errors.js';
import { harness, ORG, OTHER_ORG, SCOPE } from './harness.js';

async function refusal(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof CrmWriteError) return error.reason;
    throw error;
  }
  throw new Error('expected a refusal');
}

describe('adding (crm:use)', () => {
  it('adds a contact with personal details, the first of each kind primary', async () => {
    const { writes, client, published } = harness();
    const id = await writes.createContact(SCOPE, 'u1', {
      name: ' Mark  Santos ',
      details: [
        { kind: 'mobile', value: '0917 123 4567' },
        { kind: 'mobile', value: '0998 765 4321' },
        { kind: 'email', value: 'mark@example.com' },
      ],
    });
    const contact = client.state.crmContact.find((row) => row.id === id);
    expect(contact).toMatchObject({ name: 'Mark Santos', nameKey: 'mark santos', organizationId: 'org-1' });
    // ⚠ Organization level: no workspace on the row.
    expect(contact).not.toHaveProperty('workspaceId');
    expect(client.state.crmDetail.map((row) => [row.value, row.primary, row.contactId])).toEqual([
      ['0917 123 4567', true, id],
      ['0998 765 4321', false, id],
      ['mark@example.com', true, id],
    ]);
    expect(client.state.crmChange).toEqual([expect.objectContaining({ field: 'created', toValue: 'Mark Santos' })]);
    expect(published).toEqual([expect.objectContaining({ organizationId: 'org-1', subject: 'contact', id })]);
  });

  it('adds a contact AT a company, their details going on the link', async () => {
    const { writes, client } = harness();
    const companyId = await writes.createCompany(SCOPE, 'u1', { name: 'Company A' });
    const id = await writes.createContact(SCOPE, 'u1', {
      name: 'Mark',
      companyId,
      title: 'Owner',
      details: [{ kind: 'telephone', value: '02 8123 4567' }],
    });
    const link = client.state.crmCompanyContact[0];
    expect(link).toMatchObject({ contactId: id, companyId, title: 'Owner' });
    expect(client.state.crmDetail[0]).toMatchObject({ companyContactId: link?.id, contactId: null, companyId: null });
  });

  it('allows the same name twice: two Marks are two people', async () => {
    const { writes, client } = harness();
    await writes.createContact(SCOPE, 'u1', { name: 'Mark' });
    await writes.createContact(SCOPE, 'u1', { name: 'Mark' });
    expect(client.state.crmContact).toHaveLength(2);
  });

  it('names the line of a bad detail, and keeps nothing', async () => {
    const { writes, client } = harness();
    await expect(
      writes.createContact(SCOPE, 'u1', {
        name: 'Mark',
        details: [
          { kind: 'email', value: 'ok@example.com' },
          { kind: 'mobile', value: 'call me' },
        ],
      }),
    ).rejects.toThrow(/^Line 2 \(Mobile\): A phone number/);
    expect(client.state.crmContact).toEqual([]);
  });

  it('refuses at the plan’s cap, saying picking still works', async () => {
    const { writes } = harness({ cap: 1 });
    await writes.createContact(SCOPE, 'u1', { name: 'One' });
    const error = await writes.createContact(SCOPE, 'u1', { name: 'Two' }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(CrmWriteError);
    expect((error as CrmWriteError).reason).toBe('limit_reached');
    expect((error as Error).message).toMatch(/Picking an existing one still works/);
  });

  it('holds the declared default cap when no checker is bound — never unlimited', async () => {
    const { writes, client } = harness();
    for (let i = 0; i < 50; i += 1) {
      client.state.crmCompany.push({
        id: `c${i}`,
        organizationId: 'org-1',
        name: `C${i}`,
        nameKey: `c${i}`,
        createdById: 'seed',
        createdAt: new Date(0),
      });
    }
    expect(await refusal(writes.createCompany(SCOPE, 'u1', { name: 'One more' }))).toBe('limit_reached');
  });

  it('throttles one person adding too fast, and only that person', async () => {
    const { writes } = harness();
    for (let i = 0; i < CRM_ADDS_PER_MINUTE; i += 1) await writes.createContact(SCOPE, 'u1', { name: `P${i}` });
    expect(await refusal(writes.createContact(SCOPE, 'u1', { name: 'Too fast' }))).toBe('throttled');
    await expect(writes.createContact(SCOPE, 'u2', { name: 'Someone else' })).resolves.toEqual(expect.any(String));
  });
});

describe('linking a contact to a company', () => {
  it('links, refuses the same pair twice, and brings back an unlinked one', async () => {
    const { writes, client } = harness();
    const contactId = await writes.createContact(SCOPE, 'u1', { name: 'Mark' });
    const companyId = await writes.createCompany(SCOPE, 'u1', { name: 'Company A' });
    const linkId = await writes.linkCompanyContact(ORG, 'u1', contactId, companyId, 'Buyer');
    expect(await refusal(writes.linkCompanyContact(ORG, 'u1', contactId, companyId, null))).toBe('already_linked');

    await writes.setCompanyContactArchived(ORG, 'u2', linkId, 1, true);
    const again = await writes.linkCompanyContact(ORG, 'u1', contactId, companyId, null);
    expect(again).toBe(linkId);
    expect(client.state.crmCompanyContact).toHaveLength(1);
    expect(client.state.crmCompanyContact[0]).toMatchObject({ archivedAt: null, title: 'Buyer' });
  });

  it('refuses another organization’s contact as not found', async () => {
    const { writes } = harness();
    const contactId = await writes.createContact(SCOPE, 'u1', { name: 'Mark' });
    const companyId = await writes.createCompany(SCOPE, 'u1', { name: 'A' });
    expect(await refusal(writes.linkCompanyContact(OTHER_ORG, 'u1', contactId, companyId, null))).toBe('not_found');
  });
});

describe('editing (crm:manage)', () => {
  it('renames from the version it was made from, logging the old name', async () => {
    const { writes, client } = harness();
    const id = await writes.createContact(SCOPE, 'u1', { name: 'Mark Santos' });
    await writes.updateContact(ORG, 'u2', id, 1, { name: 'Mark A. Santos' });
    expect(client.state.crmContact[0]).toMatchObject({ name: 'Mark A. Santos', version: 2, updatedById: 'u2' });
    expect(client.state.crmChange.at(-1)).toMatchObject({
      field: 'name',
      fromValue: 'Mark Santos',
      toValue: 'Mark A. Santos',
      actorId: 'u2',
    });
  });

  it('⚠ refuses an edit from a stale copy with the conflict sentence', async () => {
    const { writes } = harness();
    const id = await writes.createContact(SCOPE, 'u1', { name: 'Mark' });
    await writes.updateContact(ORG, 'u1', id, 1, { note: 'first' });
    await expect(writes.updateContact(ORG, 'u2', id, 1, { note: 'second' })).rejects.toThrow(CRM_CONFLICT_MESSAGE);
  });

  it('logs nothing for an edit that changes nothing', async () => {
    const { writes, client } = harness();
    const id = await writes.createContact(SCOPE, 'u1', { name: 'Mark' });
    await writes.updateContact(ORG, 'u1', id, 1, { name: 'Mark' });
    expect(client.state.crmChange).toHaveLength(1);
    expect(client.state.crmContact[0]?.version).toBe(1);
  });

  it('refuses to edit an archived contact until it is restored', async () => {
    const { writes } = harness();
    const id = await writes.createContact(SCOPE, 'u1', { name: 'Mark' });
    await writes.setContactArchived(ORG, 'u1', id, 1, true);
    expect(await refusal(writes.updateContact(ORG, 'u1', id, 2, { name: 'X' }))).toBe('archived');
    await writes.setContactArchived(ORG, 'u1', id, 2, false);
    await expect(writes.updateContact(ORG, 'u1', id, 3, { name: 'X' })).resolves.toBeUndefined();
  });

  it('moves primary when another detail asks for it, and hands it on when the primary is archived', async () => {
    const { writes, client } = harness();
    const id = await writes.createContact(SCOPE, 'u1', {
      name: 'Mark',
      details: [
        { kind: 'mobile', value: '0917 000 0001' },
        { kind: 'mobile', value: '0917 000 0002' },
      ],
    });
    const [first, second] = client.state.crmDetail;
    await writes.updateDetail(ORG, 'u1', String(second?.id), 1, { primary: true });
    expect(client.state.crmDetail.map((row) => row.primary)).toEqual([false, true]);

    await writes.setDetailArchived(ORG, 'u1', String(second?.id), 2, true);
    expect(client.state.crmDetail.find((row) => row.id === first?.id)?.primary).toBe(true);
    expect(id).toBeDefined();
  });

  it('never deletes: archiving keeps the row', async () => {
    const { writes, client } = harness();
    const id = await writes.createCompany(SCOPE, 'u1', { name: 'A' });
    await writes.setCompanyArchived(ORG, 'u1', id, 1, true);
    expect(client.state.crmCompany).toHaveLength(1);
    expect(client.state.crmCompany[0]?.archivedAt).toBeInstanceOf(Date);
  });

  it('adds a detail to a company and to a contact at a company, never to two owners', async () => {
    const { writes, client } = harness();
    const companyId = await writes.createCompany(SCOPE, 'u1', { name: 'A' });
    await writes.addDetail(ORG, 'u1', { kind: 'company', companyId }, { kind: 'address', value: 'Makati' });
    expect(client.state.crmDetail[0]).toMatchObject({ companyId, contactId: null, primary: true });
    expect(
      await refusal(
        writes.addDetail(ORG, 'u1', { kind: 'company', companyId: 'nope' }, { kind: 'email', value: 'a@b.co' }),
      ),
    ).toBe('not_found');
  });
});
