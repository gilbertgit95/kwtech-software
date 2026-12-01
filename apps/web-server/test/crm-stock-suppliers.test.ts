import { clearDetailKey } from '../src/seed/seeders/crm-stock-suppliers.js';

describe('a typed supplier that clearly is somebody in the CRM (#255)', () => {
  it('a phone number or an e-mail address gives the CRM’s key', () => {
    expect(clearDetailKey(' +63 917 123 4567 ')).toBe('09171234567');
    expect(clearDetailKey('Sales@Acme.ph')).toBe('sales@acme.ph');
  });

  it('⚠ a name gives nothing: never a match by name alone', () => {
    expect(clearDetailKey('Acme Paper')).toBeNull();
    expect(clearDetailKey('Mark')).toBeNull();
    expect(clearDetailKey('   ')).toBeNull();
  });
});
