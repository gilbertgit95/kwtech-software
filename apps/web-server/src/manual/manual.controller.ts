import { Public } from '@kwtech/module-auth/server';
import type { ManualAccess } from '@kwtech/module-kit';
import { Controller, Get, Header } from '@nestjs/common';
import { APP_ROLES, NORMAL_USER_KEY } from '../seed/app-roles.js';
import { PLANS } from '../seed/plans.js';
import { ALL_FEATURES, ALL_LIMITS } from '../seed/registry.js';
import { buildManualAccess } from './manual-access.js';

/**
 * The user manual's "who can use it" notes (#309): `GET /api/v1/manual/access`.
 *
 * PUBLIC, because the manual is: it is read before an account exists. It
 * carries the BUILT-IN vocabulary only (the roles and public plans every
 * install starts with, and the caps they set), which the sign-up and billing
 * pages already show, and nothing about any organization.
 *
 * Built once: the answer is a function of the code, which does not change
 * while the process runs.
 */
@Controller('manual')
export class ManualController {
  private readonly access: ManualAccess = buildManualAccess({
    features: ALL_FEATURES,
    roles: APP_ROLES,
    plans: PLANS,
    limits: ALL_LIMITS,
    everyoneRole: NORMAL_USER_KEY,
  });

  @Public('the user manual is read before signing in; built-in roles and public plans only')
  @Get('access')
  // An hour: it changes only with a new version of the app.
  @Header('Cache-Control', 'public, max-age=3600')
  read(): ManualAccess {
    return this.access;
  }
}
