import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { env } from '../config/env.js';

/**
 * A scrubbed copy of a dev database's DATA, kept on this machine.
 * `seed-data/` is gitignored (PLAN §13, 2026-10-24): the repository carries no
 * rows, and a full copy for another computer is `pg_dump` (docs/SETUP.md §7).
 *
 *   pnpm db:snapshot           this database → seed-data/snapshot.json
 *   pnpm db:restore            snapshot.json → an EMPTY, migrated database,
 *                              then `--phase=seed`
 *   pnpm db:restore --force    the same, truncating whatever is there first
 *   pnpm db:snapshot --no-open  export without showing the file afterwards
 *
 * ## Why this is not a Seeder
 *
 * A seeder converges: it upserts by a natural key and can run on any database,
 * any number of times. A snapshot cannot. Its rows carry their own ids, and
 * `perm_role_feature`, memberships and grants point at those ids — so if the
 * sync seeders ran first and created `super-admin` under a fresh id, the
 * snapshot's `super-admin` would be skipped as a duplicate and every row that
 * references it would fail its foreign key. Restoring is a whole-database
 * operation on an empty database, and the seeders run AFTER it.
 *
 * ## What is left out, and why
 *
 * A snapshot can still be handed to somebody, so nothing that lets anyone sign
 * in is exported —
 * see `EXCLUDED_TABLES` and `SCRUBBED_COLUMNS`. After a restore the accounts
 * exist with no password: `pnpm db:seed` (which restore runs) gives the
 * SEED_USER_* and SEED_DEMO_USER_* ones theirs, and any other account uses
 * forgot-password, whose link is logged to the console while SMTP_URL is unset.
 *
 * ## Schema drift
 *
 * Tables and columns are read from the database, never listed here, so a new
 * module's tables are included without touching this file. A restore inserts
 * only the columns the snapshot and the current table share: a column added by
 * a later migration takes its default, and one dropped since is ignored.
 */

const SNAPSHOT_PATH = fileURLToPath(new URL('../../seed-data/snapshot.json', import.meta.url));
const MIGRATIONS_DIR = fileURLToPath(new URL('../../prisma/migrations/', import.meta.url));

/** The line a migration carries when its DATA steps must also run on an older snapshot. */
const REPLAY_MARKER = '-- restore: replay';

/**
 * ⚠ DATA MIGRATIONS NEWER THAN THE SNAPSHOT, replayed after its rows load.
 *
 * A restore needs the database migrated at least as far as the snapshot, and
 * usually further: the schema then has the newer columns, and the snapshot's
 * rows arrive without them. For a column that is merely new that is fine. For
 * one a migration FILLED from the data, it is not: #105's `liveOrganizationId`
 * marks each organization's one live subscription, and restored as NULL a
 * renewal finds nothing to renew and a new subscription can start beside the
 * old one (#105, review). Such a migration carries `REPLAY_MARKER` and is
 * written to run twice safely; restore runs each one newer than the snapshot,
 * in order, inside its own transaction (their BEGIN/COMMIT removed), so a
 * refusal in one rolls the whole restore back. Only migrations this database
 * has applied are replayed, and a missing migrations folder stops the restore.
 */
async function replayableMigrationsAfter(
  client: pg.ClientBase,
  migration: string,
): Promise<{ name: string; sql: string }[]> {
  // Fail rather than skip: restoring without the replay is the silent failure this exists to stop.
  if (!existsSync(MIGRATIONS_DIR)) {
    throw new Error(`No migrations at ${MIGRATIONS_DIR}; restore needs them to replay data steps.`);
  }
  // Only what THIS database has applied: replaying a migration it has not would
  // change its schema behind `_prisma_migrations`' back.
  const { rows } = await client.query<{ migration_name: string }>(
    `SELECT migration_name FROM _prisma_migrations
      WHERE migration_name > $1 AND finished_at IS NOT NULL AND rolled_back_at IS NULL`,
    [migration],
  );
  const applied = rows.map((row) => row.migration_name).sort();
  // Every applied migration's file must be here: a missing one may be the very
  // one that fills a column, and skipping it would restore without it.
  const missing = applied.filter((name) => !existsSync(`${MIGRATIONS_DIR}${name}/migration.sql`));
  if (missing.length > 0) {
    throw new Error(
      `Applied migrations missing from ${MIGRATIONS_DIR}: ${missing.join(', ')}. Check out the code they came with.`,
    );
  }
  return applied
    .map((name) => ({ name, sql: readFileSync(`${MIGRATIONS_DIR}${name}/migration.sql`, 'utf8') }))
    .filter((one) => one.sql.includes(REPLAY_MARKER))
    .map((one) => ({ name: one.name, sql: one.sql.replace(/^(BEGIN|COMMIT);$/gmu, '') }));
}

