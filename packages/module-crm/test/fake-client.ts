import type { CrmWriteClient } from '../src/server/crm.repository.js';

/**
 * An in-memory stand-in for the host's Prisma client, keeping the promises the
 * rules under test depend on:
 *
 *   - `contains` / `startsWith` with LIKE semantics (`%`, `_`, `\`), as Postgres;
 *   - the ROLLBACK of a failed transaction;
 *   - `@@unique([contactId, companyId])` and `@@unique([organizationId, userId])` raising `P2002`;
 *   - the `crm_detail_one_owner` CHECK: a detail with no owner, or two, is refused;
 *   - `updatedAt` moving on every update.
 *
 * ⚠ It supports only the operators the services send, and throws on anything
 * else, so a new query cannot pass against a fake that ignored its filter.
 *
 * Timestamps follow the real clock (plus a tick per write), because the adding
 * throttle compares `createdAt` with the service's own `new Date()`.
 */

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

export const TABLES = [
  'crmContact',
  'crmCompany',
  'crmCompanyContact',
  'crmDetail',
  'crmChange',
  'crmMerge',
  'crmMergeStep',
] as const;
export type TableName = (typeof TABLES)[number];
export type FakeState = Record<TableName, Row[]>;

const UNIQUES: Record<TableName, string[][]> = {
  // #284: one contact per member in an organization; NULL never collides (`same` below must treat it so).
  crmContact: [['id'], ['organizationId', 'userId']],
  crmCompany: [['id']],
  crmCompanyContact: [['id'], ['contactId', 'companyId']],
  crmDetail: [['id']],
  crmChange: [['id']],
  crmMerge: [['id'], ['mergedContactId']],
  crmMergeStep: [['mergeId', 'app']],
};

const STAMPED = (id: string, now: Date): Row => ({
  id,
  version: 1,
  archivedAt: null,
  createdAt: now,
  updatedAt: now,
});

const DEFAULTS: Record<TableName, (id: string, now: Date) => Row> = {
  // As the schema's defaults: every #268 field absent or empty until written.
  crmContact: (id, now) => ({
    ...STAMPED(id, now),
    note: '',
    mergedIntoId: null,
    countryCode: null,
    nickname: '',
    nicknameKey: '',
    birthday: null,
    userId: null,
  }),
  crmCompany: (id, now) => ({
    ...STAMPED(id, now),
    note: '',
    countryCode: null,
    registrationNumber: null,
    registrationKey: null,
    taxId: null,
    taxIdKey: null,
  }),
  crmCompanyContact: (id, now) => ({ ...STAMPED(id, now), title: '' }),
  crmDetail: (id, now) => ({ ...STAMPED(id, now), label: '', primary: false }),
  crmChange: (id, now) => ({ id, createdAt: now }),
  crmMerge: (id, now) => ({ id, completedAt: null, createdAt: now }),
  crmMergeStep: (_id, now) => ({ moved: 0, doneAt: now }),
};

export function emptyState(): FakeState {
  return Object.fromEntries(TABLES.map((table) => [table, []])) as unknown as FakeState;
}

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !(value instanceof Date) && !Array.isArray(value);

const same = (a: unknown, b: unknown): boolean =>
  a instanceof Date && b instanceof Date ? a.getTime() === b.getTime() : a === b;

function likeToRegex(pattern: string, anchor: 'contains' | 'startsWith'): RegExp {
  let source = '';
  for (let i = 0; i < pattern.length; i += 1) {
    const character = pattern[i] ?? '';
    if (character === '\\' && i + 1 < pattern.length) {
      i += 1;
      source += (pattern[i] ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      continue;
    }
    if (character === '%') source += '.*';
    else if (character === '_') source += '.';
    else source += character.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(anchor === 'contains' ? `^.*${source}.*$` : `^${source}.*$`, 's');
}

function compare(a: unknown, b: unknown): number {
  const x = a instanceof Date ? a.getTime() : (a as number | string);
  const y = b instanceof Date ? b.getTime() : (b as number | string);
  if (x === y) return 0;
  return x < y ? -1 : 1;
}

function matches(row: Row, where: Where | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, condition]) => {
    if (key === 'OR') return (condition as Where[]).some((branch) => matches(row, branch));
    if (key === 'AND') return (condition as Where[]).every((branch) => matches(row, branch));
    if (!isPlainObject(condition)) return same(row[key], condition);
    return Object.entries(condition).every(([operator, value]) => {
      switch (operator) {
        case 'in':
          return (value as unknown[]).some((candidate) => same(row[key], candidate));
        case 'not':
          return !same(row[key], value);
        case 'gt':
          return row[key] !== null && compare(row[key], value) > 0;
        case 'gte':
          return row[key] !== null && compare(row[key], value) >= 0;
        case 'contains':
          return likeToRegex(value as string, 'contains').test(String(row[key]));
        case 'startsWith':
          return likeToRegex(value as string, 'startsWith').test(String(row[key]));
        default:
          throw new Error(`fake client: unsupported operator '${operator}' on ${key}`);
      }
    });
  });
}

