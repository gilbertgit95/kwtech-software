import type {
  ContactCurrent,
  ContactDirectory,
  ContactEntry,
  ContactGroup,
  ContactRef,
  LimitChecker,
} from '@kwtech/module-kit';
import { PayrollEventPublisher } from '../src/server/payroll.events.js';
import type { PayrollEvent, PayrollPubSub } from '../src/server/payroll.pubsub.js';
import { PayrollService } from '../src/server/payroll.service.js';
import { PayrollContactService } from '../src/server/payroll-contact.service.js';
import { PayrollEmployeeService } from '../src/server/payroll-employee.service.js';
import { PayrollMineService } from '../src/server/payroll-mine.service.js';
import { PayrollRunService } from '../src/server/payroll-run.service.js';
import { PayrollTimeZoneService } from '../src/server/payroll-time-zone.service.js';
import type {
  PayrollBooksLedger,
  PayrollNotifier,
  PayrollPeople,
  PayrollWorkspaceDirectory,
} from '../src/server/ports.js';
import { type FakeClient, fakeClient } from './fake-client.js';

export const SCOPE = { organizationId: 'org-1', workspaceId: 'ws-1' };
export const ACTOR = 'user-boss';
/** 2026-12-06 10:00 in Manila. */
export const NOW = new Date('2026-12-06T02:00:00.000Z');

interface FakeContact {
  name: string;
  archived?: boolean;
}

/** A CRM with just enough: entries for `link`, `current` for names. */
export function fakeDirectory(contacts: Record<string, FakeContact>): ContactDirectory {
  const entryOf = (contactId: string): ContactEntry | null => {
    const contact = contacts[contactId];
    if (!contact || contact.archived) return null;
    return {
      contactId,
      contactName: contact.name,
      companyId: null,
      companyName: null,
      title: '',
      label: `${contact.name} (Personal)`,
      phone: null,
      email: null,
      details: [],
    };
  };
  const group = (contactId: string): ContactGroup | null => {
    const entry = entryOf(contactId);
    return entry ? { contactId, name: entry.contactName, entries: [entry] } : null;
  };
  return {
    async search(_org, term) {
      return Object.keys(contacts)
        .filter((id) => contacts[id]?.name.toLowerCase().includes(term.toLowerCase()))
        .map(group)
        .filter((one): one is ContactGroup => one !== null);
    },
    async groups(_org, ids) {
      return ids.map(group).filter((one): one is ContactGroup => one !== null);
    },
    async entry(_org, contactId) {
      return entryOf(contactId);
    },
    async current(_org, refs: readonly ContactRef[]): Promise<readonly ContactCurrent[]> {
      return refs
        .filter((ref) => contacts[ref.contactId])
        .map((ref) => ({
          ...ref,
          contactName: contacts[ref.contactId]?.name ?? '',
          contactArchived: contacts[ref.contactId]?.archived ?? false,
          companyName: null,
          companyArchived: false,
          contact: null,
        }));
    },
    async duplicates() {
      return [];
    },
    async add() {
      throw new Error('not in these tests');
    },
  };
}

/** Who each contact is: contactId → userId. */
export function fakePeople(links: Record<string, string>): PayrollPeople {
  return {
    async linkedMembers(_org, contactIds) {
      return new Map(contactIds.filter((id) => links[id]).map((id) => [id, links[id] as string]));
    },
    async contactForMember(_org, userId) {
      const found = Object.entries(links).find(([, user]) => user === userId);
      return found ? { contactId: found[0] } : null;
    },
  };
}

export interface Harness {
  client: FakeClient;
  events: PayrollEvent[];
  reads: PayrollService;
  employees: PayrollEmployeeService;
  runs: PayrollRunService;
  mine: PayrollMineService;
}