/** Snapshot format version, bumped if the file's shape changes. */
const FORMAT = 1;

/** Tables never exported, and emptied by nothing but a forced restore. */
const EXCLUDED_TABLES: Record<string, string> = {
  _prisma_migrations: 'owned by `prisma migrate`; a restore requires it, never writes it',
  auth_credential: 'password hashes',
  auth_mfa_factor: 'TOTP secrets',
  auth_recovery_code: 'MFA recovery code hashes',
  auth_identity: 'federated sign-in subjects',
  auth_session: 'live refresh tokens',
  auth_password_reset: 'live reset tokens',
  // Six-digit codes: a hash of one is brute-forced offline in seconds.
  auth_mfa_email_code: 'second-factor email code hashes',
  queue_display_pass: 'live TV display credentials',
  // ⚠ A paired computer's secret is a standing credential: its hash stays out, and so does everything that hangs off the row.
  print_agent: 'paired computers: hashes of live agent secrets',
  print_pairing_code: 'live pairing code hashes',
  print_printer: 'rows of `print_agent`, which is not exported',
  // Personal data, not a secret: the names of files people printed are often customers' names.
  studio_log: 'print history: file names that are often customers’ names',
  // The bytes live in FILES_DIR on the machine that took the snapshot, never in it: a restored row would be a broken download.
  file_entry: 'uploaded files: names of people’s documents, whose bytes are not in the snapshot',
  file_share: 'rows of `file_entry`, which is not exported',
  file_ticket: 'one-time download and upload tickets, minutes long; never worth restoring',
};

/**
 * Columns replaced on export by a SQL expression.
 *
 * An invitation's token hash is not itself a way in, but paired with the link
 * that was emailed it is one, and on a public repository there is no reason to
 * keep it. A random hash of the same shape keeps the NOT NULL + UNIQUE column
 * satisfied, and an old link simply stops matching.
 */
const SCRUBBED_COLUMNS: Record<string, Record<string, string>> = {
  perm_invitation: { tokenHash: `encode(sha256(gen_random_uuid()::text::bytea), 'hex')` },
  // A customer's manage link: the hash of a 256-bit token. Nulled — a restored booking has no working link, as one made by staff has none.
  booking_appointment: {
    manageTokenHash: 'NULL',
    /*
     * ⚠ PERSONAL DATA (#254): a booking's customer, typed or copied from the
     * CRM at the time. Scrubbing the CRM alone would leave them here.
     */
    customerName: `'Customer ' || right(id, 6)`,
    customerPhone: 'NULL',
    customerEmail: 'NULL',
    customerCompanyName: 'NULL',
  },
  /*
   * ⚠ PERSONAL DATA (#250): the CRM is every customer's, borrower's and
   * supplier's name, phone, e-mail and address. Replaced by placeholders that
   * keep each row unique and recognisable as itself, so a snapshot handed to
   * someone shows the shape of the CRM and none of the people in it.
   */
  crm_contact: { name: `'Contact ' || right(id, 6)`, nameKey: `'contact ' || right(id, 6)`, note: `''` },
  crm_company: { name: `'Company ' || right(id, 6)`, nameKey: `'company ' || right(id, 6)`, note: `''` },
  crm_company_contact: { title: `''` },
  crm_detail: { value: `'redacted ' || right(id, 6)`, valueKey: `'redacted ' || right(id, 6)`, label: `''` },
  crm_change: { fromValue: 'NULL', toValue: 'NULL' },
  /*
   * ⚠ THE SAME PEOPLE, COPIED (#252): a linked order keeps the CRM contact's
   * name, company and number AT THE TIME, and the POS's legacy customer list
   * is where they came from. Scrubbing the CRM alone would leave every name on
   * the orders. Walk-ins' typed names go too: they are the same kind of data.
   */
  pos_order: {
    customerName: `CASE WHEN "customerName" IS NULL THEN NULL ELSE 'Customer ' || right(id, 6) END`,
    customerCompanyName: `CASE WHEN "customerCompanyName" IS NULL THEN NULL ELSE 'Company' END`,
    customerContact: `CASE WHEN "customerContact" IS NULL THEN NULL ELSE 'redacted' END`,
  },
  // A delivery's supplier (#255): a business, or a person, typed or copied from the CRM at the time.
  stock_move: {
    supplier: `CASE WHEN "supplier" IS NULL THEN NULL ELSE 'Supplier ' || right(id, 6) END`,
    supplierCompanyName: 'NULL',
  },
  pos_customer: {
    name: `'Customer ' || right(id, 6)`,
    phone: 'NULL',
    email: 'NULL',
    facebookUrl: 'NULL',
    note: 'NULL',
  },
};

