import { checkCrmMemberLink, crmMemberLinkState, isCrmLinkActive, planCrmMergeLink } from '../src/domain/members.js';
import { linkedAccountText } from '../src/react/view/crm-view.js';
import { CrmEventPublisher } from '../src/server/crm.events.js';
import { CrmService } from '../src/server/crm.service.js';
import { CrmDirectoryService } from '../src/server/crm-directory.service.js';
import { CrmMergeService } from '../src/server/crm-merge.service.js';
import { CrmWriteService } from '../src/server/crm-write.service.js';
import type { CrmMemberDirectory, CrmMemberLinkNotice, CrmNotifier } from '../src/server/ports.js';
import { fakeClient } from './fake-client.js';

const LIVE = { archivedAt: null, mergedIntoId: null, userId: null };

describe('the account link rules (#284)', () => {
  it('links a live, unlinked contact to a current member nobody else has', () => {
    expect(checkCrmMemberLink(LIVE, 'u-ana', true, false)).toBeNull();
  });

  it('refuses, in order: merged, archived, already another account, membership unknown, not a member, member taken', () => {
    expect(checkCrmMemberLink({ ...LIVE, mergedIntoId: 'c2' }, 'u', true, false)).toBe('already_merged');
    expect(checkCrmMemberLink({ ...LIVE, archivedAt: new Date() }, 'u', true, false)).toBe('archived');
    expect(checkCrmMemberLink({ ...LIVE, userId: 'u-other' }, 'u', true, false)).toBe('contact_already_linked');
    // Fail closed: an unbound membership port links nobody.
    expect(checkCrmMemberLink(LIVE, 'u', null, false)).toBe('members_unavailable');
    expect(checkCrmMemberLink(LIVE, 'u', false, false)).toBe('not_a_member');
    expect(checkCrmMemberLink(LIVE, 'u', true, true)).toBe('member_already_linked');
  });

  it('reads a link as active only for a CURRENT member: a former member and an unknown answer give nothing', () => {
    expect(crmMemberLinkState(true)).toBe('member');
    expect(crmMemberLinkState(false)).toBe('former_member');
    expect(crmMemberLinkState(null)).toBe('unknown');
    expect([isCrmLinkActive('member'), isCrmLinkActive('former_member'), isCrmLinkActive('unknown')]).toEqual([
      true,
      false,
      false,
    ]);
  });

  it('a merge keeps, moves, or refuses: two different accounts are two people', () => {
    expect(planCrmMergeLink(null, null)).toEqual({ kind: 'keep' });
    expect(planCrmMergeLink('u1', null)).toEqual({ kind: 'keep' });
    expect(planCrmMergeLink(null, 'u2')).toEqual({ kind: 'move', userId: 'u2' });
    expect(planCrmMergeLink('u1', 'u2')).toEqual({ kind: 'refuse' });
  });

  it('the section says who can link, and why a kept link does nothing', () => {
    expect(linkedAccountText(null, false).text).toMatch(/owner or an admin/);
    expect(linkedAccountText(null, true).text).toMatch(/They are told/);
    const left = linkedAccountText({ displayName: 'Ana', email: 'ana@x.ph', state: 'former_member' }, true);
    expect(left).toMatchObject({ title: 'Ana', active: false, chip: 'No longer a member' });
    expect(linkedAccountText({ displayName: null, email: null, state: 'unknown' }, true).active).toBe(false);
    expect(linkedAccountText({ displayName: 'Ana', email: 'ana@x.ph', state: 'member' }, true)).toMatchObject({
      active: true,
      text: 'ana@x.ph',
    });
  });
});

/** A membership port over a list the test changes: who is a member right now. */
function members(initial: string[]) {
  const current = new Set(initial);
  const directory: CrmMemberDirectory = {
    async search(_org, term) {
      return [...current]
        .filter((id) => id.includes(term))
        .map((userId) => ({ userId, displayName: `Name of ${userId}`, email: `${userId}@x.ph` }));
    },
    async describe(_org, userIds) {
      // Every account exists; only the membership changes.
      return userIds.map((userId) => ({
        userId,
        displayName: `Name of ${userId}`,
        email: `${userId}@x.ph`,
        isMember: current.has(userId),
      }));
    },
  };
  return { directory, leave: (id: string) => current.delete(id) };
}

const SCOPE = { organizationId: 'org-1', workspaceId: 'ws-1' };
const ORG = { organizationId: 'org-1' };

