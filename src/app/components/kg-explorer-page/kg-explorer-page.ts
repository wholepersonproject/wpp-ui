import { Component, computed, DestroyRef, inject, input, signal, ViewEncapsulation } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Params, Router } from '@angular/router';
import type { SortPropDir } from '@atlasng/design-system/table';
import {
  KgExplorerDownloadCellDefinition,
  KgExplorerDownloadHeaderCellDefinition,
  KgExplorerFilter,
  KgExplorerFilterSelections,
  kgExplorerChipColumn,
  kgExplorerDateColumn,
  kgExplorerLinkColumn,
  kgExplorerNumberColumn,
  kgExplorerTextColumn,
  KgExplorerTableView,
  KgExplorerTableViewConfig,
} from '@atlasng/kg-explorer';
import { FileDownloadService } from '../../file-download.service';
import { SiteFooter } from '../site-footer/site-footer';
import { KgDataService } from './kg-data.service';
import { getKgFileName, getKgFileUrl, KG_GRAPH_FORMATS, KgFileFormat } from './kg-digital-objects';
import { KG_EXPLORER_FILTERS_DOCK_BREAKPOINT, KgExplorerFiltersService } from './kg-explorer-filters.service';
import { KgExplorerItem } from './kg-terms';

/**
 * Sizes a column between a minimum and maximum width. Columns grow from their minimum and share the
 * table's remaining width, each stopping at its maximum.
 *
 * @param minWidth Minimum width in pixels
 * @param maxWidth Maximum width in pixels
 * @returns Column overrides
 */
function specWidth(minWidth: number, maxWidth: number) {
  return { fitContent: false, minWidth, maxWidth, flexGrow: 1 };
}

/** Filter menu definitions, with the titles of their full-screen dialogs below 960px */
const FILTERS: KgExplorerFilter<KgExplorerItem>[] = [
  { id: 'type', label: 'Digital object types', dialogTitle: 'Digital object type filters', field: 'type' },
  { id: 'organs', label: 'Organs', dialogTitle: 'Organ filters', field: 'organs' },
  {
    id: 'anatomicalStructures',
    label: 'Anatomical structures',
    dialogTitle: 'Anatomical structure filters',
    field: 'anatomicalStructures',
  },
  { id: 'cellTypes', label: 'Cell types', dialogTitle: 'Cell type filters', field: 'cellTypes' },
  { id: 'biomarkerTypes', label: 'Biomarker types', dialogTitle: 'Biomarker filters', field: 'biomarkers' },
];

/**
 * Query parameter of each filter, keyed by filter id. `do` matches the `kg-explorer/:doType` redirect and holds
 * published type ids such as `wpp`; the other parameters hold option labels. Repeat a parameter to select several
 * options, e.g. `/kg-explorer?do=wpp&organ=kidney&organ=heart`.
 */
const FILTER_QUERY_PARAMS: Record<string, string> = {
  type: 'do',
  organs: 'organ',
  anatomicalStructures: 'as',
  cellTypes: 'ct',
  biomarkerTypes: 'bm',
};

/**
 * Knowledge graph explorer table view of the WPP digital objects. The filter selections live in the query
 * parameters (see {@link FILTER_QUERY_PARAMS}), so filtered views can be linked and survive a reload.
 */
@Component({
  selector: 'wpp-kg-explorer-page',
  imports: [KgExplorerTableView, SiteFooter],
  templateUrl: './kg-explorer-page.html',
  styleUrl: './kg-explorer-page.scss',
  encapsulation: ViewEncapsulation.None,
})
export class KgExplorerPage {
  /** Filter menu state, toggled from the app header */
  protected readonly filtersMenu = inject(KgExplorerFiltersService);

  /** Saves the digital objects' files */
  private readonly fileDownload = inject(FileDownloadService);

  /** Writes the filter selections to the query parameters */
  private readonly router = inject(Router);

  /** Route whose query parameters hold the filter selections */
  private readonly route = inject(ActivatedRoute);

  /** Current query parameters */
  private readonly queryParams = toSignal(this.route.queryParamMap, { requireSync: true });

  /** Files of each digital object by IRI, loaded after the table renders */
  private readonly files = toSignal(inject(KgDataService).files$);

  /** Digital objects with their terms, resolved by the route */
  readonly data = input.required<KgExplorerItem[]>();

