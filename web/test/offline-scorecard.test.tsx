import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OfflineScorecard } from '../src/features/live/OfflineScorecard';
import { makeBall } from './helpers/socket';
import { detail } from './helpers/render';

const snapshot = { saved_at: Date.now(), match: detail(), balls: [makeBall(1)] };
const client = new QueryClient();
const ui = (onRetry: () => void) => (
  <QueryClientProvider client={client}>
    <MemoryRouter>
      <OfflineScorecard snapshot={snapshot} fetching={false} onRetry={onRetry} />
    </MemoryRouter>
  </QueryClientProvider>
);

afterEach(() => vi.restoreAllMocks());

describe('OfflineScorecard: asking again when the network returns', () => {
  it('calls the newest onRetry, once, when the browser says "online"', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = render(ui(first));
    rerender(ui(second));
    act(() => void window.dispatchEvent(new Event('online')));
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('keeps one listener across re-renders: a rebuilt listener is removed by the very event that re-renders the page', () => {
    const remove = vi.spyOn(window, 'removeEventListener');
    const { rerender } = render(ui(vi.fn()));
    const removedAtStart = remove.mock.calls.filter(([type]) => type === 'online').length;
    for (let i = 0; i < 5; i++) rerender(ui(vi.fn()));
    expect(remove.mock.calls.filter(([type]) => type === 'online')).toHaveLength(removedAtStart);
  });

  it('stops listening once the page is left', () => {
    const retry = vi.fn();
    const { unmount } = render(ui(retry));
    unmount();
    act(() => void window.dispatchEvent(new Event('online')));
    expect(retry).not.toHaveBeenCalled();
  });
});
