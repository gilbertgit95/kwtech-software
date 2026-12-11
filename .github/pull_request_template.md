<!--
Title: `type(scope): what it does (#NN)`, 80 characters at most (CLAUDE.md).
-->

## What

Closes #

## Checklist

- [ ] **Changeset**: `pnpm changeset` (one plain sentence for the people using the app), or `pnpm changeset --empty`.
- [ ] **User manual**: a changed screen's steps and labels updated in its module's `src/manual/`; a new or removed feature added to or taken out of its tutorial (`next build` fails otherwise).
- [ ] **Manual pictures** refreshed for what changed: `pnpm manual:screenshots <chapter>/<section>` (apps/web-app/e2e/README.md).
- [ ] `pnpm typecheck`, `pnpm test`, `pnpm lint`, one at a time; the app run when the change can be seen.

<!--
If no screen a person reads or sees changed, say so on a line of its own, or
the "User manual" check fails:

Manual: none — <why, for example "styling only">
-->
