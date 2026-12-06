import { CrmDirectoryService } from '@kwtech/module-crm/server';
import type { PayrollPeople } from '@kwtech/module-payroll/server';

/**
 * WHO A CRM CONTACT IS, for payroll (#283, #284): the organization member
 * each contact is linked to, answered by the CRM's own directory from its one
 * module instance. The CRM checks membership on every read, so a person who
 * left answers nothing — and payroll records nobody for them.
 */
export class PayrollPeopleAdapter implements PayrollPeople {
  constructor(private readonly crm: CrmDirectoryService) {}

  async linkedMembers(organizationId: string, contactIds: readonly string[]): Promise<ReadonlyMap<string, string>> {
    return this.crm.linkedMembers({ organizationId }, contactIds);
  }

  async contactForMember(organizationId: string, userId: string): Promise<{ contactId: string } | null> {
    const found = await this.crm.contactForMember({ organizationId }, userId);
    return found ? { contactId: found.contactId } : null;
  }
}
