import { ResolveFn, Route } from '@angular/router';
import { ContentPage } from './components/content-page/content-page';
import { inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import * as yaml from 'js-yaml';
import { map } from 'rxjs';
import { KgDataService } from './components/kg-explorer-page/kg-data.service';
import { KgExplorerPage } from './components/kg-explorer-page/kg-explorer-page';
import { KgMetadataPage, kgMetadataResolver } from './components/kg-metadata-page/kg-metadata-page';
import { LandingPage } from './components/landing-page/landing-page';
import { validateLandingPageContent } from './components/landing-page/landing-page-content';
import { NotFoundPage } from './components/not-found-page/not-found-page';
import { ServerErrorPage } from './components/server-error-page/server-error-page';

/**
 * Creates a resolver that loads a YAML content file
 *
 * @param url URL of the YAML file
 * @param validate Optional check that converts the parsed value, throwing when it is invalid
 * @returns Resolver of the parsed (and validated) content
 */
function createYamlSpecResolver<T = Record<string, unknown>>(
  url: string,
  validate?: (value: unknown) => T,
): ResolveFn<T> {
  return () => {
    const http = inject(HttpClient);
    return http.get(url, { responseType: 'text' }).pipe(
      map((data) => {
        const value: unknown = yaml.load(data, { filename: url });
        return validate ? validate(value) : (value as T);
      }),
    );
  };
}

/** Routes of the website */
export const appRoutes: Route[] = [
  {
    path: '',
    pathMatch: 'full',
    component: LandingPage,
    resolve: {
      data: createYamlSpecResolver('assets/content/landing-page/data.yaml', validateLandingPageContent),
    },
  },
  {
    path: 'about',
    component: ContentPage,
    resolve: {
      data: createYamlSpecResolver('assets/content/about-page/data.yaml'),
    },
  },
  {
    path: 'data',
    component: ContentPage,
    resolve: {
      data: createYamlSpecResolver('assets/content/data-page/data.yaml'),
    },
  },
  {
    path: 'events',
    component: ContentPage,
    resolve: {
      data: createYamlSpecResolver('assets/content/events-page/data.yaml'),
    },
  },
  // TODO(#88): title the Knowledge Graph Explorer routes and list them in the sitemap, as noted on #92
  // Filter selections are kept in repeated query parameters, e.g. `/kg-explorer?do-type=wpp&organ=UBERON:0002113&ct=CL:0000653`
  {
    path: 'kg-explorer',
    pathMatch: 'full',
    component: KgExplorerPage,
    data: { hideFooter: true },
    resolve: {
      data: () => inject(KgDataService).explorerItems$,
    },
  },
  // Lists the digital objects of one type, e.g. `/kg-explorer/wpp` → `/kg-explorer?do-type=wpp`
  {
    path: 'kg-explorer/:doType',
    pathMatch: 'full',
    redirectTo: (route) => {
      const doType = route.paramMap.get('doType') ?? '';
      return `/kg-explorer?do-type=${encodeURIComponent(doType)}`;
    },
  },
  // Metadata page of a digital object version; a URL without a version shows the latest
  {
    path: 'kg-explorer/:type/:name',
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'latest',
      },
      {
        path: ':version',
        component: KgMetadataPage,
        // Only another digital object reloads the data; changing the version just updates the URL
        runGuardsAndResolvers: (from, to) =>
          from.paramMap.get('type') !== to.paramMap.get('type') ||
          from.paramMap.get('name') !== to.paramMap.get('name'),
        resolve: {
          data: kgMetadataResolver,
        },
      },
    ],
  },
  {
    path: 'models',
    component: ContentPage,
    resolve: {
      data: createYamlSpecResolver('assets/content/models-page/data.yaml'),
    },
  },
  {
    path: 'privacy-policy',
    component: ContentPage,
    resolve: {
      data: createYamlSpecResolver('assets/content/privacy-policy-page/data.yaml'),
    },
  },
  {
    path: 'resources',
    component: ContentPage,
    resolve: {
      data: createYamlSpecResolver('assets/content/resources-page/data.yaml'),
    },
  },
  {
    path: 'visualizations',
    component: ContentPage,
    resolve: {
      data: createYamlSpecResolver('assets/content/visualizations-page/data.yaml'),
    },
  },

  // Error pages
  {
    path: '500',
    component: ServerErrorPage,
    title: 'Server error',
    data: {
      reportIssueLink: 'https://github.com/wholepersonproject/wpp-ui/issues/new',
    },
  },
  {
    path: '**',
    component: NotFoundPage,
    title: 'Page not found',
  },
];
