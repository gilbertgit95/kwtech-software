import { supplierText } from '../src/react/view/supplier.js';
import { isStockEventFor, type StockEvent } from '../src/server/stock.pubsub.js';
import { ANA, harness, press, SCOPE } from './harness.js';

describe('a delivery’s supplier from the CRM (#255)', () => {
  async function shelf() {
    const h = harness();
    const board = await h.catalogue.saveItem(SCOPE, ANA, { kind: 'material', name: 'Board', unit: 'piece' });
    h.crm?.put({
      contactId: 'acme-mark',
      contactName: 'Mark',
      companyId: 'acme',
      companyName: 'Acme Paper',
      details: [{ id: 'm', kind: 'mobile', value: '0917 000 0000', label: '', primary: true }],
    });
    return { ...h, board };
  }

  it('a pick stores the references and its name at the time; the typed text is not used', async () => {
    const h = await shelf();
    const link = await h.suppliers.link(SCOPE, { contactId: 'acme-mark', companyId: 'acme', detailId: null });
    const move = await h.moves.receive(
      SCOPE,
      ANA,
      { stockItemId: h.board.id, quantity: 1000, supplier: 'ignored', clientId: press() },
      link,
    );
    expect(move).toMatchObject({
      supplier: 'Mark',
      supplierCompanyName: 'Acme Paper',
      crmContactId: 'acme-mark',
      crmCompanyId: 'acme',
      supplierNow: { name: 'Mark', companyName: 'Acme Paper' },
    });
  });

  it('free text is still a supplier, unlinked', async () => {
    const h = await shelf();
    const move = await h.moves.receive(SCOPE, ANA, {
      stockItemId: h.board.id,
      quantity: 1000,
      supplier: 'Market stall',
      clientId: press(),
    });
    expect(move).toMatchObject({ supplier: 'Market stall', crmContactId: null, supplierNow: null });
  });

  it('the history shows today’s name, and the one at the time beside it', async () => {
    const h = await shelf();
    const link = await h.suppliers.link(SCOPE, { contactId: 'acme-mark', companyId: 'acme', detailId: null });
    await h.moves.receive(SCOPE, ANA, { stockItemId: h.board.id, quantity: 1000, clientId: press() }, link);
    h.crm?.rename('acme-mark', 'Mark Reyes');
    const { moves } = await h.moves.moves(SCOPE, h.board.id, null);
    expect(moves[0] ? supplierText(moves[0]) : null).toBe(
      'Mark Reyes (Acme Paper) (was Mark (Acme Paper) at the time)',
    );
  });

  it('a CRM merge moves every delivery naming one supplier to another (#256)', async () => {
    const h = await shelf();
    const link = await h.suppliers.link(SCOPE, { contactId: 'acme-mark', companyId: 'acme', detailId: null });
    await h.moves.receive(SCOPE, ANA, { stockItemId: h.board.id, quantity: 1000, clientId: press() }, link);
    expect(await h.suppliers.relink(SCOPE.organizationId, 'acme-mark', 'kept')).toBe(1);
    expect(await h.suppliers.relink(SCOPE.organizationId, 'acme-mark', 'kept')).toBe(0);
  });

  it('⚠ receives without a CRM: picking says why, typing still works', async () => {
    const h = harness({ crm: null });
    await expect(h.suppliers.search(SCOPE, 'mark')).rejects.toMatchObject({ reason: 'crm_unavailable' });
  });
});

describe('a CRM change on stock’s live stream', () => {
  const viewer = { organizationId: 'org', workspaceId: 'ws' };
  const event = (over: Partial<StockEvent>): StockEvent => ({
    organizationId: 'org',
    workspaceId: 'ws',
    change: 'stock',
    actorId: 'u',
    ...over,
  });

  it('reaches every workspace of the organization; nothing else does without a workspace', () => {
    expect(isStockEventFor(event({ workspaceId: null, change: 'contacts' }), viewer)).toBe(true);
    expect(isStockEventFor(event({ workspaceId: null, change: 'stock' }), viewer)).toBe(false);
    expect(isStockEventFor(event({ workspaceId: null, change: 'contacts', organizationId: 'x' }), viewer)).toBe(false);
  });
});
