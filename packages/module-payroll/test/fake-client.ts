import type { PayrollWriteClient } from '../src/server/payroll.repository.js';

/**
 * An in-memory stand-in for the host's Prisma client — the books' fake, with
 * payroll's tables. It keeps the promises the rules under test rely on: the
 * `@@unique` constraints of prisma/payroll.prisma raising `P2002` (NULLs never
 * clash), the ROLLBACK of a failed transaction, and `updatedAt` moving. It
 * throws on any operator it does not support, so a new query cannot pass
 * against a fake that silently ignored its filter.
 */

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

export const TABLES = [
  'payrollEmployee',
  'payrollRecurringLine',
  'payrollRun',
  'payrollPayslip',
  'payrollLine',
  'payrollChange',
  'payrollSettings',
] as const;
export type TableName = (typeof TABLES)[number];
export type FakeState = Record<TableName, Row[]>;

/** Mirrors prisma/payroll.prisma. */
const UNIQUES: Record<TableName, string[][]> = {
  payrollEmployee: [['id'], ['workspaceId', 'crmContactId']],
  payrollRecurringLine: [['id']],
  payrollRun: [['id']],
  payrollPayslip: [['id'], ['runId', 'employeeId']],
  payrollLine: [['id']],
  payrollChange: [['id']],
  payrollSettings: [['workspaceId']],
};

/** Relation filters the services send. None. */
const RELATIONS: Partial<Record<TableName, Record<string, { table: TableName; key: string }>>> = {};

const DEFAULTS: Record<TableName, (id: string, now: Date) => Row> = {
  payrollEmployee: (id, now) => ({
    id,
    position: '',
    endDay: null,
    frequencySince: null,
    version: 1,
    createdAt: now,
    updatedAt: now,
  }),
  payrollRecurringLine: (id, now) => ({ id, createdAt: now }),
  payrollRun: (id, now) => ({
    id,
    status: 'draft',
    version: 1,
    reopened: 0,
    correctsRunId: null,
    createdAt: now,
    updatedAt: now,
    finalizedAt: null,
    finalizedById: null,
    voidedAt: null,
    voidedById: null,
    voidReason: null,
    paidAt: null,
    paidById: null,
    paidPlace: null,
    booksState: 'none',
    booksNote: null,
  }),
  payrollPayslip: (id, now) => ({
    id,
    position: '',
    dayHundredths: 0,
    hourMinutes: 0,
    overtimeMinutes: 0,
    baseOverride: null,
    overtime: 0,
    additions: 0,
    deductions: 0,
    selfEdited: false,
    memberUserId: null,
    createdAt: now,
    updatedAt: now,
  }),
  payrollLine: (id, now) => ({ id, recurring: false, createdAt: now }),
  payrollChange: (id, now) => ({ id, createdAt: now }),
  payrollSettings: (_id, now) => ({ weekStartsOn: 1, overtimeBp: 12500, version: 1, updatedAt: now }),
};

export function emptyState(): FakeState {
  return Object.fromEntries(TABLES.map((table) => [table, []])) as unknown as FakeState;
}

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !(value instanceof Date) && !Array.isArray(value);

const same = (a: unknown, b: unknown): boolean =>
  a instanceof Date && b instanceof Date ? a.getTime() === b.getTime() : a === b;

const OPERATORS = new Set(['in', 'notIn', 'not', 'contains', 'mode', 'gt', 'gte', 'lt', 'lte']);

/** A LIKE pattern as a regex: `%` any run, `_` any one character, `\x` a literal x. */
function likeToRegex(pattern: string, insensitive: boolean): RegExp {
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
  return new RegExp(`^.*${source}.*$`, insensitive ? 'is' : 's');
}

