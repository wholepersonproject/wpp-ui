import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { KgExplorerMetadataView } from '@atlasng/kg-explorer';
import { screen } from '@testing-library/angular';
import { Observable, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { appRoutes } from '../../app.routes';
import { FileDownloadService } from '../../file-download.service';
import { KgDataService } from '../kg-explorer-page/kg-data.service';
import { getKgFileName, getKgFileUrl, KG_GRAPH_FORMATS, KgDigitalObject } from '../kg-explorer-page/kg-digital-objects';

const URINARY_SYSTEM: KgDigitalObject = {
  id: 'https://kg.wholepersonphysiome.org/wpp/urinary-system',
  title: 'Urinary system',
  path: '/kg-explorer/wpp/urinary-system',
  url: 'https://purl.wholepersonphysiome.org/wpp/urinary-system',
  type: 'WPP table',
  typeId: 'wpp',
  organs: ['kidney'],
  organIris: {},
  organLabels: ['Kidney'],
  version: 'v0.20261028',
  versions: ['draft', 'v0.20261028'],
  lastUpdated: '2026-10-28',
};

const HEART_SCHEMA: KgDigitalObject = {
  ...URINARY_SYSTEM,
  id: 'https://kg.wholepersonphysiome.org/schema/heart',
  title: 'Heart schema',
  path: '/kg-explorer/schema/heart',
  url: 'https://purl.wholepersonphysiome.org/schema/heart',
  type: 'Schema',
  typeId: 'schema',
};

/** Stands in for the not found page */
@Component({ template: 'Not found' })
class NotFoundStub {}

/**
 * Opens the metadata page at a URL, using the app's metadata routes
 *
 * @param url URL to open
 * @param metadata$ Metadata returned for every digital object
 * @returns The harness, the router, the data service mock, and the metadata view
 */
async function setup(url: string, metadata$: Observable<unknown> = of(undefined)) {
  const metadataRoutes = appRoutes.filter((route) => route.path === 'kg-explorer/:type/:name');
  const dataService = { digitalObjects$: of([URINARY_SYSTEM, HEART_SCHEMA]), getMetadata: vi.fn(() => metadata$) };
  const fileDownload = { download: vi.fn(() => Promise.resolve()) };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([...metadataRoutes, { path: '404', component: NotFoundStub }], withComponentInputBinding()),
      { provide: KgDataService, useValue: dataService },
      { provide: FileDownloadService, useValue: fileDownload },
    ],
  });
  const harness = await RouterTestingHarness.create();
  await harness.navigateByUrl(url);
  const router = TestBed.inject(Router);

  /** Metadata view of the current page, found again after navigations */
  const metadataView = (): KgExplorerMetadataView =>
    harness.fixture.debugElement.query(By.directive(KgExplorerMetadataView)).componentInstance;

  return { harness, router, dataService, fileDownload, metadataView };
}

describe('KgMetadataPage', () => {
  it('shows the metadata of the digital object in the URL', async () => {
    const { dataService } = await setup('/kg-explorer/wpp/urinary-system/latest');

    expect(await screen.findAllByText('Urinary system')).not.toHaveLength(0);
    expect(dataService.getMetadata).toHaveBeenCalledWith(URINARY_SYSTEM);
  });

  it('shows the page when the metadata fails to load', async () => {
    await setup(
      '/kg-explorer/wpp/urinary-system/latest',
      throwError(() => new Error('offline')),
    );

    expect(await screen.findAllByText('Urinary system')).not.toHaveLength(0);
  });

  it('shows the not found page for an unknown digital object', async () => {
    await setup('/kg-explorer/wpp/unknown/latest');

    expect(await screen.findByText('Not found')).toBeInTheDocument();
  });

  it('opens the latest version when the URL names none', async () => {
    const { router, metadataView } = await setup('/kg-explorer/wpp/urinary-system');

    expect(router.url).toBe('/kg-explorer/wpp/urinary-system/latest');
    expect(metadataView().selectedVersion()?.label).toBe('v0.20261028');
  });

  it('selects the version in the URL case-insensitively', async () => {
    const { metadataView } = await setup('/kg-explorer/wpp/urinary-system/DRAFT');

    expect(metadataView().selectedVersion()?.label).toBe('draft');
  });

  it('selects no version when the URL names an unknown one', async () => {
    const { metadataView } = await setup('/kg-explorer/wpp/urinary-system/v9');

    expect(metadataView().selectedVersion()).toBeUndefined();
  });

  it('keeps the URL when the page opens', async () => {
    const { router } = await setup('/kg-explorer/wpp/urinary-system/latest');

    expect(router.url).toBe('/kg-explorer/wpp/urinary-system/latest');
  });

  it('replaces the URL with the selected version without reloading the metadata', async () => {
    const { harness, router, dataService, metadataView } = await setup('/kg-explorer/wpp/urinary-system/latest');
    const navigate = vi.spyOn(router, 'navigateByUrl');
    const draft = metadataView()
      .metadata()
      .versions?.find((version) => version.label === 'draft');

    metadataView().selectedVersion.set(draft);
    await harness.fixture.whenStable();

    expect(router.url).toBe('/kg-explorer/wpp/urinary-system/draft');
    expect(navigate).toHaveBeenCalledWith('/kg-explorer/wpp/urinary-system/draft', { replaceUrl: true });
    expect(dataService.getMetadata).toHaveBeenCalledTimes(1);
    expect(metadataView().selectedVersion()).toBe(draft);
  });

  it('reloads the metadata when another digital object opens', async () => {
    const { harness, dataService } = await setup('/kg-explorer/wpp/urinary-system/latest');

    await harness.navigateByUrl('/kg-explorer/schema/heart/latest');

    expect(dataService.getMetadata).toHaveBeenCalledTimes(2);
    expect(dataService.getMetadata).toHaveBeenLastCalledWith(HEART_SCHEMA);
    expect(await screen.findAllByText('Heart schema')).not.toHaveLength(0);
  });

  it('downloads a file of the chosen version', async () => {
    const { fileDownload, metadataView } = await setup('/kg-explorer/wpp/urinary-system/latest');
    const format = KG_GRAPH_FORMATS[0];

    metadataView().download.emit({ item: { label: 'draft', formats: [] }, format });

    expect(fileDownload.download).toHaveBeenCalledWith(
      getKgFileUrl(URINARY_SYSTEM, 'draft', format),
      getKgFileName(URINARY_SYSTEM, 'draft', format),
    );
  });
});
