import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { TableContent, TableService } from './table-service';

const content: TableContent = {
  type: 'table',
  url: 'assets/table.csv',
  columns: [
    { column: 'label', label: 'System', urlColumn: 'url' },
    { column: 'count', label: 'Count', numeric: true },
  ],
};

const csv = 'label,url,count\n alpha ,,  12 \n\n12,,3\n';

describe('TableService', () => {
  let service: TableService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(TableService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  it('parses trimmed rows, skips empty lines, and types numeric columns only', async () => {
    const rows = service.generateTableRows(content);
    httpTesting.expectOne(content.url).flush(csv);

    await expect(rows).resolves.toEqual([
      { label: 'alpha', url: '', count: 12 },
      { label: '12', url: '', count: 3 },
    ]);
  });

  it('caches parsed rows and shares pending requests', async () => {
    expect(service.getTableRows(content)).toEqual([]);

    const first = service.generateTableRows(content);
    const second = service.generateTableRows(content);
    httpTesting.expectOne(content.url).flush(csv);
    const rows = await first;
    await expect(second).resolves.toBe(rows);

    expect(service.getTableRows(content)).toBe(rows);
    await expect(service.generateTableRows(content)).resolves.toBe(rows);
    httpTesting.verify();
  });
});
