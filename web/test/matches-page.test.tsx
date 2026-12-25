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
    expect(within(live).getByText('Mumbai Monsoons', { exact: false })).toBeTruthy();
    expect(within(live).getByText('Live')).toBeTruthy();
    expect(within(live).getByRole('link', { name: 'Open match' }).getAttribute('href')).toBe('/match/demo');
    expect(within(live).getByText('Match 1 / 1st innings')).toBeTruthy();

    const upcoming = screen.getByRole('region', { name: 'Upcoming' });
    expect(within(upcoming).getByText('Not started yet')).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Finished' })).toBeTruthy();
  });

  // The list calls a match "live" from its first ball to its last, also while nobody bowls (KB-20)
  const second = { id: 'final-2026', is_demo: false, team_a: 'Chennai Cyclones', team_b: 'Kolkata Comets' };
  const sim = (running: boolean) => ({ running, finished: false, last_ball_age_ms: null });
  it.each([
    ['one that has been stopped', { demo: sim(true), 'final-2026': sim(false) }, 'Paused', 'Also live'],
    ['one that nobody started since the server did', { demo: sim(true) }, 'Paused', 'Also live'],
    ['one that is being bowled', { demo: sim(true), 'final-2026': sim(true) }, 'Also live', 'Paused'],
  ])('says whether a second match is really live: %s', async (_what, simulator, heading, not) => {
    mockApi({
      '/api/matches': () => ({ matches: [summary(), summary(second)] }),
      '/api/status': () => ({ status: 'ok', db: true, uptime_s: 1, ws_clients: 0, version: 'dev', simulator }),
    });
    renderAt('/');
    const h = await screen.findByRole('heading', { name: heading });
    expect(within(h.closest('section') as HTMLElement).getByRole('link', { name: /Chennai Cyclones/ }).getAttribute('href')).toBe('/match/final-2026');
    await waitFor(() => expect(screen.queryByRole('heading', { name: not })).toBeNull());
    expect(screen.getByRole('heading', { name: 'Live now' })).toBeTruthy(); // the demo is always live
  });

  it('keeps the list when the server does not say what is running', async () => {
    mockApi({ '/api/matches': () => ({ matches: [summary(), summary(second)] }), '/api/status': () => apiError(500, 'INTERNAL') });
    renderAt('/');
    expect(await screen.findByRole('link', { name: /Chennai Cyclones/ })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Also live' })).toBeTruthy();
  });

  it('shows the score line of a live match', async () => {
    mockApi({ '/api/matches': () => ({ matches: [summary()] }) });
    renderAt('/');
    const card = await screen.findByRole('article');
    expect(card.textContent).toContain('Mumbai bat first against Delhi.');
    expect(card.textContent).toContain('Mumbai Monsoons 3/0 (0.3) v Delhi Dynamos');
  });

  it('leads with the chase once there is a target, and gives a way into each section', async () => {
    const chase = { batting_team: 'Delhi Dynamos', innings: 2, runs: 150, wickets: 4, overs: '17.3', legal_balls: 105, run_rate: 8.57, target: 168, required_run_rate: 7.2 };
    mockApi({ '/api/matches': () => ({ matches: [summary({ current_innings: 2, score: chase })] }) });
    renderAt('/');
    const card = await screen.findByRole('article');
    expect(within(card).getByRole('heading').textContent).toBe('Delhi need 18 from 15 balls.');
    expect(within(card).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual([
      '/match/demo', '/match/demo?tab=predict', '/match/demo?tab=ask', '/match/demo?tab=chat', '/match/demo?tab=board',
    ]);
  });

  it('leaves focus alone on the first page, and moves it to the next one', async () => {
    mockApi({ '/api/matches': () => ({ matches: [] }) });
    renderAt('/');
    await screen.findByText('No matches yet.');
    expect(document.activeElement).toBe(document.body);
    await userEvent.click(screen.getByRole('link', { name: 'Log in' }));
    expect(document.activeElement?.contains(screen.getByRole('main'))).toBe(true);
    expect(document.activeElement).not.toBe(document.body);
  });

  it('shows an empty state when there are no matches', async () => {
    mockApi({ '/api/matches': () => ({ matches: [] }) });
    renderAt('/');
    expect(await screen.findByText('No matches yet.')).toBeTruthy();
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
    await screen.findByText('No matches yet.');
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
