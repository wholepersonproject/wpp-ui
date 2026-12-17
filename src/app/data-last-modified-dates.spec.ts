import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { dataLastModifiedInterceptor, DataLastModifiedDates, latestDate } from './data-last-modified-dates';

const dataUrl = 'https://cdn.example.org/data.csv';
const lastModified = 'Mon, 01 Dec 2025 12:00:00 GMT';

/** Opens a page and returns what the tests need to load files from it. */
async function setup(pageUrl = '/data') {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([dataLastModifiedInterceptor])),
      provideHttpClientTesting(),
      provideRouter([
        { path: 'data', children: [] },
        { path: 'about', children: [] },
      ]),
    ],
  });
  const router = TestBed.inject(Router);
  await router.navigateByUrl(pageUrl);
  return {
    router,
    http: TestBed.inject(HttpClient),
    httpTesting: TestBed.inject(HttpTestingController),
    dates: TestBed.inject(DataLastModifiedDates),
  };
}

describe('latestDate', () => {
  it('returns the latest date and skips missing ones', () => {
    expect(latestDate([new Date(2025, 0, 1), undefined, new Date(2025, 5, 1)])).toEqual(new Date(2025, 5, 1));
  });

  it('returns undefined when every date is missing', () => {
    expect(latestDate([undefined])).toBeUndefined();
  });
});

describe('DataLastModifiedDates', () => {
  it("keeps each page's latest date and ignores the query and fragment", () => {
    const dates = TestBed.inject(DataLastModifiedDates);

    dates.record('/data?tab=1', new Date(2025, 5, 1));
    dates.record('/data#overview', new Date(2025, 0, 1));

    expect(dates.get('/data')).toEqual(new Date(2025, 5, 1));
    expect(dates.get('/about')).toBeUndefined();
  });
});

describe('dataLastModifiedInterceptor', () => {
  it('records the date of an external file under the page that requested it', async () => {
    const { router, http, httpTesting, dates } = await setup('/data#overview');

    http.get(dataUrl, { responseType: 'text' }).subscribe();
    await router.navigateByUrl('/about');
    httpTesting.expectOne(dataUrl).flush('a,b', { headers: { 'Last-Modified': lastModified } });

    expect(dates.get('/data')).toEqual(new Date(lastModified));
    expect(dates.get('/about')).toBeUndefined();
  });

  it('skips files on the site origin and requests other than GET', async () => {
    const { http, httpTesting, dates } = await setup();

    http.get('assets/data.csv', { responseType: 'text' }).subscribe();
    http.post(dataUrl, {}).subscribe();
    httpTesting.expectOne('assets/data.csv').flush('a,b', { headers: { 'Last-Modified': lastModified } });
    httpTesting.expectOne({ method: 'POST', url: dataUrl }).flush({}, { headers: { 'Last-Modified': lastModified } });

    expect(dates.get('/data')).toBeUndefined();
  });

  it('skips responses without a valid Last-Modified header', async () => {
    const { http, httpTesting, dates } = await setup();

    http.get(dataUrl, { responseType: 'text' }).subscribe();
    http.get(`${dataUrl}?v=2`, { responseType: 'text' }).subscribe();
    httpTesting.expectOne(dataUrl).flush('a,b');
    httpTesting.expectOne(`${dataUrl}?v=2`).flush('a,b', { headers: { 'Last-Modified': 'not a date' } });

    expect(dates.get('/data')).toBeUndefined();
  });
});
