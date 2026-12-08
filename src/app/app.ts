import { Component, computed, inject, model, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ActivatedRouteSnapshot, NavigationEnd, Router, RouterModule } from '@angular/router';
import { AnalyticsPermissionsManager } from '@atlasng/analytics/permissions';
import { AnyLink } from '@atlasng/common';
import { CookieBanner, CookieBannerPrivacyPolicy } from '@atlasng/design-system/cookie-banner';
import { SkipLinkTarget } from '@atlasng/design-system/links/skip-link';
import { TextLink } from '@atlasng/design-system/links/text-link';
import {
  HeaderShell,
  HeaderShellAction,
  HeaderShellNavigationItem,
  NavigationContainer,
} from '@atlasng/design-system/header-shell';
import { filter, map } from 'rxjs';
import { KgExplorerFiltersService } from './components/kg-explorer-page/kg-explorer-filters.service';
import { SiteFooter } from './components/site-footer/site-footer';
import { APP_MENU_ITEMS, createLocalNavigationItems, PRIMARY_NAVIGATION_ITEMS, SOCIAL_MEDIA_IDS } from './navigation';
import { injectOpenPrivacyPreferences } from './privacy-preferences';

/**
 * Whether the deepest active route hides the footer, set with `hideFooter: true` in its route data
 *
 * @param route Root of the router state
 * @returns `true` when the displayed page has no footer
 */
function isFooterHidden(route: ActivatedRouteSnapshot): boolean {
  while (route.firstChild) {
    route = route.firstChild;
  }
  return route.data['hideFooter'] === true;
}

/** Root shell of the website: header, navigation drawers, routed page, footer, and cookie consent */
@Component({
  selector: 'wpp-website',
  imports: [
    RouterModule,
    AnyLink,
    CookieBanner,
    CookieBannerPrivacyPolicy,
    HeaderShell,
    HeaderShellAction,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    NavigationContainer,
    SiteFooter,
    SkipLinkTarget,
    TextLink,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  /** Reports the displayed route */
  private readonly router = inject(Router);
  /** Stores the user's analytics and cookie permissions */
  private readonly permissionsManager = inject(AnalyticsPermissionsManager);

  /** Filter menu of the knowledge graph explorer table view, toggled from the header */
  protected readonly kgExplorerFilters = inject(KgExplorerFiltersService);
  /** Whether the displayed page hides the shell's footer */
  protected readonly hideFooter = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => isFooterHidden(this.router.routerState.snapshot.root)),
    ),
    { initialValue: false },
  );

  /** Whether the user has already chosen cookie preferences; hides the cookie banner */
  readonly preferencesSet = signal(this.permissionsManager.syncFromStorage());

  /** Pages linked from the header */
  readonly navigationItems = model<HeaderShellNavigationItem[]>([...PRIMARY_NAVIGATION_ITEMS]);

  /** Pages in the left drawer: the header pages plus the contact link */
  readonly localNavigationItems = computed<HeaderShellNavigationItem[]>(() =>
    createLocalNavigationItems(this.navigationItems()),
  );

  /** Apps and links in the right drawer */
  readonly appMenuItems = model<HeaderShellNavigationItem[]>([...APP_MENU_ITEMS]);

  /** Social media buttons shown in the drawers */
  readonly socialMediaIds = model<string[]>([...SOCIAL_MEDIA_IDS]);

  /** Opens the cookie preferences dialog from the cookie banner */
  protected readonly openPrivacyPreferences = injectOpenPrivacyPreferences();

  /** Grants every cookie category */
  allowAllCookies(): void {
    this.permissionsManager.setFullPermissions();
  }

  /** Grants only the necessary cookies */
  allowNecessaryCookies(): void {
    this.permissionsManager.setDefaultPermissions();
  }
}
