# kwtech-software — working guide

This file is for developers and for Claude Code alike. Claude Code loads it
automatically at the start of every session, so everything here is context it
already has when you ask it to build something. Keep it short, keep it true, and
link to the longer documents rather than copying them.

| Read | For |
|---|---|
| [README.md](README.md) | overview, commands, the dev database |
| [docs/SETUP.md](docs/SETUP.md) | a new computer, from `git clone` to signed in; database tasks; troubleshooting; §11 the memory limits and why |
| [docs/PLAN.md](docs/PLAN.md) | the plan. §9 module rules, §10 layout, §12 open decisions, §13 dated decision log |
| [docs/DESIGN-NOTES.md](docs/DESIGN-NOTES.md) | why it is built this way. Part 7 is the principles that recur |
| [packages/module-kit/README.md](packages/module-kit/README.md) | the module contract: descriptors, routes, nav, features, limits, defaults, scope |
| `packages/module-*/README.md` | each feature module's own contract and options |
| [packages/web-ui/README.md](packages/web-ui/README.md) | themes, tokens, layout components |
| [apps/web-server/src/seed/README.md](apps/web-server/src/seed/README.md) | seeders, sync versus seed, the snapshot |
| [docs/STANDARDS.md](docs/STANDARDS.md) | the coding standards: what is in `.claude/rules/`, and the known inconsistencies |
| [docs/HTTPS.md](docs/HTTPS.md) | other devices reaching the app: the shop's network (Caddy, registering phones), a remote server (no Caddy), moving to another computer |
| [docs/DEPENDENCIES.md](docs/DEPENDENCIES.md) | what may import what, and the ports modules use instead. Enforced by `pnpm check:boundaries` |
| [docs/RELEASING.md](docs/RELEASING.md) | versions and releases: a changeset in every PR, the version PR, tags and release notes (#204) |
| [docs/PLATFORM-BILLING-PLAN.md](docs/PLATFORM-BILLING-PLAN.md) | platform billing (#88): requests we approve, prorated plan changes, grace and expiry, bills and receipts; its decisions and phases |

`docs/PLAN.md` is over 9,000 lines. Search it (`grep -n "§12.40" docs/PLAN.md`)
rather than reading it whole.

## What this is

A Turborepo + pnpm monorepo. Node >= 22, pnpm >= 11.

```
apps/web-server/            NestJS API: GraphQL (code-first) + WebSocket + some REST   :8080
apps/web-app/               Next.js (app router) frontend                              :8081
apps/print-agent/           Node CLI on a shop's computer: pairs with a workspace, reports its printers (no port; it connects out)
packages/module-kit/        the contract every module implements, and its composition
packages/module-auth/       sign-in, sessions, MFA, password reset
packages/module-permissions/ organizations, workspaces, roles, features, plans, limits
packages/module-chat/       conversations and messages
packages/module-queuing-window/ walk-in queue: windows, lines, a live TV board
packages/module-notification/ system notifications: bell, toasts, a paginated inbox
packages/module-jobs/       the background runner (core): queues and runs the processes modules declare; its admin page
packages/module-app-hub/    a workspace's Apps page: sub-apps in tabs or a resizable grid
packages/module-note/       notes sub-app: private or shared Markdown notes, live, themed looks
packages/module-crm/        CRM sub-app: the organization's contacts and companies, who works where, their phones, e-mails and addresses; shared by every workspace (#250)
packages/module-task/       tasks sub-app: owner-configured boards, private or shared, assignees, live
packages/module-basic-pos/  basic point-of-sale sub-app: items, orders, recorded payment (placeholder)
packages/module-basic-bookkeeping/ books sub-app: cash on hand, investors, profit shares, payouts, loans, POS sales
packages/module-basic-inventory/ stock sub-app: goods and materials, what each POS product uses up, deliveries, waste, stock takes
packages/module-booking/    booking sub-app: services, resources and their hours, the day's bookings, no double booking
packages/module-print-studio/ print studio sub-app: layouts of cells on paper, photos placed at exact sizes, PDFs as whole pages; files stay in the browser
packages/module-print/      printing side: paired computers (print agents), the printers they report, and a job's PDF relayed to one, never saved
packages/module-backup/     database backups: a super admin's Backups page, a daily 9 PM backup, the command line; files in a folder, nothing in the database
packages/module-local-network/ a super admin's page for connecting devices on the shop's network: the local certificate and the address (only where `pnpm https:setup` turned it on, #66)
packages/module-platform-billing/ billing for the whole app: requests we approve, prorated plan changes, grace and expiry; requests, payments and approvals so far, no pages yet (#88)
packages/module-file-manager/ files sub-app: upload, share (private, the workspace, chosen people), download; temporary, deleted by the nightly 10 PM clean-up (#138)
packages/web-ui/            React + Tailwind 4 components and themes
```

Postgres via Prisma 7. The schema is owned by `apps/web-server`, and the modules
each ship a fragment of it.

## Commands

```bash
pnpm dev                 # dev database + every package watcher + both apps (never apps/print-agent)
pnpm dev:api | dev:web   # one side only
pnpm dev:focus <package>…   # both apps, watching only the named packages (less memory)
pnpm dev:print-agent | start:print-agent   # the print agent alone: rebuilt and restarted on edit | built, then run
pnpm typecheck
pnpm test                # jest in packages and web-server
pnpm lint                # biome, then the package boundary check; pnpm check:fix writes the fixes
pnpm changeset           # in every PR that changes a package: what changed, for the release notes (--empty: nothing to tell)
pnpm --filter @kwtech/web-app test:e2e     # playwright, see apps/web-app/e2e/README.md
pnpm manual:screenshots [chapter/section]   # the user manual's pictures, in a demo shop (apps/web-app/e2e/README.md)

pnpm --filter @kwtech/web-server db:migrate    # compose module fragments + prisma migrate dev
pnpm --filter @kwtech/web-server db:generate   # compose + generate the client
pnpm --filter @kwtech/web-server db:sync       # reference data (features, roles, defaults)
pnpm --filter @kwtech/web-server db:seed       # sync + first user, plans, demo user
pnpm --filter @kwtech/web-server first-setup   # a NEW install: organization, workspace, super admin, a person per role (asks; #206)
pnpm db:restore [--force]                      # load seed-data/snapshot.json (local, gitignored)
pnpm db:backup [--no-open]                     # full pg_dump to backups/ (gitignored), then shown in Explorer
pnpm env:show | env:use <name> | env:new <name> | env:check   # env profiles in envs/ (local by default)
pnpm db:up | db:down                           # the kwtech-postgres Docker container
pnpm https:setup [--off] | https               # HTTPS on the shop's network (Caddy, optional): set up | run beside pnpm dev; docs/HTTPS.md
```

**Running the app while developing: `pnpm dev:focus <the package being worked
on>`, not `pnpm dev`.** This applies to Claude Code every time, and to anybody
on a machine with 8 GB for WSL. `pnpm dev` starts one `tsc --watch` per package
and each holds about 300 MB for as long as it runs, with the `GOGC=50` the
dev scripts set (450 MB without it; measured 2026-10-07, when 16 of them took
7.3 GB of a 7.6 GB WSL VM, the kernel started killing processes and WSL went
down, three times that day). Name only the packages the task
edits: `pnpm dev:focus print` for `module-print`, `pnpm dev:focus print
print-studio` for both, with `--api` or `--web` when one side is enough. For
the print agent, add `pnpm dev:print-agent` in a second terminal. Run plain
`pnpm dev` only when asked to. Stop what you started when the check is done
(`pnpm dev:stop`): a watcher left running is memory the next task does not
have.

**`pnpm typecheck`, `pnpm test` and `pnpm lint` one at a time, never two at
once and never beside another heavy command.** Each runs a task per package,
and a package's jest run alone starts a worker per CPU core. `turbo.json` holds
them to 4 packages at a time and each package's `jest.config` holds jest to 2
workers, which is what keeps the whole suite at 1.4 GB; do not pass a higher
`--concurrency` or `--maxWorkers`. While working in one package, check that
package (`pnpm turbo run typecheck test --filter=@kwtech/module-print`) and
run the whole repository once, at the end. Unbounded, `pnpm test` asked for
about 17 GB and took WSL down twice on 2026-10-07 with no dev server running.

Before calling work done, run `pnpm typecheck`, `pnpm test` and `pnpm lint`.
When the change can be seen, run the app too: several bugs in this repo
(duplicate Nest instances, GraphQL schema errors at boot) passed `tsc` and only
failed at runtime.

## Coding standards

The coding standards are in `.claude/rules/`. `00-principles.md` loads in every
session, and each topic file (TypeScript, modules, backend, database, frontend,
testing) loads when you touch files its `paths:` match. Follow them without
being asked. Where the code does something two ways, the newest module wins
(`module-queuing-window`, then `module-chat`). Don't copy anything marked
**Legacy**. See [docs/STANDARDS.md](docs/STANDARDS.md).

## The one architectural idea: a feature is a `module-*` package

A module is a **whole feature, vertically**: Prisma models, domain logic, GraphQL
resolvers, the Nest module and the React pages. The apps only compose modules and
supply what a module cannot know. The rules (PLAN §9):

1. **Layout, by subpath export.**
   - `src/index.ts` → `@kwtech/module-x`: the pure core. Types, feature keys,
     domain decisions and GraphQL operation strings. **It imports no framework.**
   - `src/domain/`: pure logic, and where most unit tests go.
   - `src/server/` → `/server`: the Nest module, services, repository, resolvers,
     and DI tokens and ports.
   - `src/react/` → `/react`: pages, components, hooks, and the `WebModuleDescriptor`.
   - `prisma/<name>.prisma` → `/prisma`: the schema fragment.
2. **`/react` never imports `/server`**, so server code stays out of the browser
   bundle. Framework packages are optional `peerDependencies`.
3. **Prefix everything the module owns.** For example `Queue*` models and
   `queue_*` tables, and `queue:*` feature keys.
4. **A module never opens a database connection.** It declares a structural
   client interface and a DI token (`QUEUE_PRISMA`), and the app provides it in
   `apps/web-server/src/prisma/module-clients.ts`.
   `apps/web-server/src/prisma/satisfies-modules.ts` checks that it fits at
   compile time.
5. **A module does not own identity and does not import other modules.** From
   `@kwtech/*` it imports only `@kwtech/module-kit` and, for its React layer,
   `@kwtech/web-ui`. Anything it needs from auth or permissions (who is the actor, is
   this person staff) arrives as a port the app implements. See `src/queue/*` and
   `src/chat/*` in web-server.
6. **Apps configure and modules publish a contract.** Options go through
   `xServerModule({...})` / `xWebModule({...})`. A module may read a documented
   env var, but it never defaults a secret.
7. **Fail closed.** Missing context denies, and an empty gate renders its
   fallback. Whenever access is denied, say why.
8. **Import public entrypoints only.** Never deep-import another package's `src/`.
   Apps depend on packages, never the reverse.

`module-queuing-window` is the most recent and most complete example. Copy its
shape.

## Adding or extending a feature — the checklist

Put it in an existing module if it belongs to that feature. Create a new module
only when it is a feature of its own (PLAN §9 rule 8).

**In the module**
- [ ] Domain logic in `src/domain/`, pure, with jest tests in `test/`. Test
      services against a fake client (`test/fake-client.ts`), not a database.
- [ ] Feature keys and their registry in `src/feature-keys.ts`, exported from
      the root. Each entry has `key`, `module`, `level`
      (`app` | `organization` | `workspace`), `label`, `description`, and
      `bindings` for every GraphQL operation it guards.
- [ ] Limits (how many), if any, in the same file (`*_LIMIT_REGISTRY`).
- [ ] Models in `prisma/<name>.prisma`, prefixed.
- [ ] Resolvers: **every** resolver below app level declares its scope with
      `SetMetadata(REQUIRED_SCOPE_METADATA, declareScope('workspace'))`. Without
      it the guard resolves at app level and the module's keys grant nothing,
      with no error. Public surfaces use `PUBLIC_SURFACE_METADATA` with a
      non-empty reason. Surfaces where someone guesses a secret also carry
      `CREDENTIAL_SURFACE_METADATA`. All three come from `@kwtech/module-kit`.
- [ ] GraphQL documents the client sends go in `src/operations.ts` (the root,
      not `/react`). `apps/web-server/test/module-operations.test.ts` validates
      them against the served schema.
- [ ] UI: pages in `src/react/pages/`, and routes and nav entries declared in
      the `WebModuleDescriptor` (`src/react/module.tsx`), each with its required
      `feature`. **A sub-app** (the queue, and every app after it) always lives
      under a workspace: its routes under
      `/organizations/:organizationId/workspaces/:workspaceId/…`, its rows keyed
      by `workspaceId`, and its keys workspace level. It has **no drawer
      entry**: declare it in `apps` on the descriptor (see
      `packages/module-kit/README.md`, "Sub-apps") and it appears on the
      workspace's Apps page (`module-app-hub`), laid out with container queries
      and never navigating away, as `module-queuing-window`'s `QueueApp`. Hide
      controls inside a page with `useHoldsFeature` from
      `@kwtech/module-kit/react`. That only hides them: the API authorises again.
- [ ] A **tool** people use from anywhere (like chat) goes in the app header,
      not the drawer: declare `headerTools` on the descriptor (see
      `packages/module-kit/README.md`, "Header tools"). One way in, not both.
- [ ] **Telling a person something happened** (a job finished, a session
      stopped, something needs attention)? Don't build a banner, badge or
      toast of your own: declare a port in the module (`X_NOTIFIER`), call it
      after the commit, and have the app bind it to `module-notification`'s
      `NotificationSender` (`sendSafely`), declaring the source in
      `apps/web-server/src/notifications/sources.ts`. Recipe:
      `packages/module-notification/README.md`, "Notifying people from another
      module". Person-to-person messages are chat, not notifications.
- [ ] **Something that must happen on a schedule** (a reminder on the due day,
      a stale request lapsing)? Never a timer: declare a process in
      `src/processes.ts`, with every limit, and let `module-jobs` run it. The
      rules are in `.claude/rules/modules.md`, "Background processes".
- [ ] Use `@kwtech/web-ui` components and theme tokens rather than raw colours.
- [ ] **Anything about days or times** (today, overdue, per-day reports, a
      printed time) follows the **workspace's time zone**, not the server's
      or the browser's: `useWorkspaceTimeZone()` in React, a zone port on the
      server, and the `zoned*` helpers from `@kwtech/module-kit`. The rules are in
      `.claude/rules/typescript.md`, "Days, times and time zones".

**In the apps (only for a new module, or a new port or option)**
- [ ] Add the dependency to `apps/web-server/package.json` and
      `apps/web-app/package.json`. The schema compose script and
      `next.config.ts` read those lists, so there is nothing else to register.
- [ ] `apps/web-server/src/app.module.ts`: add the descriptor to
      `DECLARING_MODULES` (every module but the runner, which is built from
      them) with its providers (prisma clients, ports, pubsub).
- [ ] `apps/web-server/src/prisma/module-clients.ts` and `satisfies-modules.ts`:
      bind and check the client.
- [ ] `apps/web-server/src/seed/registry.ts`: add to `MODULE_DECLARATIONS`.
      This is how the features reach `perm_feature`. For modules that cannot
      use `@RequireFeature`, the bindings **are** the guard. A module's
      background processes go on the same line (`processes:`), or they are
      never synced and never run.
- [ ] `apps/web-server/src/seed/app-roles.ts` (and `plans.ts` for organization
      keys): grant the new keys to the roles and plans that should hold them.
      Read the module's presets (for example `QUEUE_ROLE_PRESETS`) rather than
      restating them. A member holds ONE workspace role, so a person working
      in two sub-apps needs a combined role built from both presets. See
      `.claude/rules/database.md`, "Combined workspace roles".
- [ ] `apps/web-app/src/modules.ts`: add to `WEB_MODULES`. Pages render through
      the catch-all `app/(modules)/[...slug]/page.tsx`, so you don't add a
      page file.

**Then**
- [ ] **A changeset** (`pnpm changeset`): one plain-English sentence for the
      people who use the app, patch / minor / major. `pnpm changeset --empty`
      when there is nothing for them to know. CI refuses a PR that changes a
      package without one. See [docs/RELEASING.md](docs/RELEASING.md).
- [ ] `pnpm --filter @kwtech/web-server db:migrate` for schema changes, and commit
      the migration.
- [ ] `pnpm --filter @kwtech/web-server db:sync` so new feature keys exist
      before anything grants them.
- [ ] **The user manual** (#302): a screen you changed gets its steps and
      labels updated in the module's `src/manual/`, and its pictures
      refreshed (`pnpm manual:screenshots <chapter>/<section>`). A new feature
      key is named by a tutorial, or `next build` fails. The "User manual"
      check refuses a PR that changes `src/react/` without `src/manual/`;
      `Manual: none — <reason>` in the PR description when nothing a person
      sees changed. How a chapter is written: `packages/module-kit/README.md`,
      "The user manual".
- [ ] Update that module's README. For a real decision, add a dated entry to
      PLAN §13 (the decision log): what was decided, why, and what was not done.

Composition throws on duplicate route paths or duplicate feature keys. That is
deliberate.

## Permissions, briefly

Access = **grants** (roles a user holds at app, organization or workspace level)
**filtered by entitlements** (the organization's plan and subscription). Grants
add up. There is no deny rule and no precedence. App-level roles
(`super-admin`) bypass the plan filter. Scope comes from the URL:
`/organizations/:organizationId/workspaces/:workspaceId/...`. For GraphQL,
which has no path, it comes from the resolver's declared scope and its
`organizationId`/`workspaceId` arguments. Features answer *may I*, and limits
answer *how many*. The details are in DESIGN-NOTES Part 4 and
`packages/module-permissions/README.md`.

## Conventions

- **Biome only**: no ESLint or Prettier. The pre-commit hook formats staged files.
- **Conventional commits**, checked by commitlint:
  `feat(module-queuing-window): …`, `fix(web-server): …`,
  `test(web-app): …`. The scope is the package directory name.
- **A commit header and a PR title are 80 characters or less**, counting the
  `type(scope): ` prefix and the issue number (`echo ${#title}` before
  committing). commitlint refuses a header over 100, and a squash merge adds
  ` (#NN)` to the PR title, so a title near 100 passes when the PR is opened
  and goes over when it is merged. The detail goes in the body.
- **One product version, by changesets** (#204): every `@kwtech/*` package moves
  together, and release notes are one `CHANGELOG.md` at the root. Never edit a
  package's `version` by hand; the version PR does it ([docs/RELEASING.md](docs/RELEASING.md)).
- ESM throughout. Relative imports in packages end in `.js`.
- Shared dependency versions go in the pnpm `catalog:` in `pnpm-workspace.yaml`.
  Nest, `@nestjs/graphql` and `graphql` **must** come from the catalog: a
  second copy breaks `instanceof` checks and the GraphQL metadata registry at
  runtime.
- Comments explain **why** and name the failure they prevent. The existing code
  comments heavily and precisely, so match that. `turbo.json` and `biome.jsonc`
  are JSONC, so comment them too.
- Never edit generated files: `apps/web-server/src/generated/`,
  `apps/web-server/prisma/_modules/`, `apps/web-app/next-env.d.ts`.
- Seeders are idempotent (upsert, never create blindly) and never delete
  reference rows; they deprecate them instead.
- No database data is committed: `apps/web-server/seed-data/` (the
  `db:snapshot` export), `backups/` and `*.dump` are gitignored. Never put
  real customer data or credentials in the dev database all the same.
- Secrets live in env profiles, `envs/<name>/*.env` (gitignored), which
  `pnpm env:use` links to `.env.local` in each app (`apps/web-server/.env.local`,
  `apps/web-app/.env.local`).
  Document a new variable in the matching `.env.example` with an EMPTY value if
  it is secret (a pre-commit check enforces it), and validate it in that app's
  `src/config/env.ts`. Never read or print a profile's secrets unless asked.
