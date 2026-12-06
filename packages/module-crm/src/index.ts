/**
 * `@kwtech/module-crm` — the organization's contacts and companies (#250).
 *
 * THIS ENTRY POINT IS PURE DOMAIN. No Prisma, no Nest, no React: every
 * function here is a decision, testable with a literal. The server and web
 * halves import these rather than restating them.
 */

export * from './domain/countries.js';
export * from './domain/details.js';
export * from './domain/directory.js';
export * from './domain/duplicates.js';
export * from './domain/entries.js';
export * from './domain/events.js';
export * from './domain/history.js';
export * from './domain/members.js';
export * from './domain/names.js';
export * from './domain/profile.js';
export * from './domain/refusals.js';
export * from './domain/search.js';
export * from './feature-keys.js';
export * from './operations.js';
export * from './types.js';
