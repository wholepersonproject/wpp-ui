import { ErrorHandler, inject } from '@angular/core';
import { NavigationError, RedirectCommand, Router } from '@angular/router';

/**
 * Shows the server error page when a navigation fails, such as when a page's data doesn't load.
 *
 * Without it, the router leaves the page empty and resets the address bar to the previous URL.
 * The address bar keeps the failed URL, so refreshing tries the page again. Pass it to
 * `withNavigationErrorHandler`, which calls it in an injection context.
 *
 * @param navigationError The failed navigation
 * @returns Redirect to the server error page
 */
export function showServerErrorPage(navigationError: NavigationError): RedirectCommand {
  inject(ErrorHandler).handleError(navigationError.error);
  return new RedirectCommand(inject(Router).parseUrl('/500'), { browserUrl: navigationError.url });
}
