import { composeApps, composeMobileScreens, composeNav, composeRoutes } from '@kwtech/module-kit';
import { CRM_FEATURE } from '../src/feature-keys.js';
import { crmMobileModule } from '../src/mobile/module.js';
import { CrmApp } from '../src/react/crm-app.js';
import { crmWebModule } from '../src/react/module.js';

describe('crmWebModule', () => {
  const module = crmWebModule();

  it('offers the CRM on the Apps page, gated on crm:use', () => {
    expect(composeApps([module])).toEqual([
      expect.objectContaining({ key: 'crm', label: 'CRM', feature: CRM_FEATURE.use, component: CrmApp }),
    ]);
  });

  it('⚠ has no route and nothing in the drawer — a sub-app is reached from the Apps page', () => {
    expect(composeRoutes([module])).toEqual([]);
    expect(composeNav([module], [CRM_FEATURE.use], { params: {} })).toEqual([]);
  });
});

describe('crmMobileModule', () => {
  it('offers one phone screen with the three lists as sections, gated on crm:use', () => {
    const [screen] = composeMobileScreens([crmMobileModule()]);
    expect(screen).toMatchObject({ key: 'crm', feature: CRM_FEATURE.use });
    expect(screen?.sections?.map((section) => section.key)).toEqual(['links', 'contacts', 'companies']);
  });
});
