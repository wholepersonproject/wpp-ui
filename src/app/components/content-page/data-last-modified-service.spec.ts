import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { DataLastModifiedService, latestDate } from './data-last-modified-service';

const CDN = 'https://cdn.example.org';

/** Lets pending promises settle so that follow-up requests are sent. */
function settle(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve));
}

function setup() {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  return { service: TestBed.inject(DataLastModifiedService), httpTesting: TestBed.inject(HttpTestingController) };
}

describe('DataLastModifiedService', () => {
  it('returns the latest Last-Modified date of table and chart data files', async () => {
    const { service, httpTesting } = setup();
    const result = service.getLatest({
      tableUrls: [`${CDN}/table.csv`],
      visualizationUrls: ['assets/chart.vl.json'],
    });

    httpTesting.expectOne('assets/chart.vl.json').flush({
      data: { url: `${CDN}/chart.csv` },
      transform: [{ lookup: 'id', from: { data: { url: `${CDN}/lookup.csv` }, key: 'id' } }],
    });
    await settle();
    httpTesting
      .expectOne({ method: 'HEAD', url: `${CDN}/table.csv` })
      .flush(null, { headers: { 'Last-Modified': 'Tue, 01 Dec 2026 15:55:50 GMT' } });
    httpTesting
      .expectOne({ method: 'HEAD', url: `${CDN}/chart.csv` })
      .flush(null, { headers: { 'Last-Modified': 'Wed, 02 Dec 2026 09:00:00 GMT' } });
    httpTesting
      .expectOne({ method: 'HEAD', url: `${CDN}/lookup.csv` })
      .flush(null, { headers: { 'Last-Modified': 'Mon, 30 Nov 2026 12:00:00 GMT' } });

    await expect(result).resolves.toEqual(new Date('2026-12-02T09:00:00Z'));
    httpTesting.verify();
  });

  it('skips same-origin, invalid, unreachable, and undated files', async () => {
    const { service, httpTesting } = setup();
    const result = service.getLatest({
      tableUrls: [
        'assets/local.csv',
        'https://[invalid',
        `${CDN}/missing.csv`,
        `${CDN}/undated.csv`,
        `${CDN}/invalid.csv`,
      ],
      visualizationUrls: ['assets/missing.vl.json'],
    });

    httpTesting.expectOne('assets/missing.vl.json').flush('Not found', { status: 404, statusText: 'Not Found' });
    await settle();
    httpTesting
      .expectOne({ method: 'HEAD', url: `${CDN}/missing.csv` })
      .flush(null, { status: 404, statusText: 'Not Found' });
    httpTesting.expectOne({ method: 'HEAD', url: `${CDN}/undated.csv` }).flush(null);
    httpTesting
      .expectOne({ method: 'HEAD', url: `${CDN}/invalid.csv` })
      .flush(null, { headers: { 'Last-Modified': 'not a date' } });

    await expect(result).resolves.toBeUndefined();
    httpTesting.verify();
  });
});

describe('latestDate', () => {
  it('returns the latest date and ignores missing ones', () => {
    const october = new Date(2026, 9, 21);
    const december = new Date(2026, 11, 1);

    expect(latestDate([undefined, december, october])).toBe(december);
    expect(latestDate([undefined])).toBeUndefined();
  });
});
