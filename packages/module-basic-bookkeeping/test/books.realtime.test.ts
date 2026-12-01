import { type BooksEvent, isBooksEventFor } from '../src/server/books.pubsub.js';

describe('the books’ live stream', () => {
  const viewer = { organizationId: 'org', workspaceId: 'ws' };
  const event = (over: Partial<BooksEvent>): BooksEvent => ({
    organizationId: 'org',
    workspaceId: 'ws',
    change: 'books',
    actorId: 'u',
    ...over,
  });

  it('reaches the workspace it is about, never another', () => {
    expect(isBooksEventFor(event({}), viewer)).toBe(true);
    expect(isBooksEventFor(event({ workspaceId: 'other' }), viewer)).toBe(false);
    expect(isBooksEventFor(event({ organizationId: 'other' }), viewer)).toBe(false);
  });

  it('a CRM change reaches every workspace of the organization (#253)', () => {
    expect(isBooksEventFor(event({ workspaceId: null, change: 'contacts' }), viewer)).toBe(true);
    expect(isBooksEventFor(event({ workspaceId: null, change: 'contacts', organizationId: 'other' }), viewer)).toBe(
      false,
    );
  });

  it('⚠ fails closed: anything else with no workspace reaches nobody', () => {
    expect(isBooksEventFor(event({ workspaceId: null, change: 'books' }), viewer)).toBe(false);
  });
});
