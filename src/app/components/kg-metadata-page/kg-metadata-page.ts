import { Component, computed, effect, inject, input, linkedSignal, untracked } from '@angular/core';
import { RedirectCommand, ResolveFn, Router } from '@angular/router';
import type { BreadcrumbItem } from '@atlasng/design-system/buttons/breadcrumbs';
import type { VersionDownload } from '@atlasng/design-system/version-control';
import { KgExplorerMetadata, KgExplorerMetadataView } from '@atlasng/kg-explorer';
import { catchError, map, of, switchMap } from 'rxjs';
import { FileDownloadService } from '../../file-download.service';
import { KgDataService } from '../kg-explorer-page/kg-data.service';
import { getKgFileName, getKgFileUrl, KgDigitalObject, KgFileFormat } from '../kg-explorer-page/kg-digital-objects';
import { buildKgMetadata } from '../kg-explorer-page/kg-metadata';

/** Data resolved for a digital object's metadata page */
export interface KgMetadataPageData {
  /** Digital object from the listing */
  item: KgDigitalObject;
  /** Page content built from the digital object's metadata */
  metadata: KgExplorerMetadata<KgFileFormat>;
}

/**
 * Resolves the digital object at `kg-explorer/:type/:name/:version` and its latest metadata.
 * Unknown digital objects show the not found page.
 */
export const kgMetadataResolver: ResolveFn<KgMetadataPageData> = (route) => {
  const service = inject(KgDataService);
  const router = inject(Router);
  const path = `/kg-explorer/${route.paramMap.get('type')}/${route.paramMap.get('name')}`;

  return service.digitalObjects$.pipe(
    switchMap((items) => {
      const item = items.find((candidate) => candidate.path === path);
      if (!item) {
        return of(new RedirectCommand(router.parseUrl('/404'), { skipLocationChange: true }));
      }
      return service.getMetadata(item).pipe(
        catchError(() => of(undefined)),
        map((value) => ({ item, metadata: buildKgMetadata(item, value) })),
      );
    }),
  );
};

/** Metadata page of a knowledge graph digital object */
@Component({
  selector: 'wpp-kg-metadata-page',
  imports: [KgExplorerMetadataView],
  templateUrl: './kg-metadata-page.html',
})
export class KgMetadataPage {
  /** Digital object and metadata resolved by the route */
  readonly data = input.required<KgMetadataPageData>();

  /** Version from the route, `latest` when the URL names none */
  readonly version = input.required<string>();

  /**
   * Version shown by the metadata view, read from the route (case-insensitively) and changed by the version
   * selector. `undefined` when the digital object has no version with that label.
   */
  protected readonly selectedVersion = linkedSignal({
    source: () => ({ version: this.version().toLowerCase(), data: this.data() }),
    computation: ({ version, data }) => {
      if (version === 'latest') {
        return data.metadata.versions?.[0];
      }

      return data.metadata.versions?.find((v) => v.label.toLowerCase() === version);
    },
  });

  /** Saves the digital object's files */
  private readonly fileDownload = inject(FileDownloadService);

  /** Home / Knowledge Graph Explorer / [title] */
  readonly breadcrumbs = computed<BreadcrumbItem[]>(() => [
    { name: 'Home', command: '/' },
    { name: 'Knowledge Graph Explorer', command: '/kg-explorer' },
    { name: this.data().metadata.title },
  ]);

  /**
   * Writes the selected version to the URL, replacing the current history entry. The route reuses the resolved data
   * when only the version changes, so this doesn't refetch the metadata.
   */
  constructor() {
    const router = inject(Router);
    let isFirstChange = true;
    effect(() => {
      const version = this.selectedVersion();

      if (isFirstChange || !version) {
        isFirstChange = false;
        return;
      }

      const { path } = untracked(this.data).item;
      const url = `${path}/${version.label}`;
      router.navigateByUrl(url, { replaceUrl: true });
    });
  }

  /** Saves a file of the digital object in the chosen version */
  download({ item, format }: VersionDownload<KgFileFormat>): void {
    const digitalObject = this.data().item;
    void this.fileDownload.download(
      getKgFileUrl(digitalObject, item.label, format),
      getKgFileName(digitalObject, item.label, format),
    );
  }
}
