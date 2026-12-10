import { Component, computed, DestroyRef, inject, input, signal, ViewEncapsulation } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { SearchListOption } from '@atlasng/design-system/search-list';
import type { SortPropDir } from '@atlasng/design-system/table';
import {
  kgExplorerChipColumn,
  kgExplorerDateColumn,
  KgExplorerDownloadCellDefinition,
  KgExplorerDownloadHeaderCellDefinition,
  KgExplorerFilter,
  KgExplorerFilterSelections,
  kgExplorerLinkColumn,
  kgExplorerNumberColumn,
  KgExplorerTableView,
  KgExplorerTableViewConfig,
  kgExplorerTextColumn,
} from '@atlasng/kg-explorer';
import { linkedQueryParam } from 'ngxtension/linked-query-param';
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
 * Writes filter options as a repeated query parameter, one instance per option. The router encodes each
 * value, so labels with commas or spaces survive the round trip.
 *
 * @param options Selected option labels
 * @returns Query parameter values, or `null` to remove the parameter when nothing is selected
 */
function stringifyOptions(options: string[]): string[] | null {
  return options.length > 0 ? options : null;
}

/**
 * Reads filter options from a query parameter that may be repeated
 *
 * @param value Query parameter value; an array when the parameter is repeated, `null` when it is missing
 * @returns Option ids or labels, matched against the filter labels case-insensitively
 * @see stringifyOptions
 */
function parseOptions(value: string | string[] | null): string[] {
  if (value === null) {
    return [];
  }

  return Array.isArray(value) ? value : [value];
}

/**
 * Parse and stringify options shared by the filter query parameters. ngxtension types a parameter as a single
 * string, but passes the router's arrays for repeated parameters through unchanged.
 */
const OPTIONS_PARAM = {
  parse: parseOptions as (value: string | null) => string[],
  stringify: stringifyOptions as unknown as (options: string[]) => string | null,
};

/**
 * Knowledge graph explorer table view of the WPP digital objects. The filter selections live in the query
 * parameters, so filtered views can be linked and survive a reload: `do-type` (digital object types), `organ`,
 * `as` (anatomical structures), `ct` (cell types), and `bm` (biomarkers). Each is repeated once per option,
 * e.g. `/kg-explorer?do-type=wpp&organ=kidney&organ=heart`.
 */
@Component({
  selector: 'wpp-kg-explorer-page',
  imports: [KgExplorerTableView, SiteFooter],
  templateUrl: './kg-explorer-page.html',
  styleUrl: './kg-explorer-page.scss',
  encapsulation: ViewEncapsulation.None,
})
export class KgExplorerPage {
  /** Digital objects with their terms, resolved by the route */
  readonly data = input.required<KgExplorerItem[]>();

  /** Filter menu state, toggled from the app header */
  protected readonly filtersMenu = inject(KgExplorerFiltersService);

  /** Saves the digital objects' files */
  private readonly fileDownload = inject(FileDownloadService);

  /** Files of each digital object by IRI, loaded after the table renders */
  private readonly files = toSignal(inject(KgDataService).files$);

  /** Digital object types filter, from the `do-type` query parameter */
  readonly #doType = linkedQueryParam('do-type', OPTIONS_PARAM);

  /** Organs filter, from the `organ` query parameter */
  readonly #organ = linkedQueryParam('organ', OPTIONS_PARAM);

  /** Anatomical structures filter, from the `as` query parameter */
  readonly #anatomicalStructures = linkedQueryParam('as', OPTIONS_PARAM);

  /** Cell types filter, from the `ct` query parameter */
  readonly #cellTypes = linkedQueryParam('ct', OPTIONS_PARAM);

  /** Biomarker types filter, from the `bm` query parameter */
  readonly #biomarkerTypes = linkedQueryParam('bm', OPTIONS_PARAM);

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

  /** Option labels of each filter keyed by their lowercase form, plus `wpp` for the WPP table type */
  readonly #filterLabelsByIds = computed(() => {
    const result: Record<string, Map<string, string>> = {};
    for (const filter of this.filters) {
      result[filter.id] = this.#getFilterLabelsByIds(filter);
    }

    // The `kg-explorer/wpp` redirect names the type by its id rather than its label
    result['type'].set('wpp', 'WPP table');

    return result;
  });

  /** Filter selections read from the query parameters; options matching no digital object are dropped */
  protected readonly filterSelections = computed((): KgExplorerFilterSelections => {
    return {
      type: this.#getFilterOptionsByIds(this.#doType(), 'type'),
      organs: this.#getFilterOptionsByIds(this.#organ(), 'organs'),
      anatomicalStructures: this.#getFilterOptionsByIds(this.#anatomicalStructures(), 'anatomicalStructures'),
      cellTypes: this.#getFilterOptionsByIds(this.#cellTypes(), 'cellTypes'),
      biomarkerTypes: this.#getFilterOptionsByIds(this.#biomarkerTypes(), 'biomarkerTypes'),
    };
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
   * updates {@link filterSelections}. Filters without a selection are removed from the URL and other query
   * parameters are kept.
   *
   * @param selections Selected options of each filter, keyed by filter id
   */
  protected updateFilterSelections(selections: KgExplorerFilterSelections): void {
    this.#doType.set((selections['type'] ?? []).map((option) => option.label));
    this.#organ.set((selections['organs'] ?? []).map((option) => option.label));
    this.#anatomicalStructures.set((selections['anatomicalStructures'] ?? []).map((option) => option.label));
    this.#cellTypes.set((selections['cellTypes'] ?? []).map((option) => option.label));
    this.#biomarkerTypes.set((selections['biomarkerTypes'] ?? []).map((option) => option.label));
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

  /**
   * Collects the option labels of a filter from the digital objects
   *
   * @param filter Filter whose field holds the labels
   * @returns Labels keyed by their lowercase form
   */
  #getFilterLabelsByIds(filter: KgExplorerFilter<KgExplorerItem>): Map<string, string> {
    const labelsById = new Map<string, string>();
    const field = filter.field as keyof KgExplorerItem;
    for (const item of this.data()) {
      const value = item[field];
      if (Array.isArray(value)) {
        for (const label of value) {
          const id = String(label).toLowerCase();
          labelsById.set(id, String(label));
        }
      } else if (value !== undefined) {
        const id = String(value).toLowerCase();
        labelsById.set(id, String(value));
      }
    }

    return labelsById;
  }

  /**
   * Converts query parameter values to the options of a filter
   *
   * @param ids Values from the query parameter, matched case-insensitively
   * @param filterId Id of the filter
   * @returns Options of the matching labels, skipping values without one
   */
  #getFilterOptionsByIds(ids: string[], filterId: string): SearchListOption[] {
    const labelsById = this.#filterLabelsByIds()[filterId];
    const options: SearchListOption[] = [];
    for (const id of ids) {
      const label = labelsById.get(id.toLowerCase());
      if (label) {
        options.push({ label });
      }
    }

    return options;
  }
}