function setup(options: { bound?: boolean; failNotice?: boolean } = {}) {
  const client = fakeClient();
  const people = members(['u-ana', 'u-ben']);
  const told: CrmMemberLinkNotice[] = [];
  const notifier: CrmNotifier = {
    async memberLinkChanged(notice) {
      if (options.failNotice) throw new Error('mail down');
      told.push(notice);
    },
  };
  const directory = options.bound === false ? undefined : people.directory;
  const events = new CrmEventPublisher();
  const writes = new CrmWriteService(client, events, undefined, directory, notifier);
  const reads = new CrmService(client, undefined, directory);
  return {
    client,
    writes,
    reads,
    told,
    people,
    crm: new CrmDirectoryService(client, reads, writes),
    merges: new CrmMergeService(client, events, []),
  };
}

async function contact(h: ReturnType<typeof setup>, name: string) {
  const id = await h.writes.createContact(SCOPE, 'u-admin', { name });
  const row = await h.client.crmContact.findFirst({ where: { ...ORG, id } });
  return { id, version: row?.version ?? 1 };
}

async function version(h: ReturnType<typeof setup>, id: string): Promise<number> {
  return (await h.client.crmContact.findFirst({ where: { ...ORG, id } }))?.version ?? 0;
}

describe('linking a contact to a member (#284)', () => {
  it('links, logs it by id, tells the member, and the page shows them as a member', async () => {
    const h = setup();
    const ana = await contact(h, 'Ana Cruz');
    await h.writes.linkMember(SCOPE, 'u-admin', ana.id, ana.version, 'u-ana');

    const page = await h.reads.contactPage(ORG, ana.id);
    expect(page?.member).toEqual({
      userId: 'u-ana',
      displayName: 'Name of u-ana',
      email: 'u-ana@x.ph',
      state: 'member',
    });
    expect(h.client.state.crmChange.filter((row) => row.field === 'member')).toMatchObject([
      { contactId: ana.id, fromValue: null, toValue: 'u-ana', actorId: 'u-admin' },
    ]);
    expect(h.told).toEqual([
      expect.objectContaining({
        userId: 'u-ana',
        contactId: ana.id,
        contactName: 'Ana Cruz',
        linked: true,
        workspaceId: 'ws-1',
      }),
    ]);
  });

  it('linking the same account again changes nothing and tells nobody twice', async () => {
    const h = setup();
    const ana = await contact(h, 'Ana Cruz');
    await h.writes.linkMember(SCOPE, 'u-admin', ana.id, ana.version, 'u-ana');
    await h.writes.linkMember(SCOPE, 'u-admin', ana.id, await version(h, ana.id), 'u-ana');
    expect(h.told).toHaveLength(1);
  });

  it('refuses a member already linked to another contact, naming that contact', async () => {
    const h = setup();
    const ana = await contact(h, 'Ana Cruz');
    const other = await contact(h, 'Ana C.');
    await h.writes.linkMember(SCOPE, 'u-admin', ana.id, ana.version, 'u-ana');
    await expect(h.writes.linkMember(SCOPE, 'u-admin', other.id, other.version, 'u-ana')).rejects.toMatchObject({
      reason: 'member_already_linked',
      message: expect.stringContaining('Ana Cruz'),
    });
  });

  it('the database unique still holds when two links race past the check', async () => {
    const h = setup();
    const ana = await contact(h, 'Ana Cruz');
    const other = await contact(h, 'Ana C.');
    // Somebody links u-ana to the first contact between the check and the write.
    h.client.beforeNextWrite(() => {
      const row = h.client.state.crmContact.find((candidate) => candidate.id === ana.id);
      if (row) row.userId = 'u-ana';
    });
    await expect(h.writes.linkMember(SCOPE, 'u-admin', other.id, other.version, 'u-ana')).rejects.toMatchObject({
      reason: 'member_already_linked',
    });
  });

  it('refuses a contact that already has another account, an outsider, and an unbound membership port', async () => {
    const h = setup();
    const ana = await contact(h, 'Ana Cruz');
    await h.writes.linkMember(SCOPE, 'u-admin', ana.id, ana.version, 'u-ana');
    await expect(
      h.writes.linkMember(SCOPE, 'u-admin', ana.id, await version(h, ana.id), 'u-ben'),
    ).rejects.toMatchObject({
      reason: 'contact_already_linked',
    });
    const ben = await contact(h, 'Ben');
    await expect(h.writes.linkMember(SCOPE, 'u-admin', ben.id, ben.version, 'u-stranger')).rejects.toMatchObject({
      reason: 'not_a_member',
    });

    const unbound = setup({ bound: false });
    const carl = await contact(unbound, 'Carl');
    await expect(unbound.writes.linkMember(SCOPE, 'u-admin', carl.id, carl.version, 'u-ana')).rejects.toMatchObject({
      reason: 'members_unavailable',
    });
  });

  it('refuses a stale edit', async () => {
    const h = setup();
    const ana = await contact(h, 'Ana Cruz');
    await expect(h.writes.linkMember(SCOPE, 'u-admin', ana.id, ana.version + 5, 'u-ana')).rejects.toMatchObject({
      reason: 'conflict',
    });
  });

  it('a failed notice never undoes the link', async () => {
    const h = setup({ failNotice: true });
    const ana = await contact(h, 'Ana Cruz');
    await h.writes.linkMember(SCOPE, 'u-admin', ana.id, ana.version, 'u-ana');
    expect((await h.client.crmContact.findFirst({ where: { ...ORG, id: ana.id } }))?.userId).toBe('u-ana');
  });

  it('unlinks, logs, tells the former account, and unlinking again does nothing', async () => {
    const h = setup();
    const ana = await contact(h, 'Ana Cruz');
    await h.writes.linkMember(SCOPE, 'u-admin', ana.id, ana.version, 'u-ana');
    await h.writes.unlinkMember(SCOPE, 'u-admin', ana.id, await version(h, ana.id));
    await h.writes.unlinkMember(SCOPE, 'u-admin', ana.id, await version(h, ana.id));
    expect((await h.reads.contactPage(ORG, ana.id))?.member).toBeNull();
    expect(h.told.map((notice) => [notice.userId, notice.linked])).toEqual([
      ['u-ana', true],
      ['u-ana', false],
    ]);
  });
});

