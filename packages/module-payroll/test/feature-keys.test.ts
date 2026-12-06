import { composeApps, composeFeatures, composeNav, composeRoutes } from '@kwtech/module-kit';
import {
  PAYROLL_FEATURE,
  PAYROLL_FEATURE_REGISTRY,
  PAYROLL_LIMIT,
  PAYROLL_LIMIT_REGISTRY,
  PAYROLL_ROLE_PRESETS,
} from '../src/feature-keys.js';
import { payrollWebModule } from '../src/react/module.js';
import { PayrollApp } from '../src/react/payroll-app.js';

/** The registry and the web descriptor are CONTRACTS with the host: every mistake here is silent. */
describe('PAYROLL_FEATURE_REGISTRY', () => {
  it('declares the keys in PAYROLL_FEATURE, and no others', () => {
    expect(PAYROLL_FEATURE_REGISTRY.map((spec) => spec.key).sort()).toEqual(Object.values(PAYROLL_FEATURE).sort());
  });

  it('⚠ is WORKSPACE LEVEL — a sub-app lives under a workspace — but for my own payslips (#289)', () => {
    const levels = Object.fromEntries(PAYROLL_FEATURE_REGISTRY.map((spec) => [spec.key, spec.level]));
    expect(levels[PAYROLL_FEATURE.viewOwn]).toBe('organization');
    expect(
      PAYROLL_FEATURE_REGISTRY.filter((spec) => spec.key !== PAYROLL_FEATURE.viewOwn).every(
        (spec) => spec.level === 'workspace',
      ),
    ).toBe(true);
  });

  it('attributes every key to this module, prefixed with it', () => {
    expect(PAYROLL_FEATURE_REGISTRY.every((spec) => spec.module === 'payroll' && spec.key.startsWith('payroll:'))).toBe(
      true,
    );
  });

  it('flags finalizing (the numbers become official) and paying (money moves) as privileged', () => {
    expect(PAYROLL_FEATURE_REGISTRY.filter((spec) => spec.isPrivileged).map((spec) => spec.key)).toEqual([
      PAYROLL_FEATURE.finalize,
      PAYROLL_FEATURE.pay,
    ]);
  });

  it('⚠ binds every key', () => {
    for (const spec of PAYROLL_FEATURE_REGISTRY)
      expect([spec.key, (spec.bindings ?? []).length > 0]).toEqual([spec.key, true]);
  });

  it('composes with another module without collision', () => {
    const composed = composeFeatures([
      { key: 'payroll', features: PAYROLL_FEATURE_REGISTRY },
      { key: 'other', features: [{ key: 'other:thing', module: 'other', label: 'x', description: 'x' }] },
    ]);
    expect(composed).toHaveLength(PAYROLL_FEATURE_REGISTRY.length + 1);
  });
});

describe('PAYROLL_LIMIT_REGISTRY', () => {
  it('⚠ caps employees per workspace from the plan, with a floor rather than unlimited', () => {
    expect(PAYROLL_LIMIT_REGISTRY).toEqual([
      expect.objectContaining({
        key: PAYROLL_LIMIT.employees,
        source: 'plan',
        countedOver: 'workspace',
        defaultValue: 10,
      }),
    ]);
  });
});

describe('PAYROLL_ROLE_PRESETS', () => {
  it('names only keys this module declares, and gives the manager every key', () => {
    const declared = new Set<string>(Object.values(PAYROLL_FEATURE));
    for (const preset of PAYROLL_ROLE_PRESETS) expect(preset.features.every((key) => declared.has(key))).toBe(true);
    const manager = PAYROLL_ROLE_PRESETS.find((preset) => preset.key === 'payroll-manager');
    // Every WORKSPACE key: `view_own` is organization level, held through the organization roles instead.
    expect([...(manager?.features ?? [])].sort()).toEqual(
      Object.values(PAYROLL_FEATURE)
        .filter((key) => key !== PAYROLL_FEATURE.viewOwn)
        .sort(),
    );
  });

  it('⚠ keeps freezing and paying from the preparer', () => {
    const preparer = PAYROLL_ROLE_PRESETS.find((preset) => preset.key === 'payroll-preparer');
    expect(preparer?.features).not.toContain(PAYROLL_FEATURE.finalize);
    expect(preparer?.features).not.toContain(PAYROLL_FEATURE.pay);
  });
});

describe('payrollWebModule', () => {
  const module = payrollWebModule();

  it('offers payroll on the Apps page, gated on payroll:view', () => {
    expect(composeApps([module])).toEqual([
      expect.objectContaining({
        key: 'payroll',
        label: 'Payroll',
        feature: PAYROLL_FEATURE.view,
        component: PayrollApp,
      }),
    ]);
  });

  it('⚠ puts the sub-app nowhere in the drawer — it is reached from the Apps page', () => {
    expect(composeNav([module], [PAYROLL_FEATURE.view], { params: {} })).toEqual([]);
  });

  it('has ONE page of its own, "My payslips", at organization level behind view_own (#289)', () => {
    const routes = composeRoutes([module]);
    expect(routes.map((route) => [route.path, route.feature])).toEqual([
      ['/organizations/:organizationId/my-payslips', PAYROLL_FEATURE.viewOwn],
    ]);
    expect(composeNav([module], [PAYROLL_FEATURE.view], { params: { organizationId: 'org-1' } })).toEqual([]);
    expect(
      composeNav([module], [PAYROLL_FEATURE.viewOwn], { params: { organizationId: 'org-1' } }).map(
        (entry) => entry.label,
      ),
    ).toEqual(['My payslips']);
  });
});