const quote = (identifier: string) => `"${identifier.replaceAll('"', '""')}"`;

async function tableNames(client: pg.ClientBase): Promise<string[]> {
  const { rows } = await client.query<{ name: string }>(
    `SELECT tablename AS name FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename`,
  );
  return rows.map((row) => row.name);
}

async function columnNames(client: pg.ClientBase, table: string): Promise<string[]> {
  const { rows } = await client.query<{ name: string }>(
    `SELECT column_name AS name FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = $1 AND is_generated = 'NEVER'
      ORDER BY ordinal_position`,
    [table],
  );
  return rows.map((row) => row.name);
}

async function primaryKey(client: pg.ClientBase, table: string): Promise<string[]> {
  const { rows } = await client.query<{ name: string }>(
    `SELECT a.attname AS name
       FROM pg_index i
       JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY (i.indkey)
      WHERE i.indrelid = $1::regclass AND i.indisprimary
      ORDER BY array_position(i.indkey, a.attnum)`,
    [quote(table)],
  );
  return rows.map((row) => row.name);
}

/** The newest migration applied here: the snapshot needs at least this schema. */
async function latestMigration(client: pg.ClientBase): Promise<string> {
  const { rows } = await client.query<{ name: string }>(
    `SELECT migration_name AS name FROM _prisma_migrations
      WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL
      ORDER BY migration_name DESC LIMIT 1`,
  );
  if (!rows[0]) throw new Error('No migrations have been applied to this database. Run `pnpm db:deploy` first.');
  return rows[0].name;
}

/**
 * Tables ordered so every one comes after the tables its foreign keys point at.
 * There is no cycle today; one would be a schema problem and is reported as one.
 */
async function insertionOrder(client: pg.ClientBase, tables: string[]): Promise<string[]> {
  const { rows } = await client.query<{ child: string; parent: string }>(
    `SELECT conrelid::regclass::text AS child, confrelid::regclass::text AS parent
       FROM pg_constraint WHERE contype = 'f' AND connamespace = 'public'::regnamespace`,
  );
  const unquote = (name: string) => name.replace(/^"(.*)"$/, '$1').replaceAll('""', '"');
  const parents = new Map(tables.map((table) => [table, new Set<string>()]));
  for (const { child, parent } of rows) {
    const [c, p] = [unquote(child), unquote(parent)];
    if (c !== p && parents.has(c) && parents.has(p)) parents.get(c)?.add(p);
  }

  const ordered: string[] = [];
  while (parents.size > 0) {
    const ready = [...parents].filter(([, needs]) => needs.size === 0).map(([table]) => table);
    if (ready.length === 0) throw new Error(`Foreign-key cycle between: ${[...parents.keys()].join(', ')}`);
    for (const table of ready) {
      ordered.push(table);
      parents.delete(table);
      for (const needs of parents.values()) needs.delete(table);
    }
  }
  return ordered;
}

