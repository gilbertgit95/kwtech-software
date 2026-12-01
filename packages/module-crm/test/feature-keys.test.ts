import { CRM_FEATURE, CRM_FEATURE_REGISTRY, CRM_LIMIT_REGISTRY, CRM_ROLE_PRESETS } from '../src/feature-keys.js';

describe('CRM_FEATURE_REGISTRY', () => {
  it('declares crm:use and crm:manage, workspace level, prefixed', () => {
    expect(CRM_FEATURE_REGISTRY.map((spec) => spec.key)).toEqual(Object.values(CRM_FEATURE));
    expect(CRM_FEATURE_REGISTRY.every((spec) => spec.level === 'workspace' && spec.module === 'crm')).toBe(true);
  });

  it('flags only manage as privileged: an edit renames the customer on every receipt', () => {
    expect(CRM_FEATURE_REGISTRY.filter((spec) => spec.isPrivileged).map((spec) => spec.key)).toEqual([
      CRM_FEATURE.manage,
    ]);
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
