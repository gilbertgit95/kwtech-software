import type {
  PosContactCurrent,
  PosContactDirectory,
  PosContactDraft,
  PosContactDuplicate,
  PosContactEntry,
  PosContactGroup,
  PosContactRef,
} from '@kwtech/module-basic-pos/server';
import type { CrmDirectoryEntry, CrmDirectoryGroup } from '@kwtech/module-crm';
import { CrmDirectoryService } from '@kwtech/module-crm/server';

/**
 * The till's customers ARE the organization's CRM contacts (#252) — the one
 * place the two modules meet, here because neither may import the other
 * (PLAN §9).
 *
 * The POS's port is guarded by the POS's own keys (`pos:read` to search,
 * `pos:sell` to add): a cashier needs no CRM key to pick a customer (#250,
 * Permissions). Everything else — the plan's contact cap, the per-person
 * throttle, the change log, "archived is never offered" — is the CRM's own
 * `CrmDirectoryService`, from the CRM's own module instance (`CRM_SERVER_MODULE`
 * in app.module.ts), never a second copy reading `crm_*` here.
 *
 * ⚠ ORGANIZATION ONLY on reads: CRM rows carry no workspace. Only `add` takes
 * the workspace, for the caps of the plan it is under.
 *
 * The two modules' shapes are each their own; they line up field for field,
 * and the compiler checks it here.
 */
export class PosCrmContactDirectory implements PosContactDirectory {
  constructor(private readonly crm: CrmDirectoryService) {}

  async search(organizationId: string, term: string): Promise<readonly PosContactGroup[]> {
    return (await this.crm.search({ organizationId }, term)).map(group);
  }

  async groups(organizationId: string, contactIds: readonly string[]): Promise<readonly PosContactGroup[]> {
    return (await this.crm.groups({ organizationId }, contactIds)).map(group);
  }

  async entry(organizationId: string, contactId: string, companyId: string | null): Promise<PosContactEntry | null> {
    const found = await this.crm.entry({ organizationId }, { contactId, companyId });
    return found ? entry(found) : null;
  }

  async current(organizationId: string, refs: readonly PosContactRef[]): Promise<readonly PosContactCurrent[]> {
    return this.crm.current({ organizationId }, refs);
  }

  async duplicates(organizationId: string, draft: PosContactDraft): Promise<readonly PosContactDuplicate[]> {
    const found = await this.crm.duplicates({ organizationId }, draft);
    return found.map((one) => ({ ...group(one), reasons: one.reasons }));
  }

  async add(
    scope: { organizationId: string; workspaceId: string },
    actorId: string,
    draft: PosContactDraft,
  ): Promise<PosContactEntry> {
    return entry(await this.crm.add(scope, actorId, draft));
  }
}

function group(found: CrmDirectoryGroup): PosContactGroup {
  return { contactId: found.contactId, name: found.name, entries: found.entries.map(entry) };
}

/** Only what the POS's shape names: the CRM's `companyContactId` stays in the CRM. */
function entry(found: CrmDirectoryEntry): PosContactEntry {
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
