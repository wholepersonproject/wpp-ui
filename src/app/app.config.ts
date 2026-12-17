import { ViewportScroller } from '@angular/common';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, isDevMode, provideBrowserGlobalErrorListeners } from '@angular/core';
import {
  provideRouter,
  TitleStrategy,
  withComponentInputBinding,
  withInMemoryScrolling,
  withNavigationErrorHandler,
} from '@angular/router';
import { provideAnalytics } from '@atlasng/analytics';
import { withDefaultBackend } from '@atlasng/analytics/default-backend';
import { provideLinkHandler, withRouterHandler } from '@atlasng/common';
import { provideAngIcons } from '@atlasng/design-system/icons';
import {
  provideSocialMediaButtons,
  SocialMediaButtonDefinition,
} from '@atlasng/design-system/buttons/social-media-button';
import { provideMarkdown } from 'ngx-markdown';
import { appRoutes } from './app.routes';
import { dataLastModifiedInterceptor } from './data-last-modified-dates';
import { DrawerViewportScroller } from './drawer-viewport-scroller';
import { provideLastModifiedDates } from './last-modified-dates';
import { showServerErrorPage } from './navigation-error-handler';
import { PageTitleStrategy } from './page-title-strategy';

// Social media button definitions for the application
const SOCIAL_MEDIA_DEFS: SocialMediaButtonDefinition[] = [
  {
    id: 'youtube',
    label: 'YouTube',
    url: 'https://www.youtube.com/@wholepersonphysiome',
    classes: ['youtube'],
  },
  {
    id: 'github',
    label: 'GitHub',
    url: 'https://github.com/wholepersonproject',
    classes: ['github'],
  },
  {
    id: 'bluesky',
    label: 'Bluesky',
    url: 'https://bsky.app/profile/wholepersonphys.bsky.social',
    classes: ['bluesky'],
  },
  {
    id: 'x',
    label: 'X (formerly Twitter)',
    url: 'https://x.com/wholepersonphys',
    classes: ['x'],
  },
];

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(withInterceptors([dataLastModifiedInterceptor])),
    provideMarkdown({ loader: HttpClient }),
    provideRouter(
      appRoutes,
      withComponentInputBinding(),
      withInMemoryScrolling({
        anchorScrolling: 'enabled',
        scrollPositionRestoration: 'enabled',
      }),
      withNavigationErrorHandler(showServerErrorPage),
    ),
    { provide: ViewportScroller, useClass: DrawerViewportScroller },
    { provide: TitleStrategy, useClass: PageTitleStrategy },
    provideSocialMediaButtons(SOCIAL_MEDIA_DEFS),
    provideAnalytics(
      {},
      withDefaultBackend({
        endpoint: `https://cdn.wholepersonphysiome.org/tr${isDevMode() ? '-dev' : ''}`,
      }),
    ),
    provideLinkHandler(withRouterHandler()),
    provideLastModifiedDates(),
    provideAngIcons(),
  ],
};
