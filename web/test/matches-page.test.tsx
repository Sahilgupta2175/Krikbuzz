import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { apiError, mockApi, renderAt, summary } from './render';

describe('Matches page (S1)', () => {
  it('shows a busy skeleton while loading', async () => {
    mockApi({ '/api/matches': () => new Promise(() => undefined) });
    renderAt('/');
    expect(await screen.findByLabelText('Loading matches')).toHaveProperty('ariaBusy', 'true');
    expect(screen.getByRole('heading', { level: 1, name: 'Matches' })).toBeTruthy();
  });

  it('groups matches into Live now, Upcoming and Finished and links each to its page', async () => {
    mockApi({
      '/api/matches': () => ({
        matches: [
          summary(),
          summary({ id: 'final-2026', title: 'Final', is_demo: false, status: 'scheduled', team_a: 'Chennai Cyclones', team_b: 'Kolkata Comets', score: null, last_seq: 0, current_innings: 0 }),
          summary({ id: 'old-one', is_demo: false, status: 'completed', team_a: 'Hyderabad Hawks', team_b: 'Bengaluru Blazers' }),
        ],
      }),
    });
    renderAt('/');

    const live = await screen.findByRole('region', { name: 'Live now' });
    expect(within(live).getByRole('link').textContent).toContain('Mumbai Monsoons');
    expect(within(live).getByText('LIVE')).toBeTruthy();
    expect(within(live).getByRole('link').getAttribute('href')).toBe('/match/demo');
    expect(within(live).getByText('Match #1')).toBeTruthy();

    const upcoming = screen.getByRole('region', { name: 'Upcoming' });
    expect(within(upcoming).getByText('Not started yet')).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Finished' })).toBeTruthy();
  });

  it('shows the score line of a live match', async () => {
    mockApi({ '/api/matches': () => ({ matches: [summary()] }) });
    renderAt('/');
    const card = await screen.findByRole('link', { name: /Open match/ });
    expect(card.textContent).toContain('3/0');
    expect(card.textContent).toContain('(0.3)');
    expect(card.textContent).toContain('CRR 6.00');
  });

  it('shows an empty state when there are no matches', async () => {
    mockApi({ '/api/matches': () => ({ matches: [] }) });
    renderAt('/');
    expect(await screen.findByText('No matches yet')).toBeTruthy();
  });

  it('shows an error banner with a retry that works', async () => {
    let calls = 0;
    mockApi({ '/api/matches': () => (++calls === 1 ? apiError(500, 'INTERNAL') : { matches: [summary()] }) });
    renderAt('/');
    expect((await screen.findByRole('alert')).textContent).toMatch(/couldn't load the matches/);

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(await screen.findByRole('link', { name: /Open match/ })).toBeTruthy();
  });

  it('has a skip link, one h1 and a logo link home', async () => {
    mockApi({ '/api/matches': () => ({ matches: [] }) });
    renderAt('/');
    await screen.findByText('No matches yet');
    expect(screen.getByRole('link', { name: 'Skip to content' }).getAttribute('href')).toBe('#main');
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Krikbuzz Live, all matches' }).getAttribute('href')).toBe('/');
  });

  it('answers an unknown address with a friendly page', async () => {
    mockApi({});
    renderAt('/nowhere');
    expect(await screen.findByText('This page went for a duck.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Back to matches' }).getAttribute('href')).toBe('/');
  });
});
