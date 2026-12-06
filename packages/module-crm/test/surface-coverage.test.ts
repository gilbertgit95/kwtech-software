import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CREDENTIAL_SURFACE_METADATA, PUBLIC_SURFACE_METADATA, REQUIRED_SCOPE_METADATA } from '@kwtech/module-kit';
import { CRM_FEATURE, CRM_FEATURE_REGISTRY } from '../src/feature-keys.js';
import { CRM_OPERATIONS } from '../src/operations.js';
import { CrmResolver } from '../src/server/graphql/crm.resolver.js';

/**
 * ⚠ THE §12.13 TRAP, TURNED INTO A RED BUILD: workspace scope declared, every
 * operation bound, nothing public — the public booking page must never reach
 * the CRM (#250).
 */
function publishedOperations(): string[] {
  const source = readFileSync(join(__dirname, '..', 'src', 'server', 'graphql', 'crm.resolver.ts'), 'utf8');
  return [...source.matchAll(/@(Query|Mutation|Subscription)\([\s\S]*?name:\s*'([^']+)'/g)].map(
    (match) => `${match[1]}.${match[2]}`,
  );
}

const OPERATIONS = publishedOperations();
const BOUND = new Map<string, string>();
for (const spec of CRM_FEATURE_REGISTRY) {
  for (const binding of spec.bindings ?? []) BOUND.set(binding.identifier, spec.key);
}

function handlers(): Array<[string, object]> {
  const prototype = CrmResolver.prototype as unknown as Record<string, unknown>;
  return Object.getOwnPropertyNames(prototype)
    .filter((name) => name !== 'constructor' && typeof prototype[name] === 'function')
    .map((name) => [name, prototype[name] as object]);
}

describe('the CRM resolver', () => {
  it('publishes operations — the reflection has to work for this suite to mean anything', () => {
    expect(OPERATIONS.length).toBe(25);
  });

  it('⚠ declares WORKSPACE scope on the class', () => {
    expect(Reflect.getMetadata(REQUIRED_SCOPE_METADATA, CrmResolver)).toEqual({ level: 'workspace' });
  });

  it('⚠ marks nothing public, and nothing a credential surface', () => {
    for (const [name, handler] of handlers()) {
      expect([name, Reflect.getMetadata(PUBLIC_SURFACE_METADATA, handler)]).toEqual([name, undefined]);
      expect([name, Reflect.getMetadata(CREDENTIAL_SURFACE_METADATA, handler)]).toEqual([name, undefined]);
    }
  });

  it.each(OPERATIONS)('⚠ %s is bound to a key', (identifier) => {
    expect(BOUND.get(identifier)).toBeDefined();
  });

  it('binds reading and adding to crm:use, changing — the log and merges too — to crm:manage, and the account link to crm:link_members', () => {
    const adding = ['createCrmContact', 'createCrmCompany', 'linkCrmCompanyContact', 'addCrmDetail'];
    // #284: the members list and linking are the ORGANIZATION key's alone, never crm:use or crm:manage.
    const linking = ['crmLinkableMembers', 'linkCrmContactMember', 'unlinkCrmContactMember'];
    for (const [identifier, key] of BOUND) {
      const name = identifier.split('.')[1] ?? '';
      if (linking.includes(name)) {
        expect([identifier, key]).toEqual([identifier, CRM_FEATURE.linkMembers]);
        continue;
      }
      const isUse =
        // The change log and the unfinished merges are for those who manage the records (#256).
        (identifier.startsWith('Query.') && name !== 'crmChanges' && name !== 'crmUnfinishedMerges') ||
        identifier.startsWith('Subscription.') ||
        adding.includes(name);
      expect([identifier, key]).toEqual([identifier, isUse ? CRM_FEATURE.use : CRM_FEATURE.manage]);
    }
  });

  it('⚠ binds no operation that is not published', () => {
    expect([...BOUND.keys()].filter((identifier) => !OPERATIONS.includes(identifier))).toEqual([]);
  });
});

describe('the documents the client sends', () => {
  it('cover exactly the published operations', () => {
    const fields = Object.values(CRM_OPERATIONS).map((document) => {
      const match = /^\s*(query|mutation|subscription)\s+\w+[^{]*\{\s*(\w+)/.exec(document);
      const kind = { query: 'Query', mutation: 'Mutation', subscription: 'Subscription' }[match?.[1] ?? 'query'];
      return `${kind}.${match?.[2]}`;
    });
    expect(fields.sort()).toEqual([...OPERATIONS].sort());
  });
});
