import type {
  FeatureLevel,
  ManualAccess,
  ManualAccessPlan,
  ManualAccessRole,
  ManualFeatureAccess,
  ManualLimitAccess,
} from '@kwtech/module-kit';

/** A feature, as much of it as the manual needs. Structural, so the registry's own specs fit. */
export interface ManualAccessFeatureInput {
  key: string;
  label: string;
  module: string;
  level: FeatureLevel;
}

/** A built-in role: what it is called and what it holds. */
export interface ManualAccessRoleInput {
  key: string;
  label: string;
  level: FeatureLevel;
  features: readonly string[];
  limits: Readonly<Record<string, number>>;
}

/** A plan: whether customers see it, and what it includes. */
export interface ManualAccessPlanInput {
  key: string;
  label: string;
  isPublic: boolean;
  features: readonly string[];
  limits: Readonly<Record<string, number>>;
}

/** A cap, as declared. */
export interface ManualAccessLimitInput {
  key: string;
  module?: string | undefined;
  label: string;
  description: string;
  source: 'plan' | 'role';
  defaultValue: number | null;
}

/**
 * The manual's "who can use it" answer (#309), from the code registries: the
 * composed features and limits, the built-in roles (`seed/app-roles.ts`) and
 * the plans (`seed/plans.ts`).
 *
 * From the CODE rather than the synced rows. They are the same lists (the
 * seeders write exactly these), and reading them here means the manual's
 * notes need no database and cannot show a shop's own custom roles, which
 * the manual must not: they are that organization's business, and the manual
 * is public. What a shop changed is covered by the note's wording ("by
 * default", "ask your owner").
 *
 * Private plans are left out, as the catalogue leaves them out. A plan-sourced
 * cap a plan does not set falls to the limit's declared default, as the
 * enforcer reads it.
 */
export function buildManualAccess(input: {
  features: readonly ManualAccessFeatureInput[];
  roles: readonly ManualAccessRoleInput[];
  plans: readonly ManualAccessPlanInput[];
  limits: readonly ManualAccessLimitInput[];
  /** The role every account is given (`NORMAL_USER_KEY`): what it holds, everybody holds. */
  everyoneRole: string;
}): ManualAccess {
  const plans = input.plans.filter((plan) => plan.isPublic);
  const roles: ManualAccessRole[] = input.roles.map(({ key, label, level }) => ({ key, label, level }));
  const publicPlans: ManualAccessPlan[] = plans.map(({ key, label }) => ({ key, label }));

  const features: Record<string, ManualFeatureAccess> = {};
  for (const feature of input.features) {
    features[feature.key] = {
      key: feature.key,
      label: feature.label,
      module: feature.module,
      level: feature.level,
      roles: input.roles.filter((role) => role.features.includes(feature.key)).map((role) => role.key),
      everyone: input.roles.find((role) => role.key === input.everyoneRole)?.features.includes(feature.key) ?? false,
      // An app-level key is never sold: no organization's plan can include it (`canPlanEntitle`).
      plans:
        feature.level === 'app'
          ? []
          : plans.filter((plan) => plan.features.includes(feature.key)).map((plan) => plan.key),
    };
  }

  const limits: ManualLimitAccess[] = input.limits.map((limit) => ({
    key: limit.key,
    module: limit.module ?? 'permissions',
    label: limit.label,
    description: limit.description,
    source: limit.source,
    values:
      limit.source === 'plan'
        ? plans.map((plan) => ({ holder: plan.key, value: plan.limits[limit.key] ?? limit.defaultValue }))
        : input.roles
            .filter((role) => role.limits[limit.key] !== undefined)
            .map((role) => ({ holder: role.key, value: role.limits[limit.key] ?? null })),
  }));

  return { roles, plans: publicPlans, features, limits };
}