describe('a member who leaves (#284)', () => {
  it('keeps the link, shows "former member", and every app reads them as not linked', async () => {
    const h = setup();
    const ana = await contact(h, 'Ana Cruz');
    await h.writes.linkMember(SCOPE, 'u-admin', ana.id, ana.version, 'u-ana');
    expect(await h.crm.linkedMembers(ORG, [ana.id])).toEqual(new Map([[ana.id, 'u-ana']]));
    expect(await h.crm.contactForMember(ORG, 'u-ana')).toMatchObject({ contactId: ana.id, name: 'Ana Cruz' });

    h.people.leave('u-ana');
    expect((await h.reads.contactPage(ORG, ana.id))?.member?.state).toBe('former_member');
    expect(await h.crm.linkedMembers(ORG, [ana.id])).toEqual(new Map());
    expect(await h.crm.contactForMember(ORG, 'u-ana')).toBeNull();
  });

  it('with the membership port unbound, a link reads "unknown" and no app acts on it', async () => {
    const h = setup();
    const ana = await contact(h, 'Ana Cruz');
    await h.writes.linkMember(SCOPE, 'u-admin', ana.id, ana.version, 'u-ana');
    const blind = new CrmService(h.client);
    expect((await blind.contactPage(ORG, ana.id))?.member?.state).toBe('unknown');
    expect(await new CrmDirectoryService(h.client, blind, h.writes).linkedMembers(ORG, [ana.id])).toEqual(new Map());
  });
});

describe('the link picker (#284)', () => {
  it('lists current members with the contact that already has each', async () => {
    const h = setup();
    const ana = await contact(h, 'Ana Cruz');
    await h.writes.linkMember(SCOPE, 'u-admin', ana.id, ana.version, 'u-ana');
    const offered = await h.reads.linkableMembers(ORG, 'u-');
    expect(offered.map((member) => [member.userId, member.linkedContactName])).toEqual([
      ['u-ana', 'Ana Cruz'],
      ['u-ben', null],
    ]);
  });
});

describe('merging linked contacts (#256 × #284)', () => {
  it('refuses to merge two contacts linked to different accounts', async () => {
    const h = setup();
    const ana = await contact(h, 'Ana Cruz');
    const ben = await contact(h, 'Ana (Ben)');
    await h.writes.linkMember(SCOPE, 'u-admin', ana.id, ana.version, 'u-ana');
    await h.writes.linkMember(SCOPE, 'u-admin', ben.id, ben.version, 'u-ben');
    await expect(h.merges.merge(ORG, 'u-admin', ana.id, ben.id)).rejects.toMatchObject({
      reason: 'merge_linked_members',
    });
    expect(h.client.state.crmMerge).toHaveLength(0);
  });

  it('moves the merged contact’s link to the kept one, logging both', async () => {
    const h = setup();
    const kept = await contact(h, 'Ana Cruz');
    const merged = await contact(h, 'Ana C.');
    await h.writes.linkMember(SCOPE, 'u-admin', merged.id, merged.version, 'u-ana');
    await h.merges.merge(ORG, 'u-admin', kept.id, merged.id);

    const userOf = (id: string) => h.client.state.crmContact.find((row) => row.id === id)?.userId;
    expect([userOf(kept.id), userOf(merged.id)]).toEqual(['u-ana', null]);
    expect(await h.crm.linkedMembers(ORG, [merged.id])).toEqual(new Map([[merged.id, 'u-ana']]));
    expect(
      h.client.state.crmChange.filter((row) => row.field === 'member').map((row) => [row.contactId, row.toValue]),
    ).toEqual([
      [merged.id, 'u-ana'],
      [kept.id, 'u-ana'],
      [merged.id, null],
    ]);
  });
});
