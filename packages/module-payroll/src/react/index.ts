/**
 * `@kwtech/module-payroll/react` — the web half. React and `@kwtech/web-ui`
 * are optional peers. ⚠ Never imports `/server`, so no server code reaches
 * the browser bundle.
 */

export * from './module.js';
export * from './pages/my-payslips-page.js';
export * from './payroll-app.js';
export * from './payroll-client.js';
export * from './routes.js';
export * from './use-payroll.js';
