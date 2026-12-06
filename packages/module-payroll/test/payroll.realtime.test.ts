import { isPayrollEventFor } from '../src/server/payroll.pubsub.js';

describe('the payroll stream', () => {
  const viewer = { organizationId: 'org-1', workspaceId: 'ws-1' };

  it('⚠ reaches only its own workspace', () => {
    expect(isPayrollEventFor({ organizationId: 'org-1', workspaceId: 'ws-1', runId: 'r', actorId: 'u' }, viewer)).toBe(
      true,
    );
    expect(isPayrollEventFor({ organizationId: 'org-1', workspaceId: 'ws-2', runId: 'r', actorId: 'u' }, viewer)).toBe(
      false,
    );
    expect(isPayrollEventFor({ organizationId: 'org-2', workspaceId: 'ws-1', runId: 'r', actorId: 'u' }, viewer)).toBe(
      false,
    );
  });

  it('reaches every workspace of the organization for a CRM change (names)', () => {
    expect(isPayrollEventFor({ organizationId: 'org-1', workspaceId: null, runId: null, actorId: 'u' }, viewer)).toBe(
      true,
    );
  });
});
