import { ManualController } from '../src/manual/manual.controller.js';
import { buildManualAccess } from '../src/manual/manual-access.js';
import { APP_ROLES } from '../src/seed/app-roles.js';
import { PLANS } from '../src/seed/plans.js';
import { ALL_FEATURES } from '../src/seed/registry.js';

const FEATURES = [
  { key: 'pay:write', label: 'Edit pay', module: 'pay', level: 'workspace' as const },
  { key: 'users:read', label: 'Read users', module: 'auth', level: 'app' as const },
];
const ROLES = [
  {
    key: 'workspace-admin',
    label: 'Workspace admin',
    level: 'workspace' as const,
    features: ['pay:write'],
    limits: {},
  },
  { key: 'staff', label: 'Staff', level: 'workspace' as const, features: [], limits: { 'chat:groups': 5 } },
  {
    key: 'super-admin',
    label: 'Super admin',
    level: 'app' as const,
    features: ['pay:write', 'users:read'],
    limits: {},
  },
];
const PLAN_LIST = [
  { key: 'free', label: 'Free', isPublic: true, features: [], limits: {} },
  { key: 'pro', label: 'Pro', isPublic: true, features: ['pay:write', 'users:read'], limits: { 'pay:runs': 10 } },
  { key: 'internal', label: 'Internal', isPublic: false, features: ['pay:write'], limits: {} },
];
const LIMITS = [
  {
    key: 'pay:runs',
    module: 'pay',
    label: 'Pay runs',
    description: 'How many.',
    source: 'plan' as const,
    defaultValue: 1,
  },
  { key: 'chat:groups', label: 'Groups', description: 'How many.', source: 'role' as const, defaultValue: 0 },
];

describe('buildManualAccess', () => {
  const access = buildManualAccess({
    features: FEATURES,
    roles: ROLES,
    plans: PLAN_LIST,
    limits: LIMITS,
    everyoneRole: 'staff',
  });

  it('names the built-in roles that hold a feature and the public plans that include it', () => {
    expect(access.features['pay:write']).toEqual({
      key: 'pay:write',
      label: 'Edit pay',
      module: 'pay',
      level: 'workspace',
      roles: ['workspace-admin', 'super-admin'],
      everyone: false,
      plans: ['pro'],
    });
  });

  it('marks what the role every account gets holds as open to everyone', () => {
    const open = buildManualAccess({
      features: FEATURES,
      roles: ROLES,
      plans: PLAN_LIST,
      limits: LIMITS,
      everyoneRole: 'workspace-admin',
    });
    expect(open.features['pay:write']?.everyone).toBe(true);
    expect(open.features['users:read']?.everyone).toBe(false);
  });

  it('⚠ leaves private plans out, as the catalogue does', () => {
    expect(access.plans.map((plan) => plan.key)).toEqual(['free', 'pro']);
    expect(access.features['pay:write']?.plans).not.toContain('internal');
  });

  it('sells no app-level key, even if a plan lists it', () => {
    expect(access.features['users:read']?.plans).toEqual([]);
  });

  it("gives a plan's cap, or the limit's default where the plan sets none", () => {
    expect(access.limits[0]?.values).toEqual([
      { holder: 'free', value: 1 },
      { holder: 'pro', value: 10 },
    ]);
  });

  it('gives a role-sourced cap for the roles that set it', () => {
    expect(access.limits[1]).toMatchObject({ module: 'permissions', values: [{ holder: 'staff', value: 5 }] });
  });
});

describe('the served answer', () => {
  const access = new ManualController().read();

  it('covers every declared feature', () => {
    expect(Object.keys(access.features).sort()).toEqual(ALL_FEATURES.map((feature) => feature.key).sort());
  });

  it('carries only built-in roles and public plans: nothing about any organization', () => {
    expect(access.roles.map((role) => role.key)).toEqual(APP_ROLES.map((role) => role.key));
    expect(access.plans.map((plan) => plan.key)).toEqual(PLANS.filter((plan) => plan.isPublic).map((plan) => plan.key));
    expect(JSON.stringify(access)).not.toMatch(/organizationId|workspaceId|email/);
  });
});