async function exportSnapshot(client: pg.ClientBase) {
  const migration = await latestMigration(client);
  const tables = (await tableNames(client)).filter((table) => !(table in EXCLUDED_TABLES));

  /*
   * Written by hand, one row per line, from the text Postgres produced.
   *
   * One row per line so a re-export diffs as the rows that changed rather than
   * as a reflowed file. And never parsed in JS on the way out: a bigint column
   * past 2^53 would lose digits in a JSON.parse → JSON.stringify round trip.
   */
  const sections: string[] = [];
  let total = 0;
  for (const table of tables) {
    const scrub = SCRUBBED_COLUMNS[table] ?? {};
    const select = (await columnNames(client, table))
      .map((column) => (scrub[column] ? `${scrub[column]} AS ${quote(column)}` : quote(column)))
      .join(', ');
    const order = (await primaryKey(client, table)).map(quote).join(', ');
    const { rows } = await client.query<{ row: string }>(
      `SELECT row_to_json(r)::text AS row FROM (SELECT ${select} FROM ${quote(table)}${order ? ` ORDER BY ${order}` : ''}) r`,
    );
    total += rows.length;
    console.log(`  ${table.padEnd(28)} ${rows.length}`);
    const body = rows.map(({ row }) => `      ${row}`).join(',\n');
    sections.push(`    ${JSON.stringify(table)}: [${rows.length ? `\n${body}\n    ` : ''}]`);
  }

  const file = [
    '{',
    `  "format": ${FORMAT},`,
    `  "migration": ${JSON.stringify(migration)},`,
    `  "exportedAt": ${JSON.stringify(new Date().toISOString())},`,
    `  "tables": {\n${sections.join(',\n')}\n  }`,
    '}',
    '',
  ].join('\n');

  mkdirSync(dirname(SNAPSHOT_PATH), { recursive: true });
  writeFileSync(SNAPSHOT_PATH, file);
  console.log(`\n${total} row(s) from ${tables.length} table(s) → ${SNAPSHOT_PATH}`);
  console.log(`Left out: ${Object.keys(EXCLUDED_TABLES).join(', ')}.`);
}

/**
 * Shows the snapshot just written in the file manager (Explorer, from WSL), so
 * it can be copied straight away, through the repository's one helper,
 * `scripts/reveal.mjs`, which `pnpm db:backup` shares. Run as a command
 * rather than imported: this file is built into dist/ and a repo-root script
 * is outside what this app compiles or ships.
 *
 * Never a step that can fail the export: the file is on disk when this runs,
 * so a failed spawn is a warning. Skipped without a terminal (a script, CI) and
 * with `--no-open`, checked HERE because the child's own stdout is not the
 * terminal and its argv does not carry ours.
 */
function revealSnapshot() {
  if (!process.stdout.isTTY || process.env.CI || process.argv.includes('--no-open')) return;
  const script = fileURLToPath(new URL('../../../../scripts/reveal.mjs', import.meta.url));
  if (!existsSync(script)) return;
  const result = spawnSync(process.execPath, [script, SNAPSHOT_PATH], { stdio: 'inherit' });
  if (result.status !== 0) console.warn('Could not open the file manager.');
}

interface Snapshot {
  format: number;
  migration: string;
  tables: Record<string, Record<string, unknown>[]>;
}

function readSnapshot(): Snapshot {
  if (!existsSync(SNAPSHOT_PATH)) throw new Error(`No snapshot at ${SNAPSHOT_PATH}. Run \`pnpm db:snapshot\` first.`);
  /*
   * An integer too large for a double is kept as its source TEXT. It goes back
   * to Postgres as a JSON string, which json_populate_recordset parses with the
   * column's own type — so a bigint arrives with every digit.
   */
  const keepPrecision = (_key: string, value: unknown, context?: { source?: string }) =>
    typeof value === 'number' && Number.isInteger(value) && !Number.isSafeInteger(value) && context?.source
      ? context.source
      : value;
  const snapshot = JSON.parse(
    readFileSync(SNAPSHOT_PATH, 'utf8'),
    keepPrecision as (key: string, value: unknown) => unknown,
  ) as Snapshot;
  if (snapshot.format !== FORMAT) {
    throw new Error(`Snapshot format ${snapshot.format} is not ${FORMAT}. Re-export it with this version.`);
  }
  return snapshot;
}

