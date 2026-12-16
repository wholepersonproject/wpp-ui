import { Service, signal } from '@angular/core';
import { BreakpointExpression } from '@atlasng/cdk';

/** Breakpoint from which the filter menu docks beside the table instead of sliding over it */
export const KG_EXPLORER_FILTERS_DOCK_BREAKPOINT: BreakpointExpression = 'large';

/** Filter menu state shared by the table view and its toggle button in the app header */
@Service()
export class KgExplorerFiltersService {
  /** Whether a table view with a filter menu is displayed */
  readonly available = signal(false);

  /** Whether the filter menu is open */
  readonly open = signal(false);

  /** Opens or closes the filter menu */
  toggle(): void {
    this.open.update((open) => !open);
  }
}
