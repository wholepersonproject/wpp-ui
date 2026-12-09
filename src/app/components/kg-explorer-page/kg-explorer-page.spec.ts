import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { screen } from '@testing-library/angular';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { FileDownloadService } from '../../file-download.service';
import { KgDataService } from './kg-data.service';
import { KgExplorerPage } from './kg-explorer-page';
import { KgExplorerItem } from './kg-terms';

const URINARY_SYSTEM: KgExplorerItem = {
  id: 'https://kg.wholepersonphysiome.org/wpp/urinary-system',
  title: 'Urinary system',
  path: '/kg-explorer/wpp/urinary-system',
  url: 'https://purl.wholepersonphysiome.org/wpp/urinary-system',
  type: 'WPP table',
  typeId: 'wpp',
  organs: ['kidney'],
  organLabels: ['Kidney'],
  version: 'v0.20261028',
  versions: ['v0.20261028'],
  lastUpdated: '2026-10-28',
  anatomicalStructures: ['renal cortex'],
  cellTypes: ['podocyte'],
  biomarkers: ['NPHS1'],
};

const HEART_SCHEMA: KgExplorerItem = {
  ...URINARY_SYSTEM,
  id: 'https://kg.wholepersonphysiome.org/schema/heart',
  title: 'Heart schema',
  path: '/kg-explorer/schema/heart',
  url: 'https://purl.wholepersonphysiome.org/schema/heart',
  type: 'Schema',
  typeId: 'schema',
  organs: ['heart'],
  organLabels: ['Heart'],
  anatomicalStructures: ['left ventricle'],
  cellTypes: ['cardiomyocyte'],
  biomarkers: ['TNNT2'],
};

/**
 * Opens the explorer page at a URL, with both digital objects resolved
 *
 * @param url URL to open, with its query parameters
 * @returns The page and the router
 */
async function setup(url: string) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter(
        [{ path: 'kg-explorer', component: KgExplorerPage, resolve: { data: () => [URINARY_SYSTEM, HEART_SCHEMA] } }],
        withComponentInputBinding(),
      ),
      { provide: KgDataService, useValue: { files$: of(new Map()) } },
      { provide: FileDownloadService, useValue: { download: () => Promise.resolve() } },
    ],
  });
  const harness = await RouterTestingHarness.create();
  const page = await harness.navigateByUrl(url, KgExplorerPage);
  return { harness, page, router: TestBed.inject(Router) };
}

/**
 * Query parameters of the router's current URL
 *
 * @param router Router to read
 */
function currentQueryParams(router: Router) {
  return router.parseUrl(router.url).queryParams;
}

describe('KgExplorerPage', () => {
  it('reads the filter selections from the query parameters', async () => {
    const { page } = await setup('/kg-explorer?do=wpp&organ=kidney&organ=heart&ct=podocyte');

    expect(page.filterSelections()).toEqual({
      type: [{ label: 'WPP table' }],
      organs: [{ label: 'kidney' }, { label: 'heart' }],
      cellTypes: [{ label: 'podocyte' }],
    });
  });

  it('keeps a type id without a digital object as its label', async () => {
    const { page } = await setup('/kg-explorer?do=unknown');

    expect(page.filterSelections()).toEqual({ type: [{ label: 'unknown' }] });
  });

  it('has no filter selections without filter query parameters', async () => {
    const { page } = await setup('/kg-explorer?q=kidney');

    expect(page.filterSelections()).toEqual({});
  });

  it('shows only the digital objects matching the query parameters', async () => {
    await setup('/kg-explorer?do=schema');

    expect(await screen.findByRole('link', { name: 'Heart schema' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Urinary system' })).not.toBeInTheDocument();
  });

  it('writes the filter selections to the query parameters and keeps the others', async () => {
    const { harness, page, router } = await setup('/kg-explorer?organ=kidney&q=kidney');

    page.updateFilterSelections({
      type: [{ label: 'WPP table' }, { label: 'Schema' }],
      biomarkerTypes: [{ label: 'NPHS1' }],
    });
    await harness.fixture.whenStable();

    expect(currentQueryParams(router)).toEqual({ q: 'kidney', do: ['wpp', 'schema'], bm: 'NPHS1' });
  });

  it('writes a type label without a digital object as it is', async () => {
    const { harness, page, router } = await setup('/kg-explorer');

    page.updateFilterSelections({ type: [{ label: 'Unknown' }] });
    await harness.fixture.whenStable();

    expect(currentQueryParams(router)).toEqual({ do: 'Unknown' });
  });

  it('removes the filter query parameters when the selections are cleared', async () => {
    const { harness, page, router } = await setup('/kg-explorer?do=wpp&as=renal%20cortex');

    page.updateFilterSelections({});
    await harness.fixture.whenStable();

    expect(currentQueryParams(router)).toEqual({});
    expect(page.filterSelections()).toEqual({});
  });
});