  /**
   * Table columns, created once so cell templates stay cached. Text columns grow to the design's maximum widths,
   * and their minimums keep each header to two lines at most. Number and date columns hug their widest cell, and their
   * headers wrap to that width. The minimums fit the table beside the docked filter drawer on 1366px screens.
   * The download column lists the graph formats until each digital object's files load.
   */
  readonly columns = [
    {
      name: 'Download',
      prop: '$$download',
      width: 40,
      flexGrow: 0,
      sortable: false,
      headerTemplate: KgExplorerDownloadHeaderCellDefinition,
      cellTemplate: KgExplorerDownloadCellDefinition,
      cellConfig: {
        labelProp: 'title',
        formats: (row: KgExplorerItem) => this.files()?.get(row.id) ?? KG_GRAPH_FORMATS,
        download: (row: KgExplorerItem, format: KgFileFormat) => this.download(row, format),
      },
    },
    kgExplorerLinkColumn<KgExplorerItem>(
      'Digital object',
      'path',
      { labelProp: 'title' },
      {
        ...specWidth(160, 336),
        cellClass: 'balanced-cell',
      },
    ),
    kgExplorerTextColumn<KgExplorerItem>('Digital object types', 'type', specWidth(136, 192)),
    kgExplorerChipColumn<KgExplorerItem>('Organs', 'organLabels', specWidth(272, 500)),
    kgExplorerNumberColumn<KgExplorerItem>('#Cell types', 'cellCount'),
    kgExplorerNumberColumn<KgExplorerItem>('#Biomarker types', 'biomarkerCount'),
    kgExplorerDateColumn<KgExplorerItem>('Last published', 'lastUpdated'),
  ];

  /** Column sorts, sorted by digital object title by default */
  readonly sorts = signal<SortPropDir[]>([{ prop: 'path', dir: 'asc' }]);

  /** Filter menu definitions */
  readonly filters: KgExplorerFilter<KgExplorerItem>[] = FILTERS;

  /**
   * Filter selections read from the query parameters, passed to the table view. Type ids are converted to their
   * labels; ids without a digital object are kept as labels and match no rows.
   */
  readonly filterSelections = computed<KgExplorerFilterSelections>(() => {
    const params = this.queryParams();
    const selections: KgExplorerFilterSelections = {};
    for (const { id } of FILTERS) {
      const values = params.getAll(FILTER_QUERY_PARAMS[id]);
      if (values.length > 0) {
        selections[id] = values.map((value) => ({
          label: id === 'type' ? (this.data().find((t) => t.typeId === value)?.type ?? value) : value,
        }));
      }
    }
    return selections;
  });

  /** Table view configuration */
  readonly config: KgExplorerTableViewConfig<KgExplorerItem, KgFileFormat> = {
    searchSuggestionField: 'title',
    filtersDockBreakpoint: KG_EXPLORER_FILTERS_DOCK_BREAKPOINT,
    filterOptions: {
      breadcrumbs: [{ name: 'Home', command: '/' }, { name: 'Knowledge Graph Explorer' }],
    },
  };

  /**
   * Shows the header's filter toggle while the table view is displayed. The table view opens the filter menu when it
   * starts docked, so the menu starts closed and an overlay menu left open doesn't return with the page.
   */
  constructor() {
    this.filtersMenu.available.set(true);
    inject(DestroyRef).onDestroy(() => {
      this.filtersMenu.available.set(false);
      this.filtersMenu.open.set(false);
    });
  }

  /**
   * Writes the filter selections to the query parameters when the user changes them in the table view, which then
   * updates {@link filterSelections}. Type labels are converted back to their ids, filters without a selection are
   * removed from the URL, and other query parameters are kept. Replaces the current history entry so that changing
   * filters doesn't fill the back button's history.
   *
   * @param selections Selected options of each filter, keyed by filter id
   */
  updateFilterSelections(selections: KgExplorerFilterSelections): void {
    const queryParams: Params = {};
    for (const { id } of FILTERS) {
      const labels = (selections[id] ?? []).map((option) => option.label);
      const values =
        id === 'type' ? labels.map((label) => this.data().find((t) => t.type === label)?.typeId ?? label) : labels;
      queryParams[FILTER_QUERY_PARAMS[id]] = values.length > 0 ? values : null;
    }
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  /**
   * Saves a file of a digital object's latest version
   *
   * @param item Digital object
   * @param format File to download
   */
  download(item: KgExplorerItem, format: KgFileFormat): void {
    void this.fileDownload.download(
      getKgFileUrl(item, item.version, format),
      getKgFileName(item, item.version, format),
    );
  }
}
