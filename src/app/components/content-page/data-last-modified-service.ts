import { DOCUMENT } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';

/** Files a page loads data from */
export interface PageDataSources {
  /** CSV files loaded by tables */
  tableUrls: string[];
  /** Vega-Lite specs, whose `data` URLs are checked */
  visualizationUrls: string[];
}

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
 * Collects the URLs of every `data` source in a Vega or Vega-Lite spec, including those of layers and lookups.
 *
 * @param value Spec, or a part of one
 * @param urls Array the URLs are added to
 * @returns The URLs
 */
function collectSpecDataUrls(value: unknown, urls: string[] = []): string[] {
  if (Array.isArray(value)) {
    value.forEach((item) => collectSpecDataUrls(item, urls));
  } else if (isRecord(value)) {
    for (const [key, child] of Object.entries(value)) {
      if (key === 'data') {
        for (const source of [child].flat()) {
          if (isRecord(source) && typeof source['url'] === 'string') {
            urls.push(source['url']);
          }
        }
      }
      collectSpecDataUrls(child, urls);
    }
  }
  return urls;
}

/**
 * Checks whether a value is a plain object.
 *
 * @param value Value to check
 * @returns Whether the value is a non-null, non-array object
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Finds when the external data behind a page's tables and charts last changed, from the files'
 * `Last-Modified` headers.
 *
 * Data releases update those files without a commit or deploy, so the page's Git date alone can be older
 * than the data it shows. Files on the site's own origin are skipped: their headers give the deploy time,
 * and the page's Git date already covers them.
 *
 * TODO: Replace with AtlasNG once `ang-last-modified` supports data file dates (cns-iu/AtlasNG#640).
 */
@Service()
export class DataLastModifiedService {
  private readonly http = inject(HttpClient);
  private readonly document = inject(DOCUMENT);

  /**
   * Gets the latest `Last-Modified` date of a page's external data files.
   *
   * @param sources Files the page loads data from
   * @returns The latest date, or `undefined` when no file has one. Never rejects: files that can't be
   * loaded are skipped.
   */
  async getLatest({ tableUrls, visualizationUrls }: PageDataSources): Promise<Date | undefined> {
    const specDataUrls = await Promise.all(visualizationUrls.map((url) => this.getSpecDataUrls(url)));
    const externalUrls = [...tableUrls, ...specDataUrls.flat()]
      .map((url) => this.toExternalUrl(url))
      .filter((url) => url !== undefined);
    const dates = await Promise.all([...new Set(externalUrls)].map((url) => this.getLastModified(url)));
    return latestDate(dates);
  }

  /**
   * Loads a Vega-Lite spec and lists the URLs of its data sources.
   *
   * @param specUrl URL of the spec
   * @returns The data URLs, or none when the spec can't be loaded
   */
  private async getSpecDataUrls(specUrl: string): Promise<string[]> {
    try {
      return collectSpecDataUrls(await firstValueFrom(this.http.get<unknown>(specUrl)));
    } catch {
      return [];
    }
  }

  /**
   * Resolves a URL against the document and keeps it only when it's on another origin.
   *
   * @param url Absolute or relative URL
   * @returns The absolute URL, or `undefined` when it's invalid or on the site's own origin
   */
  private toExternalUrl(url: string): string | undefined {
    try {
      const resolved = new URL(url, this.document.baseURI);
      return resolved.origin === this.document.location.origin ? undefined : resolved.href;
    } catch {
      return undefined;
    }
  }

  /**
   * Reads a file's `Last-Modified` header with a `HEAD` request.
   *
   * @param url Absolute URL of the file
   * @returns The date, or `undefined` when the request fails or the header is missing or invalid
   */
  private async getLastModified(url: string): Promise<Date | undefined> {
    try {
      const response = await firstValueFrom(this.http.head(url, { observe: 'response' }));
      const header = response.headers.get('Last-Modified');
      const date = header ? new Date(header) : undefined;
      return date && !Number.isNaN(date.getTime()) ? date : undefined;
    } catch {
      return undefined;
    }
  }
}
