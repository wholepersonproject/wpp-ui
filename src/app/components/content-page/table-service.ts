import { HttpClient } from '@angular/common/http';
import { inject, Service, signal } from '@angular/core';
import { parse } from 'papaparse';
import { firstValueFrom } from 'rxjs';

/** Column configuration for a table loaded from a page's YAML file */
export interface TableColumnConfig {
  /** CSV column holding the cell value */
  column: string;
  /** Header label */
  label: string;
  /** CSV column holding a link for the cell; cells without a link render as plain text */
  urlColumn?: string;
  /** Keeps the column visible while scrolling horizontally */
  sticky?: boolean;
  /** Parses values as numbers, right-aligns them, and sums them in the summary row */
  numeric?: boolean;
  /** Minimum width of the column in pixels */
  minWidth?: number;
}

/** Table row keyed by CSV column name; empty numeric cells are `null` */
export type TableRow = Record<string, string | number | null>;

export interface TableContent {
  type: 'table';
  url: string;
  columns: TableColumnConfig[];
  /** Shows a summary row totaling every numeric column */
  footer?: boolean;
}

@Service()
export class TableService {
  private readonly http = inject(HttpClient);

  /** Loaded table rows keyed by CSV URL */
  protected readonly tableRowsByUrl = signal<Partial<Record<string, TableRow[]>>>({});

  private readonly tableRowRequests = new Map<string, Promise<TableRow[]>>();

  async generateTableRows(tableContent: TableContent): Promise<TableRow[]> {
    const cachedRows = this.tableRowsByUrl()[tableContent.url];
    if (cachedRows) {
      return cachedRows;
    }
    const pendingRows = this.tableRowRequests.get(tableContent.url);
    if (pendingRows) {
      return pendingRows;
    }

    const request = this.fetchCsvTableRows(tableContent)
      .then((rows) => {
        this.tableRowsByUrl.update((rowsByUrl) => ({
          ...rowsByUrl,
          [tableContent.url]: rows,
        }));
        return rows;
      })
      .finally(() => {
        this.tableRowRequests.delete(tableContent.url);
      });

    this.tableRowRequests.set(tableContent.url, request);
    return request;
  }

  getTableRows(tableContent: TableContent): TableRow[] {
    return this.tableRowsByUrl()[tableContent.url] ?? [];
  }

  /**
   * Loads and parses a table's CSV file. The file loads through `HttpClient` rather than papaparse's own download
   * so that `dataLastModifiedInterceptor` records its date.
   *
   * @param tableContent Table to load
   * @returns The parsed rows
   */
  private async fetchCsvTableRows(tableContent: TableContent): Promise<TableRow[]> {
    const numericColumns = new Set(
      tableContent.columns.filter((column) => column.numeric).map((column) => column.column),
    );
    const csv = await firstValueFrom(this.http.get(tableContent.url, { responseType: 'text' }));

    return parse<TableRow>(csv, {
      header: true,
      skipEmptyLines: 'greedy',
      transform: (value) => value.trim(),
      dynamicTyping: (field) => numericColumns.has(String(field)),
    }).data;
  }
}
