import { Component } from '@angular/core';
import { NotFoundPage as AngNotFoundPage } from '@atlasng/design-system/error-page';
import { excludePageFromSearch } from '../../exclude-page-from-search';

/** AtlasNG's 404 page, kept out of search engine indexes */
@Component({
  selector: 'wpp-not-found-page',
  imports: [AngNotFoundPage],
  template: '<ang-not-found-page />',
  styleUrl: '../error-page.scss',
})
export class NotFoundPage {
  constructor() {
    excludePageFromSearch();
  }
}
