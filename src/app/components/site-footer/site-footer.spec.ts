import { MatDialog } from '@angular/material/dialog';
import { provideRouter, Router } from '@angular/router';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { of } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SiteFooter } from './site-footer';

/** Renders the footer with a fake dialog service, returning it and the router */
async function setup() {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: false, addListener: vi.fn(), removeListener: vi.fn() })),
  );
  const dialog = { open: vi.fn(() => ({ afterClosed: () => of(undefined) })) };
  const { fixture } = await render(SiteFooter, {
    providers: [provideRouter([]), { provide: MatDialog, useValue: dialog }],
  });
  const router = fixture.debugElement.injector.get(Router);
  return { dialog, router };
}

describe('SiteFooter', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders the website footer', async () => {
    await setup();

    expect(screen.getByRole('contentinfo')).toHaveTextContent('Whole Person Physiome');
  });

  it('navigates to the privacy policy', async () => {
    const { router } = await setup();
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    await userEvent.click(screen.getByRole('button', { name: /privacy policy/i }));

    expect(navigate).toHaveBeenCalledWith(['/privacy-policy']);
  });

  it('opens the cookie preferences dialog', async () => {
    const { dialog } = await setup();

    await userEvent.click(screen.getByRole('button', { name: /privacy preferences/i }));

    expect(dialog.open).toHaveBeenCalled();
  });
});
