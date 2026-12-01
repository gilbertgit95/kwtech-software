import type { CrmDirectoryEntry, CrmDirectoryGroup } from '@kwtech/module-crm';
import { CrmDirectoryService } from '@kwtech/module-crm/server';
import type {
  ContactCurrent,
  ContactDirectory,
  ContactDraft,
  ContactDuplicate,
  ContactEntry,
  ContactGroup,
  ContactRef,
} from '@kwtech/module-kit';

/**
 * THE CRM AS EVERY OTHER APP SEES IT (#250): one adapter, bound to each app's
 * own `ContactDirectory` token — the POS's customers (#252), the books'
 * investors and borrowers (#253), and the rest as they join. It is here
 * because no module may import another (PLAN §9).
 *
 * Each app's resolvers are guarded by THAT app's keys (`pos:sell`,
 * `books:manage_investors`, …): nobody needs a CRM key to pick a person.
 * Everything else — the plan's contact cap, the per-person throttle, the change
 * log, "archived is never offered" — is the CRM's own `CrmDirectoryService`,
 * from the CRM's own module instance (`CRM_SERVER_MODULE` in app.module.ts),
 * never a second copy reading `crm_*` here.
 *
 * ⚠ ORGANIZATION ONLY on reads: CRM rows carry no workspace. Only `add` takes
 * the workspace, for the caps of the plan it is under.
 *
 * The CRM's shapes and module-kit's line up field for field, and the compiler
 * checks it here; the CRM's `companyContactId` stays in the CRM.
 */
export class CrmContactDirectory implements ContactDirectory {
  constructor(private readonly crm: CrmDirectoryService) {}

  async search(organizationId: string, term: string): Promise<readonly ContactGroup[]> {
    return (await this.crm.search({ organizationId }, term)).map(group);
  }

  async groups(organizationId: string, contactIds: readonly string[]): Promise<readonly ContactGroup[]> {
    return (await this.crm.groups({ organizationId }, contactIds)).map(group);
  }

  async entry(organizationId: string, contactId: string, companyId: string | null): Promise<ContactEntry | null> {
    const found = await this.crm.entry({ organizationId }, { contactId, companyId });
    return found ? entry(found) : null;
  }

  async current(organizationId: string, refs: readonly ContactRef[]): Promise<readonly ContactCurrent[]> {
    return this.crm.current({ organizationId }, refs);
  }

  async duplicates(organizationId: string, draft: ContactDraft): Promise<readonly ContactDuplicate[]> {
    const found = await this.crm.duplicates({ organizationId }, draft);
    return found.map((one) => ({ ...group(one), reasons: one.reasons }));
  }

  async add(
    scope: { organizationId: string; workspaceId: string },
    actorId: string,
    draft: ContactDraft,
  ): Promise<ContactEntry> {
    return entry(await this.crm.add(scope, actorId, draft));
  }
}

function group(found: CrmDirectoryGroup): ContactGroup {
  return { contactId: found.contactId, name: found.name, entries: found.entries.map(entry) };
}

function entry(found: CrmDirectoryEntry): ContactEntry {
  return {
    contactId: found.contactId,
    contactName: found.contactName,
    companyId: found.companyId,
    companyName: found.companyName,
    title: found.title,
    label: found.label,
    phone: found.phone,
    email: found.email,
    details: found.details,
  };
}
