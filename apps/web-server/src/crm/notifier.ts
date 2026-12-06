import type { CrmMemberLinkNotice, CrmNotifier } from '@kwtech/module-crm/server';
import type { NotificationSender } from '@kwtech/module-notification/server';

/**
 * The CRM's notifier, spoken as notifications (#284): your account was linked
 * to a contact in the organization's CRM, or unlinked.
 *
 * ⚠ NOT MUTABLE (`crm.account_link` in `notifications/sources.ts`): being
 * linked decides what the apps show you as your own — your payslips (#283) —
 * so a person must always hear that it changed, like a security notice.
 *
 * The recipient is only the member linked or unlinked; the title names the
 * contact, which is them.
 */
export class CrmNotifierAdapter implements CrmNotifier {
  constructor(private readonly sender: NotificationSender) {}

  async memberLinkChanged(notice: CrmMemberLinkNotice): Promise<void> {
    await this.sender.sendSafely({
      recipientIds: [notice.userId],
      severity: 'info',
      title: notice.linked
        ? `Your account was linked to “${notice.contactName}” in the CRM`
        : `Your account was unlinked from “${notice.contactName}” in the CRM`,
      body: notice.linked
        ? 'The apps can now show you the records that are yours, such as your payslips. If this is not you, tell your organization’s owner or an admin.'
        : 'The apps no longer show you the records of this contact. Payslips you were already given stay yours.',
      source: 'crm.account_link',
      context: { scope: 'organization', organizationId: notice.organizationId },
    });
  }
}
