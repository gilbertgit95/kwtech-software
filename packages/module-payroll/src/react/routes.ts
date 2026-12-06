/**
 * Payroll's one page of its own (#289). Everything else is the sub-app on the
 * workspace's Apps page, which has no route.
 */

/** My payslips: organization level, the signed-in member's own. */
export const MY_PAYSLIPS_ROUTE = '/organizations/:organizationId/my-payslips';

/** The address of "My payslips" in one organization. The notification's button restates it (the server may not import this). */
export function myPayslipsHref(organizationId: string): string {
  return `/organizations/${encodeURIComponent(organizationId)}/my-payslips`;
}
