import { crmEventReaches } from '../src/domain/events.js';

describe('the CRM stream', () => {
  it('⚠ reaches every workspace of the organization, and no other organization', () => {
    expect(crmEventReaches({ organizationId: 'org-1' }, 'org-1')).toBe(true);
    expect(crmEventReaches({ organizationId: 'org-1' }, 'org-2')).toBe(false);
  });
});
