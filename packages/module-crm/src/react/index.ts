/**
 * `@kwtech/module-crm/react` — the CRM sub-app. Client code; never imports
 * `/server`.
 *
 * ⚠ NAMED re-exports, never `export *`, for the reason in
 * `packages/web-ui/src/react/index.ts`: a `'use client'` module behind
 * `export *` yields nothing in a Next app.
 */

export { CrmApp, type CrmAppProps } from './crm-app.js';
export * from './crm-client.js';
export { crmWebModule } from './module.js';
export { type CrmPane, type CrmState, useCrm } from './use-crm.js';
export * from './view/crm-view.js';
