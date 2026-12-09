import { Component, input } from '@angular/core';
import { AnyLinkCommand } from '@atlasng/common';
import { ServerErrorPage as AngServerErrorPage } from '@atlasng/design-system/error-page';
import { excludePageFromSearch } from '../../exclude-page-from-search';

/** AtlasNG's 500 page, kept out of search engine indexes */
@Component({
  selector: 'wpp-server-error-page',
  imports: [AngServerErrorPage],
  template: '<ang-server-error-page [reportIssueLink]="reportIssueLink()" />',
  styleUrl: '../error-page.scss',
})
export class ServerErrorPage {
  /** Link of the "Report issue" button, set from the route data */
  readonly reportIssueLink = input.required<AnyLinkCommand>();

  constructor() {
    excludePageFromSearch();
  }
}
