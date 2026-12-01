import type {
  ContactCurrent as PosContactCurrent,
  ContactDirectory as PosContactDirectory,
  ContactDraft as PosContactDraft,
  ContactEntry as PosContactEntry,
  ContactGroup as PosContactGroup,
  ContactRef as PosContactRef,
} from '@kwtech/module-kit';

/**
 * An in-memory CRM behind booking's `BookingCustomerDirectory` port (a copy of the
 * POS's test fake: tests may not import another package's tests): the shape the
 * app's adapter answers with, without a CRM. Contacts are added with `put`;
 * `rename` and `archive` change them as the CRM would, so a test sees today's
 * values move while an order's values at the time stay.
 */
export interface FakeContacts extends PosContactDirectory {
  put(entry: Omit<PosContactEntry, 'label' | 'phone' | 'email' | 'title'> & { title?: string }): PosContactEntry;
  rename(contactId: string, name: string): void;
  archive(contactId: string): void;
  /** Makes every call throw, as a CRM that cannot be reached. */
  fail(): void;
  added: PosContactDraft[];
}

export function fakeContacts(): FakeContacts {
  const entries: PosContactEntry[] = [];
  const archived = new Set<string>();
  const added: PosContactDraft[] = [];
  let failing = false;
  const check = () => {
    if (failing) throw new Error('connect ECONNREFUSED');
  };
  const live = (entry: PosContactEntry) => !archived.has(entry.contactId);
  const groupsOf = (list: readonly PosContactEntry[]): PosContactGroup[] => {
    const ids = [...new Set(list.map((entry) => entry.contactId))];
    return ids.map((contactId) => {
      const own = entries.filter((entry) => entry.contactId === contactId);
      return { contactId, name: own[0]?.contactName ?? '', entries: own };
    });
  };
  return {
    added,
    put(input) {
      const entry: PosContactEntry = {
        title: '',
        ...input,
        label: `${input.contactName} (${input.companyName ?? 'Personal'})`,
        phone: input.details.find((d) => d.kind === 'mobile')?.value ?? null,
        email: input.details.find((d) => d.kind === 'email')?.value ?? null,
      };
      // The same entry again replaces it, as a test re-picking somebody expects.
      const at = entries.findIndex((one) => one.contactId === entry.contactId && one.companyId === entry.companyId);
      if (at >= 0) entries[at] = entry;
      else entries.push(entry);
      return entry;
    },
    rename(contactId, name) {
      for (const entry of entries) if (entry.contactId === contactId) entry.contactName = name;
    },
    archive(contactId) {
      archived.add(contactId);
    },
    fail() {
      failing = true;
    },
    async search(_org, term) {
      check();
      const needle = term.toLowerCase();
      return groupsOf(entries.filter((entry) => live(entry) && entry.contactName.toLowerCase().includes(needle)));
    },
    async groups(_org, contactIds) {
      check();
      return groupsOf(entries.filter((entry) => live(entry) && contactIds.includes(entry.contactId)));
    },
    async entry(_org, contactId, companyId) {
      check();
      const found = entries.find((entry) => entry.contactId === contactId && entry.companyId === companyId);
      return found && live(found) ? found : null;
    },
    async current(_org, refs: readonly PosContactRef[]): Promise<PosContactCurrent[]> {
      check();
      return refs.flatMap((ref) => {
        const entry = entries.find((one) => one.contactId === ref.contactId && one.companyId === ref.companyId);
        if (!entry) return [];
        const detail = entry.details.find((one) => one.id === ref.detailId) ?? entry.details[0];
        return [
          {
            ...ref,
            contactName: entry.contactName,
            contactArchived: archived.has(entry.contactId),
            companyName: entry.companyName,
            companyArchived: false,
            contact: detail?.value ?? null,
          },
        ];
      });
    },
    async duplicates(_org, draft) {
      check();
      return groupsOf(entries.filter((entry) => entry.contactName === draft.name)).map((group) => ({
        ...group,
        reasons: ['same_name'],
      }));
    },
    async add(_scope, _actor, draft) {
      check();
      added.push(draft);
      const contactId = `crm-${entries.length + 1}`;
      return this.put({
        contactId,
        contactName: draft.name,
        companyId: null,
        companyName: null,
        details: draft.phone
          ? [{ id: `${contactId}-m`, kind: 'mobile', value: draft.phone, label: '', primary: true }]
          : [],
      });
    },
  };
}
