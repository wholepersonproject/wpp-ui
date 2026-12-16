import { describe, expect, it } from 'vitest';
import { APP_MENU_ITEMS, createLocalNavigationItems, PRIMARY_NAVIGATION_ITEMS } from './navigation';

const CONTACT_LINK = { command: '/about', fragment: 'contact-us' };

describe('navigation', () => {
  it('adds the contact link last in local navigation in the current tab', () => {
    const navigationItems = createLocalNavigationItems(PRIMARY_NAVIGATION_ITEMS);
    const contactItem = navigationItems[navigationItems.length - 1];

    expect(contactItem).toEqual(
      expect.objectContaining({
        id: 'contact',
        label: 'Contact us',
        link: CONTACT_LINK,
        icon: 'mail',
      }),
    );
    expect(contactItem?.external).not.toBe(true);
  });

  it('adds the contact link last in the apps menu in the current tab without an icon', () => {
    const contactItem = APP_MENU_ITEMS[APP_MENU_ITEMS.length - 1];

    expect(contactItem).toEqual(
      expect.objectContaining({
        id: 'contact',
        label: 'Contact us',
        link: CONTACT_LINK,
      }),
    );
    expect(contactItem?.external).not.toBe(true);
    expect(contactItem).not.toHaveProperty('icon');
  });

  it('lists apps in Visualizations page order between the home and contact links', () => {
    expect(APP_MENU_ITEMS.map((item) => item.label)).toEqual([
      'Home',
      'Viziome',
      'HRA Computational Model Atlas',
      'Multiscale Model Explorer',
      'Knowledge Graph Explorer',
      'Contact us',
    ]);
  });

  it.each([
    [
      'hra-computational-model-atlas',
      'https://vivarium-collective.github.io/viva-human-atlas/workbench/studies/hra-atlas-browser/viz/atlas/index.html',
    ],
    ['multiscale-model-explorer', 'https://wholepersonproject.github.io/wpp-eui-experiment/'],
    ['viziome', 'https://cdn.wholepersonphysiome.org/viziome/'],
  ])('opens %s in a new tab', (id, link) => {
    expect(APP_MENU_ITEMS).toContainEqual(expect.objectContaining({ id, link, external: true }));
  });

  it('keeps the contact link out of the desktop header navigation', () => {
    expect(PRIMARY_NAVIGATION_ITEMS).not.toContainEqual(expect.objectContaining({ id: 'contact' }));
  });
});
