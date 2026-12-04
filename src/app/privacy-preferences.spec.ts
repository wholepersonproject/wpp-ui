import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { AnalyticsPermissionsManager } from '@atlasng/analytics/permissions';
import { CookieModal } from '@atlasng/labs/cookie-modal';
import { Subject } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { injectOpenPrivacyPreferences } from './privacy-preferences';

/** Opens the dialog with a fake dialog service and permissions manager, returning the fakes */
function setup(dark: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: dark })),
  );
  const closed = new Subject<unknown>();
  const dialog = { open: vi.fn(() => ({ afterClosed: () => closed })) };
  const permissionsManager = { permissions: vi.fn(() => ({ marketing: false })), setPermissions: vi.fn() };
  TestBed.configureTestingModule({
    providers: [
      { provide: MatDialog, useValue: dialog },
      { provide: AnalyticsPermissionsManager, useValue: permissionsManager },
    ],
  });

  TestBed.runInInjectionContext(() => injectOpenPrivacyPreferences())();
  return { dialog, permissionsManager, closed };
}

describe('injectOpenPrivacyPreferences', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('opens the cookie preferences dialog with the current permissions', () => {
    const { dialog } = setup(false);

    expect(dialog.open).toHaveBeenCalledWith(CookieModal, {
      data: expect.objectContaining({ logoSrc: 'wpp-header.svg', permissions: { marketing: false } }),
    });
  });

  it('shows the dark logo when the system prefers a dark color scheme', () => {
    const { dialog } = setup(true);

    expect(dialog.open).toHaveBeenCalledWith(CookieModal, {
      data: expect.objectContaining({ logoSrc: 'wpp-header-dark.svg' }),
    });
  });

  it('saves the permissions the user picks', () => {
    const { permissionsManager, closed } = setup(false);

    closed.next({ marketing: true });

    expect(permissionsManager.setPermissions).toHaveBeenCalledWith({ marketing: true });
  });

  it('keeps the permissions when the dialog closes without a choice', () => {
    const { permissionsManager, closed } = setup(false);

    closed.next(undefined);

    expect(permissionsManager.setPermissions).not.toHaveBeenCalled();
  });
});
