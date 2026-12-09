import { Location } from '@angular/common';
import { Component, ErrorHandler } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, RouterOutlet, withNavigationErrorHandler } from '@angular/router';
import { render, screen } from '@testing-library/angular';
import { throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { showServerErrorPage } from './navigation-error-handler';

@Component({ template: 'About page' })
class AboutPage {}

@Component({ template: 'Server error page' })
class ServerErrorPage {}

@Component({ imports: [RouterOutlet], template: '<router-outlet />' })
class Shell {}

const LOAD_ERROR = new Error('Failed to load page data');

/** Renders a router outlet with a page whose data fails to load, returning the router, location, and error handler */
async function setup() {
  const errorHandler = { handleError: vi.fn() };
  await render(Shell, {
    providers: [
      provideRouter(
        [
          { path: 'about', component: AboutPage },
          { path: 'broken', component: AboutPage, resolve: { data: () => throwError(() => LOAD_ERROR) } },
          { path: '500', component: ServerErrorPage },
        ],
        withNavigationErrorHandler(showServerErrorPage),
      ),
      { provide: ErrorHandler, useValue: errorHandler },
    ],
  });
  return { router: TestBed.inject(Router), location: TestBed.inject(Location), errorHandler };
}

describe('showServerErrorPage', () => {
  it('shows the server error page when a page fails to load', async () => {
    const { router } = await setup();

    await router.navigateByUrl('/broken');

    expect(await screen.findByText('Server error page')).toBeInTheDocument();
  });

  it('keeps the failed URL in the address bar', async () => {
    const { router, location } = await setup();
    await router.navigateByUrl('/about');

    await router.navigateByUrl('/broken');
    await screen.findByText('Server error page');

    expect(location.path()).toBe('/broken');
  });

  it('reports the error', async () => {
    const { router, errorHandler } = await setup();

    await router.navigateByUrl('/broken');

    expect(errorHandler.handleError).toHaveBeenCalledWith(LOAD_ERROR);
  });
});
