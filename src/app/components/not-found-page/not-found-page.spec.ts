import { provideRouter } from '@angular/router';
import { Meta } from '@angular/platform-browser';
import { TestBed } from '@angular/core/testing';
import { render, screen } from '@testing-library/angular';
import { describe, expect, it } from 'vitest';
import { NotFoundPage } from './not-found-page';

describe('NotFoundPage', () => {
  it('shows the AtlasNG not found page with a link to the homepage', async () => {
    await render(NotFoundPage, { providers: [provideRouter([])] });

    expect(screen.getByRole('heading', { name: "This page isn't available" })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to homepage' })).toHaveAttribute('href', '/');
  });

  it('asks search engines not to index the page', async () => {
    await render(NotFoundPage, { providers: [provideRouter([])] });

    expect(TestBed.inject(Meta).getTag('name="robots"')?.content).toBe('noindex');
  });
});