async function restoreSnapshot(client: pg.ClientBase, force: boolean) {
  const snapshot = readSnapshot();

  const { rowCount } = await client.query(
    `SELECT 1 FROM _prisma_migrations
      WHERE migration_name = $1 AND finished_at IS NOT NULL AND rolled_back_at IS NULL`,
    [snapshot.migration],
  );
  if (!rowCount) {
    throw new Error(
      `The snapshot was taken at migration ${snapshot.migration}, which this database has not applied.\n` +
        'Run `pnpm db:deploy` first.',
    );
  }

  const present = (await tableNames(client)).filter((table) => table !== '_prisma_migrations');
  const occupied: string[] = [];
  for (const table of present) {
    const { rowCount: rows } = await client.query(`SELECT 1 FROM ${quote(table)} LIMIT 1`);
    if (rows) occupied.push(table);
  }
  if (occupied.length > 0 && !force) {
    throw new Error(
      `This database already has data (${occupied.join(', ')}).\n` +
        'A snapshot restores into an empty database only. `pnpm db:restore --force` empties it first — ' +
        'every row in it, sessions included.',
    );
  }

  const tables = Object.keys(snapshot.tables).filter((table) => {
    if (present.includes(table)) return true;
    console.warn(`  ! ${table} is in the snapshot but not in this database — skipped`);
    return false;
  });

  await client.query('BEGIN');
  try {
    if (occupied.length > 0) {
      await client.query(`TRUNCATE ${present.map(quote).join(', ')} CASCADE`);
      console.log(`  emptied ${present.length} table(s)`);
    }

    let total = 0;
    for (const table of await insertionOrder(client, tables)) {
      const rows = snapshot.tables[table] ?? [];
      if (rows.length === 0) continue;

      const current = new Set(await columnNames(client, table));
      const shared = Object.keys(rows[0] ?? {}).filter((column) => current.has(column));
      const columns = shared.map(quote).join(', ');
      await client.query(
        `INSERT INTO ${quote(table)} (${columns})
         SELECT ${columns} FROM json_populate_recordset(NULL::${quote(table)}, $1::json)`,
        [JSON.stringify(rows)],
      );
      total += rows.length;
      console.log(`  ${table.padEnd(28)} ${rows.length}`);
    }
    for (const replay of await replayableMigrationsAfter(client, snapshot.migration)) {
      await client.query(replay.sql);
      console.log(`  replayed the data steps of ${replay.name}`);
    }
    await client.query('COMMIT');
    console.log(`\n${total} row(s) restored from ${snapshot.migration}.`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}

async function main() {
  const argv = process.argv.slice(2);
  const mode = argv.includes('--export') ? 'export' : argv.includes('--restore') ? 'restore' : null;
  if (!mode) throw new Error('Pass --export or --restore.');

  /*
   * ⚠ Guarded by environment, before a connection is opened.
   *
   * Export writes a file meant to be handed around (it is gitignored, but it
   * is still a copy of the rows), so it reads only a local database: staging
   * and production hold real people's data.
   * Restore replaces data wholesale, so it never touches production. Both read
   * APP_ENV, which the active profile sets (scripts/env.mjs).
   */
  if (mode === 'export' && env.APP_ENV !== 'local') {
    throw new Error(`db:snapshot reads only a local database; the active environment is ${env.APP_ENV}.`);
  }
  if (mode === 'restore' && env.APP_ENV === 'production') {
    throw new Error('db:restore never runs against production.');
  }

  const client = new pg.Client({ connectionString: env.DATABASE_URL });
  await client.connect();
  try {
    if (mode === 'export') await exportSnapshot(client);
    else await restoreSnapshot(client, argv.includes('--force'));
  } finally {
    await client.end();
  }

  // After the connection closes, and only once the export has succeeded: a
  // throw above skips this, so a failed snapshot never opens a stale file.
  if (mode === 'export') revealSnapshot();

  if (mode === 'restore') {
    /*
     * Then the seeders, in their own process exactly as `pnpm db:seed` runs
     * them: sync brings the reference data up to what THIS checkout's code
     * declares, and the seed phase gives the SEED_USER_* accounts back the
     * passwords the snapshot deliberately does not carry.
     */
    console.log('\n▸ seeders');
    const run = fileURLToPath(new URL('./run.js', import.meta.url));
    const result = spawnSync(process.execPath, [run, '--phase=seed'], { stdio: 'inherit' });
    if (result.status !== 0) process.exit(result.status ?? 1);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
