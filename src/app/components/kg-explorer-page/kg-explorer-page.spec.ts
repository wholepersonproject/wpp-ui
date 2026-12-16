import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { screen } from '@testing-library/angular';
import { KgExplorerFilterSelections, KgExplorerTableView } from '@atlasng/kg-explorer';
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
  organIris: { kidney: 'http://purl.obolibrary.org/obo/UBERON_0002113' },
  organLabels: ['Kidney'],
  version: 'v0.20261028',
  versions: ['v0.20261028'],
  lastUpdated: '2026-10-28',
  anatomicalStructures: ['renal cortex'],
  cellTypes: ['podocyte'],
  biomarkers: ['NPHS1'],
  termIris: {
    'renal cortex': 'http://purl.obolibrary.org/obo/UBERON_0001225',
    podocyte: 'http://purl.obolibrary.org/obo/CL_0000653',
    NPHS1: 'http://identifiers.org/hgnc/7908',
  },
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
  organIris: { heart: 'http://purl.obolibrary.org/obo/UBERON_0000948' },
  organLabels: ['Heart'],
  anatomicalStructures: ['left ventricle'],
  cellTypes: ['cardiac muscle cell, ventricular'],
  biomarkers: ['TNNT2'],
  termIris: { 'left ventricle': 'http://purl.obolibrary.org/obo/UBERON_0002084' },
};

/**
 * Opens the explorer page at a URL, with both digital objects resolved
 *
 * @param url URL to open, with its query parameters
 * @returns The harness, the router, and the table view showing the filter selections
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
  await harness.navigateByUrl(url, KgExplorerPage);
  const tableView: KgExplorerTableView = harness.fixture.debugElement.query(
    By.directive(KgExplorerTableView),
  ).componentInstance;
  return { harness, tableView, router: TestBed.inject(Router) };
}

/**
 * Changes the filter selections as the table view's filter menus do, then waits for the URL to update
 *
 * @param context Result of {@link setup}
 * @param selections New filter selections
 */
async function selectFilters(
  { harness, tableView }: Awaited<ReturnType<typeof setup>>,
  selections: KgExplorerFilterSelections,
) {
  tableView.filterSelections.set(selections);
  await harness.fixture.whenStable();
}

/**
 * Query parameters of the router's current URL
 *
 * @param router Router to read
 */
function currentQueryParams(router: Router) {
  return router.parseUrl(router.url).queryParams;
}

/** Filter selections without any selected option */
const NO_SELECTIONS: KgExplorerFilterSelections = {
  type: [],
  organs: [],
  anatomicalStructures: [],
  cellTypes: [],
  biomarkerTypes: [],
};

describe('KgExplorerPage', () => {
  it('reads the filter selections from repeated query parameters', async () => {
    const { tableView } = await setup('/kg-explorer?do-type=wpp&organ=kidney&organ=heart&ct=podocyte');

    expect(tableView.filterSelections()).toEqual({
      ...NO_SELECTIONS,
      type: [{ label: 'WPP table' }],
      organs: [{ label: 'kidney' }, { label: 'heart' }],
      cellTypes: [{ label: 'podocyte' }],
    });
  });

  it('matches digital object types by id and other options by label, case-insensitively', async () => {
    const { tableView } = await setup('/kg-explorer?do-type=SCHEMA&do-type=Wpp&bm=nphs1');

    expect(tableView.filterSelections()).toEqual({
      ...NO_SELECTIONS,
      type: [{ label: 'Schema' }, { label: 'WPP table' }],
      biomarkerTypes: [{ label: 'NPHS1' }],
    });
  });

  it('does not match digital object types by label', async () => {
    const { tableView } = await setup('/kg-explorer?do-type=WPP%20table');

    expect(tableView.filterSelections()).toEqual(NO_SELECTIONS);
  });

  it('matches the query parameters to the option IRIs and CURIEs case-insensitively', async () => {
    const { tableView } = await setup(
      '/kg-explorer?organ=uberon:0000948&as=UBERON:0001225&ct=http://purl.obolibrary.org/obo/CL_0000653&bm=http://identifiers.org/hgnc/7908',
    );

    expect(tableView.filterSelections()).toEqual({
      ...NO_SELECTIONS,
      organs: [{ label: 'heart' }],
      anatomicalStructures: [{ label: 'renal cortex' }],
      cellTypes: [{ label: 'podocyte' }],
      biomarkerTypes: [{ label: 'NPHS1' }],
    });
  });

  it('ignores query parameter values without a matching option', async () => {
    const { tableView } = await setup('/kg-explorer?do-type=unknown&organ=kidney&organ=lung');

    expect(tableView.filterSelections()).toEqual({ ...NO_SELECTIONS, organs: [{ label: 'kidney' }] });
  });

  it('has no filter selections without filter query parameters', async () => {
    const { tableView } = await setup('/kg-explorer?q=kidney');

    expect(tableView.filterSelections()).toEqual(NO_SELECTIONS);
  });

  it('shows only the digital objects matching the query parameters', async () => {
    await setup('/kg-explorer?do-type=schema');

    expect(await screen.findByRole('link', { name: 'Heart schema' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Urinary system' })).not.toBeInTheDocument();
  });

  it('writes type ids, CURIEs, and IRIs without a CURIE prefix to the query parameters and keeps the others', async () => {
    const context = await setup('/kg-explorer?organ=kidney&q=kidney');

    await selectFilters(context, {
      type: [{ label: 'Schema' }],
      organs: [{ label: 'kidney' }, { label: 'heart' }],
      biomarkerTypes: [{ label: 'NPHS1' }],
    });

    expect(currentQueryParams(context.router)).toEqual({
      q: 'kidney',
      'do-type': 'schema',
      organ: ['UBERON:0002113', 'UBERON:0000948'],
      bm: 'http://identifiers.org/hgnc/7908',
    });
  });

  it('writes labels for options without an IRI', async () => {
    const context = await setup('/kg-explorer');

    await selectFilters(context, {
      anatomicalStructures: [{ label: 'renal cortex' }],
      cellTypes: [{ label: 'podocyte' }, { label: 'cardiac muscle cell, ventricular' }],
    });

    expect(currentQueryParams(context.router)).toEqual({
      as: 'UBERON:0001225',
      ct: ['CL:0000653', 'cardiac muscle cell, ventricular'],
    });
  });

  it('keeps a label with a comma as one query parameter value', async () => {
    const { tableView } = await setup('/kg-explorer?ct=cardiac%20muscle%20cell,%20ventricular');

    expect(tableView.filterSelections()).toEqual({
      ...NO_SELECTIONS,
      cellTypes: [{ label: 'cardiac muscle cell, ventricular' }],
    });
  });

  it('reads back the labels it writes, including spaces and commas', async () => {
    const context = await setup('/kg-explorer');
    const selections = {
      ...NO_SELECTIONS,
      type: [{ label: 'WPP table' }],
      cellTypes: [{ label: 'cardiac muscle cell, ventricular' }],
    };

    await selectFilters(context, selections);
    TestBed.resetTestingModule();
    const { tableView } = await setup(context.router.url);

    expect(tableView.filterSelections()).toEqual(selections);
  });

  it('removes the filter query parameters when the selections are cleared', async () => {
    const context = await setup('/kg-explorer?do-type=wpp&as=renal%20cortex&q=kidney');

    await selectFilters(context, {});

    expect(currentQueryParams(context.router)).toEqual({ q: 'kidney' });
    expect(context.tableView.filterSelections()).toEqual(NO_SELECTIONS);
  });
});