export function harness(
  options: {
    contacts?: Record<string, FakeContact>;
    people?: PayrollPeople | null;
    limits?: LimitChecker;
    timeZone?: string;
    /** The books (#288). Omitted: UNBOUND — no books in this install. */
    books?: FakeBooks;
    /** Omitted: unbound — nobody is told (#289). */
    notifier?: PayrollNotifier;
    /** Omitted: unbound — "A workspace" (#289). */
    workspaces?: PayrollWorkspaceDirectory;
  } = {},
): Harness {
  const client = fakeClient();
  const events: PayrollEvent[] = [];
  const pubsub: PayrollPubSub = {
    async publish(_trigger, payload) {
      events.push(payload as PayrollEvent);
    },
    async *asyncIterableIterator<T>(): AsyncIterableIterator<T> {
      // Not read in these tests.
    },
  };
  const directory = fakeDirectory(options.contacts ?? {});
  const people = options.people === null ? undefined : (options.people ?? fakePeople({}));
  const zones = new PayrollTimeZoneService({ timeZoneOf: async () => options.timeZone ?? 'Asia/Manila' });
  const publisher = new PayrollEventPublisher(pubsub);
  const contacts = new PayrollContactService(client, directory);
  return {
    client,
    events,
    reads: new PayrollService(client, contacts, zones, undefined, options.limits, options.books),
    employees: new PayrollEmployeeService(client, contacts, zones, publisher, options.limits),
    runs: new PayrollRunService(client, contacts, publisher, zones, people, options.books, options.notifier),
    mine: new PayrollMineService(client, options.workspaces),
  };
}

/** An employee, the defaults a twice-a-month salary of ₱15,000.00 from 1 Nov. */
export async function addEmployee(
  h: Harness,
  crmContactId: string,
  overrides: Partial<{
    basis: string;
    frequency: string;
    rate: number;
    startDay: string;
    endDay: string | null;
    position: string;
  }> = {},
  scope: { organizationId: string; workspaceId: string } = SCOPE,
): Promise<string> {
  return h.employees.add(
    scope,
    ACTOR,
    {
      crmContactId,
      position: overrides.position ?? 'Staff',
      basis: overrides.basis ?? 'salary',
      frequency: overrides.frequency ?? 'semi_monthly',
      rate: overrides.rate ?? 1_500_000,
      startDay: overrides.startDay ?? '2026-11-01',
      endDay: overrides.endDay ?? null,
    },
    NOW,
  );
}

/** An in-memory books (#288): entries by client id, closed through a day, and able to fail. */
export interface FakeBooks extends PayrollBooksLedger {
  entries: Map<string, { amount: number; place: string; day: string; voided: boolean }>;
  closedThrough: string | null;
  down: boolean;
}

export function fakeBooks(): FakeBooks {
  const books: FakeBooks = {
    entries: new Map(),
    closedThrough: null,
    down: false,
    async record(_scope, _actorId, entry) {
      if (books.down) throw new Error('books are down');
      if (books.closedThrough !== null && entry.day <= books.closedThrough) {
        return { ok: false, closed: true, message: 'That day is closed.' };
      }
      // A replay returns what is there: one entry a run.
      if (!books.entries.has(entry.clientId)) {
        books.entries.set(entry.clientId, { amount: entry.amount, place: entry.place, day: entry.day, voided: false });
      }
      return { ok: true };
    },
    async void(_scope, _actorId, clientId) {
      const entry = books.entries.get(clientId);
      if (!entry || entry.voided) return { ok: true };
      if (books.closedThrough !== null && entry.day <= books.closedThrough) {
        return { ok: false, closed: true, message: 'That day is closed.' };
      }
      entry.voided = true;
      return { ok: true };
    },
    async firstOpenDay() {
      if (books.closedThrough === null) return null;
      const next = new Date(`${books.closedThrough}T00:00:00Z`);
      next.setUTCDate(next.getUTCDate() + 1);
      return next.toISOString().slice(0, 10);
    },
  };
  return books;
}
