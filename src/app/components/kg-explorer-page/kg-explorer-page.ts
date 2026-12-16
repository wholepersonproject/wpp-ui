import { Component, computed, DestroyRef, inject, input, signal, ViewEncapsulation } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Params, Router } from '@angular/router';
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
import { FileDownloadService } from '../../file-download.service';
import { SiteFooter } from '../site-footer/site-footer';
import { compactIri } from './kg-curies';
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

/** Query parameter of each filter, keyed by filter id */
const FILTER_QUERY_PARAMS: Record<string, string> = {
  type: 'do-type',
  organs: 'organ',
  anatomicalStructures: 'as',
  cellTypes: 'ct',
  biomarkerTypes: 'bm',
};

/**
 * Reads the IRI of a filter option from a digital object. Digital object types have none; they are written and
 * matched by their id instead.
 */
const FILTER_OPTION_IRIS: Record<string, (item: KgExplorerItem, label: string) => string | undefined> = {
  organs: (item, label) => item.organIris[label],
  anatomicalStructures: (item, label) => item.termIris[label],
  cellTypes: (item, label) => item.termIris[label],
  biomarkerTypes: (item, label) => item.termIris[label],
};

/** Option lookups of one filter, built from the digital objects */
interface FilterOptionIds {
  /** Option labels keyed by the lowercase forms of the values that select them in the URL */
  labelsByIds: Map<string, string>;
  /** Query parameter value of each option label */
  idsByLabels: Map<string, string>;
}

/**
 * Knowledge graph explorer table view of the WPP digital objects. The filter selections live in the query
 * parameters, so filtered views can be linked and survive a reload: `do-type` (digital object types), `organ`,
 * `as` (anatomical structures), `ct` (cell types), and `bm` (biomarkers). Each is repeated once per option,
 * e.g. `/kg-explorer?do-type=wpp&organ=UBERON:0002113&ct=CL:0000653`. Digital object types are written and read by
 * their id (`wpp`). Other options are written as CURIEs when they have one, else as IRIs, else as labels; any of the
 * three is read back, ignoring case.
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

  /** Route whose query parameters hold the filter selections */
  readonly #route = inject(ActivatedRoute);

  /** Updates the query parameters when the filter selections change */
  readonly #router = inject(Router);

  /** Current query parameters */
  readonly #queryParamMap = toSignal(this.#route.queryParamMap, { requireSync: true });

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

  /** Option lookups of each filter, keyed by filter id */
  readonly #filterOptionIds = computed(() => {
    const result: Record<string, FilterOptionIds> = {};
    for (const filter of this.filters) {
      result[filter.id] = this.#getFilterOptionIds(filter);
    }

    return result;
  });

  /** Filter selections read from the query parameters; options matching no digital object are dropped */
  protected readonly filterSelections = computed((): KgExplorerFilterSelections => {
    const queryParamMap = this.#queryParamMap();
    const selections: KgExplorerFilterSelections = {};
    for (const filter of this.filters) {
      selections[filter.id] = this.#getFilterOptionsByIds(
        queryParamMap.getAll(FILTER_QUERY_PARAMS[filter.id]),
        filter.id,
      );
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
   * updates {@link filterSelections}. Options are written as described in {@link KgExplorerPage}. Filters without a selection are removed from the URL and other query
   * parameters are kept.
   *
   * @param selections Selected options of each filter, keyed by filter id
   */
  protected updateFilterSelections(selections: KgExplorerFilterSelections): void {
    const queryParams: Params = {};
    for (const filter of this.filters) {
      const { idsByLabels } = this.#filterOptionIds()[filter.id];
      const ids = (selections[filter.id] ?? []).map((option) => idsByLabels.get(option.label) ?? option.label);
      queryParams[FILTER_QUERY_PARAMS[filter.id]] = ids.length > 0 ? ids : null;
    }

    void this.#router.navigate([], { relativeTo: this.#route, queryParams, queryParamsHandling: 'merge' });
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
   * Collects the options of a filter from the digital objects, with the values that select them in the URL: the
   * type id for digital object types, else the label, IRI, and CURIE
   *
   * @param filter Filter whose field holds the labels
   * @returns Option lookups of the filter
   */
  #getFilterOptionIds(filter: KgExplorerFilter<KgExplorerItem>): FilterOptionIds {
    const labelsByIds = new Map<string, string>();
    const idsByLabels = new Map<string, string>();
    const field = filter.field as keyof KgExplorerItem;
    const getIri = FILTER_OPTION_IRIS[filter.id];
    for (const item of this.data()) {
      const value = item[field];
      const labels = Array.isArray(value) ? value.map(String) : value !== undefined ? [String(value)] : [];
      for (const label of labels) {
        if (filter.id === 'type') {
          labelsByIds.set(item.typeId.toLowerCase(), label);
          idsByLabels.set(label, item.typeId);
          continue;
        }

        const iri = getIri?.(item, label);
        const curie = iri ? compactIri(iri) : undefined;
        for (const id of [label, iri, curie]) {
          if (id) {
            labelsByIds.set(id.toLowerCase(), label);
          }
        }
        idsByLabels.set(label, curie ?? iri ?? label);
      }
    }

    return { labelsByIds, idsByLabels };
  }

  /**
   * Converts query parameter values to the options of a filter
   *
   * @param ids Type ids, labels, IRIs, or CURIEs from the query parameter, matched case-insensitively
   * @param filterId Id of the filter
   * @returns Options of the matching labels, skipping values without one
   */
  #getFilterOptionsByIds(ids: string[], filterId: string): SearchListOption[] {
    const { labelsByIds } = this.#filterOptionIds()[filterId];
    const options: SearchListOption[] = [];
    for (const id of ids) {
      const label = labelsByIds.get(id.toLowerCase());
      if (label) {
        options.push({ label });
      }
    }

    return options;
  }
}
