import { provideRouter } from '@angular/router';
import { Meta } from '@angular/platform-browser';
import { TestBed } from '@angular/core/testing';
import { render, screen } from '@testing-library/angular';
import { describe, expect, it } from 'vitest';
import { ServerErrorPage } from './server-error-page';

const reportIssueLink = 'https://github.com/wholepersonproject/wpp-ui/issues/new';

/** Renders the page with the report issue link from the route data */
function setup() {
  return render(ServerErrorPage, { inputs: { reportIssueLink }, providers: [provideRouter([])] });
}

describe('ServerErrorPage', () => {
  it('shows the AtlasNG server error page', async () => {
    await setup();

    expect(screen.getByRole('heading', { name: 'Oops! We’re having a moment.' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to homepage' })).toHaveAttribute('href', '/');
  });

  it('links the report issue button to the given link', async () => {
    await setup();

    expect(screen.getByRole('link', { name: 'Report issue' })).toHaveAttribute('href', reportIssueLink);
  });

  it('asks search engines not to index the page', async () => {
    await setup();

    expect(TestBed.inject(Meta).getTag('name="robots"')?.content).toBe('noindex');
  });
});
