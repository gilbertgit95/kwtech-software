import { CRM_FEATURE, CRM_FEATURE_REGISTRY, CRM_LIMIT_REGISTRY, CRM_ROLE_PRESETS } from '../src/feature-keys.js';

describe('CRM_FEATURE_REGISTRY', () => {
  it('declares crm:use and crm:manage at workspace level, and crm:link_members at ORGANIZATION level, prefixed', () => {
    expect(CRM_FEATURE_REGISTRY.map((spec) => spec.key)).toEqual(Object.values(CRM_FEATURE));
    expect(CRM_FEATURE_REGISTRY.every((spec) => spec.module === 'crm')).toBe(true);
    const level = (key: string) => CRM_FEATURE_REGISTRY.find((spec) => spec.key === key)?.level;
    expect([level(CRM_FEATURE.use), level(CRM_FEATURE.manage)]).toEqual(['workspace', 'workspace']);
    // #284: a workspace-level link key would let one branch's admin read another branch's payslips.
    expect(level(CRM_FEATURE.linkMembers)).toBe('organization');
  });

  it('flags manage and link_members as privileged: one renames every receipt, the other decides whose payslips an account sees', () => {
    expect(CRM_FEATURE_REGISTRY.filter((spec) => spec.isPrivileged).map((spec) => spec.key)).toEqual([
      CRM_FEATURE.manage,
      CRM_FEATURE.linkMembers,
    ]);
  });

  it('no role preset carries the link key: presets are workspace roles', () => {
    expect(
      CRM_ROLE_PRESETS.some((preset) => (preset.features as readonly string[]).includes(CRM_FEATURE.linkMembers)),
    ).toBe(false);
  });
});

describe('CRM_LIMIT_REGISTRY', () => {
  it('caps contacts and companies over the ORGANIZATION, from the plan, never unlimited', () => {
    for (const spec of CRM_LIMIT_REGISTRY) {
      expect(spec).toMatchObject({ module: 'crm', source: 'plan', countedOver: 'organization' });
      expect(typeof spec.defaultValue === 'number' && spec.defaultValue > 0).toBe(true);
    }
  });
});

describe('CRM_ROLE_PRESETS', () => {
  it('gives every preset crm:use, and manage only to the manager', () => {
    expect(CRM_ROLE_PRESETS.every((preset) => preset.features.includes(CRM_FEATURE.use))).toBe(true);
    expect(CRM_ROLE_PRESETS.filter((preset) => preset.features.includes(CRM_FEATURE.manage)).map((p) => p.key)).toEqual(
      ['crm-manager'],
    );
  });
});
