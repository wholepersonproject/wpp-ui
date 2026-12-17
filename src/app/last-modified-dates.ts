import { EnvironmentProviders, inject, provideAppInitializer } from '@angular/core';
import { LastModifiedDates } from '@atlasng/design-system/content/last-modified';

/** Dates file written by the `last-modified-dates` target, relative to the document base URL. */
const LAST_MODIFIED_DATES_URL = 'last-modified.json';

/**
 * Loads the page dates shown by `ang-last-modified` when the app starts.
 *
 * Startup doesn't wait for the file. When it can't be loaded, pages show no date.
 *
 * @returns Providers that start loading the dates.
 */
export function provideLastModifiedDates(): EnvironmentProviders {
  return provideAppInitializer(() => {
    inject(LastModifiedDates)
      .loadFromUrl(LAST_MODIFIED_DATES_URL)
      .catch(() => undefined);
  });
}