function compare(a: unknown, b: unknown): number {
  // Postgres sorts NULL LAST ascending.
  if (a === null || a === undefined) return b === null || b === undefined ? 0 : 1;
  if (b === null || b === undefined) return -1;
  const x = a instanceof Date ? a.getTime() : (a as number | string | bigint);
  const y = b instanceof Date ? b.getTime() : (b as number | string | bigint);
  if (x === y) return 0;
  return x < y ? -1 : 1;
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

function copy(row: Row): Row {
  const out: Row = {};
  for (const [key, value] of Object.entries(row)) out[key] = Array.isArray(value) ? [...value] : value;
  return out;
}

export interface FakeClient extends PayrollWriteClient {
  state: FakeState;
  /** How many transactions ran — so a test can prove a write was one. */
  transactions: number;
}

export function fakeClient(state: FakeState = emptyState()): FakeClient {
  let tick = 0;
  const now = () => new Date(Date.UTC(2026, 9, 1, 2, 0, 0, tick++));
  const nextId = (table: TableName) => `${table}-${++tick}`;

  function matches(table: TableName, row: Row, where: Where | undefined): boolean {
    if (!where) return true;
    return Object.entries(where).every(([key, condition]) => {
      if (key === 'OR') return (condition as Where[]).some((branch) => matches(table, row, branch));
      const relation = RELATIONS[table]?.[key];
      if (relation) {
        const target = state[relation.table].find((candidate) => candidate.id === row[relation.key]);
        return target !== undefined && matches(relation.table, target, condition as Where);
      }
      if (!isPlainObject(condition)) return same(row[key], condition);
      return Object.entries(condition).every(([operator, value]) => {
        if (!OPERATORS.has(operator)) throw new Error(`fake client: unsupported operator '${operator}' on ${key}`);
        const field = row[key];
        switch (operator) {
          case 'in':
            return (value as unknown[]).some((candidate) => same(field, candidate));
          case 'notIn':
            return !(value as unknown[]).some((candidate) => same(field, candidate));
          case 'not':
            return value === null ? field !== null && field !== undefined : !same(field, value);
          case 'contains':
            return (
              typeof field === 'string' && likeToRegex(value as string, condition.mode === 'insensitive').test(field)
            );
          case 'gt':
            return field !== null && field !== undefined && compare(field, value) > 0;
          case 'gte':
            return field !== null && field !== undefined && compare(field, value) >= 0;
          case 'lt':
            return field !== null && field !== undefined && compare(field, value) < 0;
          case 'lte':
            return field !== null && field !== undefined && compare(field, value) <= 0;
          default:
            return true;
        }
      });
    });
  }

  function assertUnique(table: TableName, candidate: Row, ignore?: Row): void {
    for (const fields of UNIQUES[table]) {
      if (fields.some((field) => candidate[field] === null || candidate[field] === undefined)) continue;
      const clash = state[table].some(
        (row) => row !== ignore && fields.every((field) => same(row[field], candidate[field])),
      );
      if (clash) {
        throw Object.assign(new Error(`Unique constraint failed on ${table}(${fields.join(', ')})`), { code: 'P2002' });
      }
    }
  }

  function asStored(_table: TableName, data: Row): Row {
    return { ...data };
  }

  function apply(table: TableName, row: Row, data: Row): void {
    const next = copy(row);
    for (const [field, value] of Object.entries(asStored(table, data))) {
      if (isPlainObject(value) && 'increment' in value)
        next[field] = (row[field] as number) + (value.increment as number);
      else next[field] = value;
    }
    assertUnique(table, next, row);
    Object.assign(row, next);
    if ('updatedAt' in row) row.updatedAt = now();
  }

  function delegate(table: TableName) {
    const create = async ({ data }: { data: Row }) => {
      const row = { ...DEFAULTS[table](nextId(table), now()), ...asStored(table, copy(data)) };
      assertUnique(table, row);
      state[table].push(row);
      return copy(row);
    };
    const find = ({ where }: { where: Where }) => {
      const row = state[table].find((candidate) => matches(table, candidate, where));
      return row ? copy(row) : null;
    };
    return {
      findFirst: async (args: { where: Where }) => find(args),
      findUnique: async (args: { where: Where }) => find(args),
      findMany: async (args: { where?: Where; orderBy?: unknown; take?: number }) => {
        const rows = sortRows(
          state[table].filter((row) => matches(table, row, args.where)),
          args.orderBy,
        );
        return rows.slice(0, args.take).map((row) => copy(row));
      },
      count: async ({ where }: { where: Where }) => state[table].filter((row) => matches(table, row, where)).length,
      create,
      updateMany: async ({ where, data }: { where: Where; data: Row }) => {
        const rows = state[table].filter((row) => matches(table, row, where));
        for (const row of rows) apply(table, row, data);
        return { count: rows.length };
      },
      deleteMany: async ({ where }: { where: Where }) => {
        const rows = state[table].filter((row) => matches(table, row, where));
        state[table] = state[table].filter((row) => !rows.includes(row));
        return { count: rows.length };
      },
      upsert: async ({ where, create: createData, update }: { where: Where; create: Row; update: Row }) => {
        const row = state[table].find((candidate) => matches(table, candidate, where));
        if (!row) return create({ data: createData });
        apply(table, row, update);
        return copy(row);
      },
    };
  }

  const client = {
    state,
    transactions: 0,
    ...Object.fromEntries(TABLES.map((table) => [table, delegate(table)])),
    async $transaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
      client.transactions += 1;
      const snapshot = Object.fromEntries(
        TABLES.map((table) => [table, state[table].map((row) => copy(row))]),
      ) as FakeState;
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
