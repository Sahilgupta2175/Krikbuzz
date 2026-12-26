import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeSocket } from './helpers/socket';
import { goLive } from './helpers/live';
import { detail, mockApi, renderAt } from './helpers/render';

const tab = (name: string) => screen.getByRole('tab', { name });

beforeEach(() => {
  FakeSocket.reset();
  vi.stubGlobal('WebSocket', FakeSocket);
  mockApi({
    '/api/matches/demo': () => ({ match: detail() }),
    '/api/matches/demo/balls': () => ({ balls: [] }),
    '/api/matches/demo/leaderboard': () => ({ match_id: 'demo', leaderboard: [] }),
    '/api/health': () => ({ status: 'ok' }),
  });
});

describe('match page tabs', () => {
  it('shows the five sections with Live selected by default', async () => {
    renderAt('/match/demo');
    await goLive();
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Live', 'Scorecard', 'Predict', 'Chat', 'Ask']);
    expect(tab('Live').getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('log', { name: 'Ball-by-ball feed' })).toBeTruthy();
  });

  it('opens the tab named in the URL and falls back to Live for an unknown one', async () => {
    renderAt('/match/demo?tab=board');
    await goLive();
    expect(tab('Predict').getAttribute('aria-selected')).toBe('true'); // the leaderboard lives inside Predict now
    expect(await screen.findByText('No points yet. Be the first.')).toBeTruthy();
  });

  it('ignores an unknown tab name', async () => {
    renderAt('/match/demo?tab=nonsense');
    await goLive();
    expect(tab('Live').getAttribute('aria-selected')).toBe('true');
  });

  it('switches on click and wires the tab to its panel', async () => {
    renderAt('/match/demo');
    await goLive();
    await userEvent.click(tab('Predict'));
    const panel = screen.getByRole('tabpanel');
    expect(panel.getAttribute('aria-labelledby')).toBe(tab('Predict').id);
    expect(tab('Predict').getAttribute('aria-controls')).toBe(panel.id);
    expect(within(panel).getByRole('heading', { name: /How many runs in over/ })).toBeTruthy();
  });

  it('moves with the arrow keys, Home and End, wrapping around', async () => {
    renderAt('/match/demo');
    await goLive();
    tab('Live').focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(tab('Scorecard').getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tab('Scorecard'));
    await userEvent.keyboard('{ArrowRight}');
    expect(tab('Predict').getAttribute('aria-selected')).toBe('true');
    await userEvent.keyboard('{ArrowRight}');
    expect(tab('Chat').getAttribute('aria-selected')).toBe('true');
    await userEvent.keyboard('{ArrowRight}');
    expect(tab('Ask').getAttribute('aria-selected')).toBe('true');
    await userEvent.keyboard('{ArrowRight}');
    expect(tab('Live').getAttribute('aria-selected')).toBe('true'); // wrapped
    await userEvent.keyboard('{ArrowLeft}');
    expect(tab('Ask').getAttribute('aria-selected')).toBe('true');
    await userEvent.keyboard('{Home}');
    expect(tab('Live').getAttribute('aria-selected')).toBe('true');
    await userEvent.keyboard('{End}');
    expect(tab('Ask').getAttribute('aria-selected')).toBe('true');
  });

  it('only the selected tab is in the tab order', async () => {
    renderAt('/match/demo');
    await goLive();
    expect(screen.getAllByRole('tab').map((t) => t.tabIndex)).toEqual([0, -1, -1, -1, -1]);
    await waitFor(() => expect(screen.getByRole('tabpanel')).toBeTruthy());
  });
});
