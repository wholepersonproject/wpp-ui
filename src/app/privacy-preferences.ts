import { inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { AnalyticsPermissionsManager } from '@atlasng/analytics/permissions';
import { CookieModal, CookieModalData } from '@atlasng/labs/cookie-modal';

/**
 * Creates a function that opens the cookie preferences dialog and saves the permissions the user picks.
 * Must be called in an injection context.
 *
 * @returns Opens the dialog, with the logo matching the system color scheme at that moment
 */
export function injectOpenPrivacyPreferences(): () => void {
  const dialog = inject(MatDialog);
  const permissionsManager = inject(AnalyticsPermissionsManager);

  return () => {
    const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const ref = dialog.open(CookieModal, {
      data: {
        logoSrc: dark ? 'wpp-header-dark.svg' : 'wpp-header.svg',
        permissions: permissionsManager.permissions(),
        providers: {
          marketing: [
            {
              label: 'YouTube',
              href: 'https://policies.google.com/privacy',
            },
          ],
        },
      } satisfies CookieModalData,
    });

    ref.afterClosed().subscribe((value) => {
      if (value) {
        permissionsManager.setPermissions(value);
      }
    });
  };
}
