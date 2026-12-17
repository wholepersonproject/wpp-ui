import { DOCUMENT } from '@angular/common';
import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject, Service, signal } from '@angular/core';
import { Router } from '@angular/router';
import { tap } from 'rxjs';

/**
 * Gets the latest of several dates.
 *
 * @param dates Dates, some of which may be missing
 * @returns The latest date, or `undefined` when every date is missing
 */
export function latestDate(dates: (Date | undefined)[]): Date | undefined {
  let latest: Date | undefined;
  for (const date of dates) {
    if (date && (!latest || date > latest)) {
      latest = date;
    }
  }
  return latest;
}

/**
 * Drops the query and fragment of a router URL, so that every URL of a page shares its dates.
 *
 * @param url Router URL, for example `/data#overview`
 * @returns The page's route, for example `/data`
 */
function toRoute(url: string): string {
  return url.split(/[?#]/, 1)[0];
}

/**
 * When the external data files each page loaded last changed, from their `Last-Modified` headers.
 *
 * Data releases update those files without a commit or deploy, so a page's Git date alone can be older
 * than the data it shows. {@link dataLastModifiedInterceptor} records the dates as the files load.
 *
 * TODO: Replace with AtlasNG once `ang-last-modified` supports data file dates (cns-iu/AtlasNG#640).
 */
@Service()
export class DataLastModifiedDates {
  /** Latest date of each route's data files. Replaced on every change so that readers are notified. */
  private readonly dates = signal(new Map<string, Date>());

  /**
   * Gets when the data files a page loaded last changed.
   *
   * @param url Router URL of the page
   * @returns The latest date, or `undefined` when no file the page loaded had one
   */
  get(url: string): Date | undefined {
    return this.dates().get(toRoute(url));
  }

  /**
   * Records the date of a data file a page loaded, keeping the page's latest date.
   *
   * @param url Router URL of the page
   * @param date The file's `Last-Modified` date
   */
  record(url: string, date: Date): void {
    const route = toRoute(url);
    const previous = this.dates().get(route);
    if (!previous || date > previous) {
      this.dates.update((dates) => new Map(dates).set(route, date));
    }
  }
}

/**
 * Records the `Last-Modified` dates of external files loaded with `GET` under the page that requested them.
 *
 * Files on the site's own origin are skipped: their headers give the deploy time, and the page's Git date
 * already covers them.
 *
 * @param req The outgoing request
 * @param next The next handler
 * @returns The response events, unchanged
 */
export const dataLastModifiedInterceptor: HttpInterceptorFn = (req, next) => {
  const document = inject(DOCUMENT);
  if (req.method !== 'GET' || URL.parse(req.url, document.baseURI)?.origin === document.location.origin) {
    return next(req);
  }

  const dates = inject(DataLastModifiedDates);
  const pageUrl = inject(Router).url;
  return next(req).pipe(
    tap((event) => {
      if (event instanceof HttpResponse) {
        const date = new Date(event.headers.get('Last-Modified') ?? '');
        if (!Number.isNaN(date.getTime())) {
          dates.record(pageUrl, date);
        }
      }
    }),
  );
};