function sortRows(rows: Row[], orderBy: unknown): Row[] {
  const clauses = (Array.isArray(orderBy) ? orderBy : orderBy ? [orderBy] : []) as Record<string, 'asc' | 'desc'>[];
  return [...rows].sort((a, b) => {
    for (const clause of clauses) {
      for (const [field, direction] of Object.entries(clause)) {
        const order = compare(a[field], b[field]);
        if (order !== 0) return order * (direction === 'desc' ? -1 : 1);
      }
    }
    return 0;
  });
}

const copy = (row: Row): Row => ({ ...row });

/** The values an update sets, without its `{ increment }` operations — enough for a unique check. */
const plain = (data: Row): Row =>
  Object.fromEntries(Object.entries(data).filter(([, value]) => !(isPlainObject(value) && 'increment' in value)));

export interface FakeClient extends CrmWriteClient {
  state: FakeState;
  /** Run before the next `updateMany` — to lose a race on purpose. */
  beforeNextWrite(hook: () => void): void;
}

export function fakeClient(state: FakeState = emptyState()): FakeClient {
  let tick = 0;
  const now = () => new Date(Date.now() + tick++);
  const nextId = (table: TableName) => `${table}-${++tick}`;
  let hook: (() => void) | null = null;

  /**
   * As Postgres: a key with a NULL part never collides (two unlinked contacts),
   * and an UPDATE is checked too — linking an account is an `updateMany` (#284).
   */
  function assertUnique(table: TableName, candidate: Row, self?: Row): void {
    for (const fields of UNIQUES[table]) {
      if (fields.some((field) => candidate[field] === null || candidate[field] === undefined)) continue;
      const clash = (row: Row) => row !== self && fields.every((field) => same(row[field], candidate[field]));
      if (state[table].some(clash)) {
        throw Object.assign(new Error(`Unique constraint failed on ${table}(${fields.join(', ')})`), { code: 'P2002' });
      }
    }
  }

  function assertOneOwner(row: Row): void {
    const owners = [row.contactId, row.companyContactId, row.companyId].filter((id) => id !== null && id !== undefined);
    if (owners.length !== 1) throw new Error('fake client: crm_detail_one_owner violated');
  }

  function apply(row: Row, data: Row): void {
    for (const [field, value] of Object.entries(data)) {
      row[field] =
        isPlainObject(value) && 'increment' in value ? (row[field] as number) + (value.increment as number) : value;
    }
    if ('updatedAt' in row) row.updatedAt = now();
  }

  function delegate(table: TableName) {
    const create = async ({ data }: { data: Row }) => {
      const row = { ...DEFAULTS[table](nextId(table), now()), ...copy(data) };
      if (table === 'crmDetail') assertOneOwner(row);
      assertUnique(table, row);
      state[table].push(row);
      return copy(row);
    };
    return {
      findFirst: async ({ where }: { where: Where }) => {
        const row = state[table].find((candidate) => matches(candidate, where));
        return row ? copy(row) : null;
      },
      findMany: async (args: { where?: Where; orderBy?: unknown; take?: number }) => {
        const rows = sortRows(
          state[table].filter((row) => matches(row, args.where)),
          args.orderBy,
        );
        return rows.slice(0, args.take ?? undefined).map(copy);
      },
      count: async ({ where }: { where: Where }) => state[table].filter((row) => matches(row, where)).length,
      create,
      createMany: async ({ data }: { data: Row[] }) => {
        for (const one of data) await create({ data: one });
        return { count: data.length };
      },
      updateMany: async ({ where, data }: { where: Where; data: Row }) => {
        const pending = hook;
        hook = null;
        pending?.();
        const rows = state[table].filter((row) => matches(row, where));
        for (const row of rows) assertUnique(table, { ...row, ...plain(data) }, row);
        for (const row of rows) apply(row, data);
        return { count: rows.length };
      },
    };
  }

  const client = {
    state,
    beforeNextWrite(next: () => void) {
      hook = next;
    },
    crmContact: delegate('crmContact'),
    crmCompany: delegate('crmCompany'),
    crmCompanyContact: delegate('crmCompanyContact'),
    crmDetail: delegate('crmDetail'),
    crmChange: delegate('crmChange'),
    crmMerge: delegate('crmMerge'),
    crmMergeStep: delegate('crmMergeStep'),
    async $transaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
      const snapshot = Object.fromEntries(TABLES.map((table) => [table, state[table].map(copy)])) as FakeState;
      try {
        return await fn(client);
      } catch (error) {
        for (const table of TABLES) state[table] = snapshot[table];
        throw error;
      }
    },
  };
  return client as unknown as FakeClient;
}
