import { CRM_FEATURE, CRM_LIMIT, CRM_LIMIT_REGISTRY } from '@kwtech/module-crm';
import { PLANS } from '../plans.js';
import type { Seeder } from '../types.js';

/**
 * Adds the CRM to every plan that existed before it shipped (#250, #251).
 *
 * ## Why a SYNC step touches plans, which sync otherwise never does
 *
 * `permissions:plans` creates plans once and never rewrites them, so an
 * operator's edits survive every deploy. But #250 decided the CRM is in EVERY
 * plan, because the point of sale, the books, booking and stock pick their
 * people from it: an install updated without it would show "Your plan does not
 * include this" on an app every other app depends on, until somebody found the
 * plan screen.
 *
 * ## Once per plan, never against the operator
 *
 * A plan is brought in only when it carries NO `crm:*` key AND NO `crm:*` cap
 * — that is, it predates the CRM. It then gets both keys, and each cap from the
 * seeded tier of the same key (a plan this app did not seed gets Basic's). After
 * that the plan has CRM caps, so this never touches it again: an operator who
 * later changes or removes the CRM from a plan is not overruled on the next
 * deploy.
 */
const CRM_KEYS = Object.values(CRM_FEATURE);
const CRM_LIMIT_KEYS = Object.values(CRM_LIMIT);

/** Basic's caps: the fallback for a plan this app did not seed (a private Custom plan, say). */
const FALLBACK_TIER = 'starter';

export const crmPlansSeeder: Seeder = {
  name: 'crm:plans',
  phase: 'sync',
  description: 'Add the CRM to every plan that predates it, once (#250). Leaves a plan alone once it has CRM caps.',
  async run({ prisma, log }) {
    const plans = await prisma.permPlan.findMany({ select: { key: true } });
    if (plans.length === 0) {
      log('no plans yet — the plan catalogue carries the CRM when it is seeded');
      return;
    }
    for (const { key } of plans) {
      const [features, limits] = await Promise.all([
        prisma.permPlanFeature.count({ where: { planKey: key, featureKey: { in: CRM_KEYS } } }),
        prisma.permPlanLimit.count({ where: { planKey: key, limitKey: { in: CRM_LIMIT_KEYS } } }),
      ]);
      if (features > 0 || limits > 0) {
        log(`${key}: already has the CRM, left unchanged`);
        continue;
      }
      const tier = PLANS.find((plan) => plan.key === key) ?? PLANS.find((plan) => plan.key === FALLBACK_TIER);
      const caps = CRM_LIMIT_KEYS.map((limitKey) => ({
        planKey: key,
        limitKey,
        value: tier?.limits?.[limitKey] ?? CRM_LIMIT_REGISTRY.find((spec) => spec.key === limitKey)?.defaultValue ?? 0,
      }));
      // One transaction per plan: they are independent, and a half-added CRM is the state this prevents.
      await prisma.$transaction([
        prisma.permPlanFeature.createMany({
          data: CRM_KEYS.map((featureKey) => ({ planKey: key, featureKey })),
          skipDuplicates: true,
        }),
        prisma.permPlanLimit.createMany({ data: caps, skipDuplicates: true }),
      ]);
      log(`${key}: CRM added (${caps.map((cap) => `${cap.limitKey} ${cap.value}`).join(', ')})`);
    }
  },
};
