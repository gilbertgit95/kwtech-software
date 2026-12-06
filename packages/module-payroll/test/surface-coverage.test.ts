import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CREDENTIAL_SURFACE_METADATA, PUBLIC_SURFACE_METADATA, REQUIRED_SCOPE_METADATA } from '@kwtech/module-kit';
import { PAYROLL_FEATURE, PAYROLL_FEATURE_REGISTRY } from '../src/feature-keys.js';
import { PAYROLL_OPERATIONS } from '../src/operations.js';
import { PayrollResolver } from '../src/server/graphql/payroll.resolver.js';
import { PayrollMineResolver } from '../src/server/graphql/payroll-mine.resolver.js';

/**
 * ⚠ THE §12.13 TRAP, TURNED INTO A RED BUILD — the books' suite, for payroll.
 *
 * Every `payroll:*` key but `payroll:view_own` (#289) is workspace level. A resolver with no declared scope
 * resolves at app level, where no workspace key participates, and every key
 * grants nothing — with no error. And there is no `@RequireFeature` here, so a
 * missing BINDING is an unguarded operation: everybody's pay, readable by
 * anybody signed in.
 */

const GRAPHQL_DIR = join(__dirname, '..', 'src', 'server', 'graphql');
const RESOLVERS = [PayrollResolver, PayrollMineResolver];
/** The workspace-level resolvers; `PayrollMineResolver` is the one organization-level class. */
const WORKSPACE_RESOLVERS = [PayrollResolver];

/** Every operation any resolver file publishes, read from the source. */
function publishedOperations(): string[] {
  const files = readdirSync(GRAPHQL_DIR).filter((file) => file.endsWith('.resolver.ts'));
  return files.flatMap((file) => {
    const source = readFileSync(join(GRAPHQL_DIR, file), 'utf8');
    return [...source.matchAll(/@(Query|Mutation|Subscription)\([\s\S]*?name:\s*'([^']+)'/g)].map(
      (match) => `${match[1]}.${match[2]}`,
    );
  });
}

const OPERATIONS = publishedOperations();

const BOUND = new Map<string, string>();
for (const spec of PAYROLL_FEATURE_REGISTRY) {
  for (const binding of spec.bindings ?? []) BOUND.set(binding.identifier, spec.key);
}

function handlers(resolver: { prototype: object }): Array<[string, object]> {
  const prototype = resolver.prototype as Record<string, unknown>;
  return Object.getOwnPropertyNames(prototype)
    .filter((name) => name !== 'constructor' && typeof prototype[name] === 'function')
    .map((name) => [name, prototype[name] as object]);
}

describe('the payroll resolver', () => {
  it('publish operations — the reflection has to work for this suite to mean anything', () => {
    expect(OPERATIONS.length).toBeGreaterThanOrEqual(23);
  });

  it('⚠ are every resolver class in the folder, so a new one cannot skip these checks', () => {
    const files = readdirSync(GRAPHQL_DIR).filter((file) => file.endsWith('.resolver.ts'));
    expect(files.length).toBe(RESOLVERS.length);
  });

  it.each(WORKSPACE_RESOLVERS.map((resolver) => [resolver.name, resolver] as const))(
    '⚠ %s declares WORKSPACE scope on the class, so no operation can forget it',
    (_name, resolver) => {
      expect(Reflect.getMetadata(REQUIRED_SCOPE_METADATA, resolver)).toEqual({ level: 'workspace' });
    },
  );

  it('⚠ "My payslips" declares ORGANIZATION scope, and is bound to view_own alone', () => {
    expect(Reflect.getMetadata(REQUIRED_SCOPE_METADATA, PayrollMineResolver)).toEqual({ level: 'organization' });
    expect(BOUND.get('Query.myPayrollPayslips')).toBe(PAYROLL_FEATURE.viewOwn);
    const ownKeyOps = [...BOUND].filter(([, key]) => key === PAYROLL_FEATURE.viewOwn).map(([op]) => op);
    expect(ownKeyOps).toEqual(['Query.myPayrollPayslips']);
  });

  it('mark nothing public, and nothing a credential surface', () => {
    for (const resolver of RESOLVERS) {
      for (const [name, handler] of handlers(resolver)) {
        expect([name, Reflect.getMetadata(PUBLIC_SURFACE_METADATA, handler)]).toEqual([name, undefined]);
        expect([name, Reflect.getMetadata(CREDENTIAL_SURFACE_METADATA, handler)]).toEqual([name, undefined]);
      }
    }
  });

  it.each(OPERATIONS)('⚠ %s is bound to a key', (identifier) => {
    expect(BOUND.get(identifier)).toBeDefined();
  });

  it('⚠ keep freezing off the preparer’s key, and reading on payroll:view', () => {
    expect(BOUND.get('Mutation.finalizePayrollRun')).toBe(PAYROLL_FEATURE.finalize);
    expect(BOUND.get('Mutation.voidPayrollRun')).toBe(PAYROLL_FEATURE.finalize);
    expect(BOUND.get('Mutation.correctPayrollRun')).toBe(PAYROLL_FEATURE.finalize);
    expect(BOUND.get('Mutation.updatePayrollPayslip')).toBe(PAYROLL_FEATURE.prepare);
    expect(BOUND.get('Query.payrollOverview')).toBe(PAYROLL_FEATURE.view);
    expect(BOUND.get('Mutation.payPayrollRun')).toBe(PAYROLL_FEATURE.pay);
    expect(BOUND.get('Mutation.postPayrollRunToBooks')).toBe(PAYROLL_FEATURE.pay);
  });
});

describe('the bindings', () => {
  it('⚠ name no operation that is not published', () => {
    expect([...BOUND.keys()].filter((identifier) => !OPERATIONS.includes(identifier))).toEqual([]);
  });

  it('bind each operation exactly once', () => {
    const identifiers = PAYROLL_FEATURE_REGISTRY.flatMap((spec) => (spec.bindings ?? []).map((b) => b.identifier));
    expect(new Set(identifiers).size).toBe(identifiers.length);
  });

  it('bind the subscription as a subscription surface', () => {
    const surfaces = PAYROLL_FEATURE_REGISTRY.flatMap((spec) => spec.bindings ?? []).filter((binding) =>
      binding.identifier.startsWith('Subscription.'),
    );
    expect(surfaces).toEqual([{ surface: 'graphql_subscription', identifier: 'Subscription.payrollEvents' }]);
  });
});

describe('the documents the client sends', () => {
  it('cover exactly the published operations', () => {
    const fields = Object.values(PAYROLL_OPERATIONS).map((document) => {
      const match = /^\s*(query|mutation|subscription)\s+\w+[^{]*\{\s*(\w+)/.exec(document);
      const kind = { query: 'Query', mutation: 'Mutation', subscription: 'Subscription' }[match?.[1] ?? 'query'];
      return `${kind}.${match?.[2]}`;
    });
    expect(fields.sort()).toEqual([...OPERATIONS].sort());
  });
});
