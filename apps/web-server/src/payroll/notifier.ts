import type { NotificationSender } from '@kwtech/module-notification/server';
import { payrollPayslipReadyTitle } from '@kwtech/module-payroll';
import type { PayrollNotifier, PayrollPayslipsPaidNotice } from '@kwtech/module-payroll/server';

/**
 * Payroll's notifier, spoken as notifications (#289): a run was paid, and
 * each member recorded on it hears that their payslip is ready.
 *
 * ⚠ NEVER THE AMOUNT — not in the title, not in the body. A notification
 * shows in toasts, on a shared screen and in the inbox preview; the payslip
 * itself is behind the person's own sign-in on "My payslips".
 */
export class PayrollNotifierAdapter implements PayrollNotifier {
  constructor(private readonly sender: NotificationSender) {}

  async payslipsPaid(notice: PayrollPayslipsPaidNotice): Promise<void> {
    await this.sender.sendSafely({
      recipientIds: notice.recipientIds,
      severity: 'info',
      title: payrollPayslipReadyTitle({ from: notice.periodFrom, to: notice.periodTo }),
      body: 'You were paid. See or print your payslip on My payslips.',
      source: 'payroll.paid',
      context: { scope: 'organization', organizationId: notice.organizationId },
      actions: [{ kind: 'link', key: 'open', label: 'My payslips', href: myPayslipsHref(notice), target: 'self' }],
    });
  }
}

/** `module-payroll`'s `myPayslipsHref`, restated: the server may not import a module's React. */
function myPayslipsHref(notice: Pick<PayrollPayslipsPaidNotice, 'organizationId'>): string {
  return `/organizations/${encodeURIComponent(notice.organizationId)}/my-payslips`;
}
