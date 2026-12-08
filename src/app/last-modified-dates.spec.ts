import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { LastModifiedDates } from '@atlasng/design-system/content/last-modified';
import { describe, expect, it, vi } from 'vitest';
import { provideLastModifiedDates } from './last-modified-dates';

/** Starts the app initializers and returns the pending dates file request. */
function setup() {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), provideLastModifiedDates()],
  });
  const dates = TestBed.inject(LastModifiedDates);
  const request = TestBed.inject(HttpTestingController).expectOne('last-modified.json');
  return { dates, request };
}

describe('provideLastModifiedDates', () => {
  it('loads page dates from the generated file', async () => {
    const { dates, request } = setup();

    request.flush({ '/about': '2026-06-16' });

    await vi.waitFor(() => expect(dates.get('/about')).toEqual(new Date(2026, 5, 16)));
  });

  it('leaves pages without dates when the file is missing', async () => {
    const { dates, request } = setup();

    request.flush('Not found', { status: 404, statusText: 'Not Found' });
    // Lets the failed load settle, so an unhandled rejection would fail the test.
    await new Promise((resolve) => setTimeout(resolve));

    expect(dates.get('/about')).toBeUndefined();
  });
});
