/**
 * `@kwtech/module-crm/server` — everything a NestJS app needs.
 *
 * `@nestjs/common` and `@nestjs/graphql` are OPTIONAL peers: importing the
 * package root resolves nothing from here.
 */

export * from './crm.errors.js';
export * from './crm.events.js';
export * from './crm.module.js';
export * from './crm.options.js';
export * from './crm.pubsub.js';
export * from './crm.repository.js';
export * from './crm.service.js';
export * from './crm.tokens.js';
export * from './crm-directory.service.js';
export * from './crm-merge.service.js';
export * from './crm-write.service.js';
export * from './graphql/crm.resolver.js';
export * from './graphql/crm.types.js';
export * from './ports.js';
export * from './server-module.js';
