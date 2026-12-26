import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSnapshotSaver } from '../src/features/live/use-snapshot-saver';
import { loadMatchSnapshot, saveMatchSnapshot } from '../src/lib/offline-snapshot';
import { useLiveMatch } from '../src/stores/live-match';
import { makeBall } from './helpers/socket';
import { detail } from './helpers/render';

const ball = (seq: number) => act(() => useLiveMatch.getState().applyBall(makeBall(seq)));

beforeEach(() => {
  vi.useFakeTimers();
  useLiveMatch.getState().reset('demo', 0);
});
afterEach(() => vi.useRealTimers());

describe('useSnapshotSaver', () => {
  it('saves even when balls arrive faster than the save delay (a debounce would wait for quiet forever)', () => {
    renderHook(() => useSnapshotSaver(detail()));
    for (let seq = 1; seq <= 10; seq++) {
      ball(seq);
      act(() => void vi.advanceTimersByTime(200)); // a ball every 200 ms, never a 500 ms gap
    }
    const saved = loadMatchSnapshot('demo');
    expect(saved).not.toBeNull();
    expect(saved?.balls.at(-1)?.seq).toBeGreaterThanOrEqual(7); // within one save interval of the newest ball
  });

  it('writes at most about twice a second, not once per ball', () => {
    const set = vi.spyOn(Storage.prototype, 'setItem');
    renderHook(() => useSnapshotSaver(detail()));
    for (let seq = 1; seq <= 50; seq++) {
      ball(seq);
      act(() => void vi.advanceTimersByTime(20)); // 50 balls in one second
    }
    expect(set.mock.calls.length).toBeLessThanOrEqual(3);
    set.mockRestore();
  });

  it('leaving the page saves what is pending straight away', () => {
    const { unmount } = renderHook(() => useSnapshotSaver(detail()));
    ball(1);
    ball(2);
    unmount();
    expect(loadMatchSnapshot('demo')?.balls.map((b) => b.seq)).toEqual([1, 2]);
  });

  it('"pagehide" saves straight away too', () => {
    renderHook(() => useSnapshotSaver(detail()));
    ball(1);
    act(() => void window.dispatchEvent(new Event('pagehide')));
    expect(loadMatchSnapshot('demo')?.balls).toHaveLength(1);
  });

  it('never replaces a saved scorecard with an empty feed, but does save a first empty one', () => {
    renderHook(() => useSnapshotSaver(detail()));
    act(() => void vi.advanceTimersByTime(600));
    expect(loadMatchSnapshot('demo')).toMatchObject({ balls: [] }); // nothing saved before: the match itself is kept
    saveMatchSnapshot(detail(), [makeBall(5)], 77);
    act(() => void window.dispatchEvent(new Event('pagehide')));
    expect(loadMatchSnapshot('demo')).toMatchObject({ saved_at: 77, balls: [expect.objectContaining({ seq: 5 })] });
  });

  it('ignores a store that belongs to another match', () => {
    useLiveMatch.getState().reset('other', 0);
    renderHook(() => useSnapshotSaver(detail()));
    act(() => void vi.advanceTimersByTime(600));
    expect(loadMatchSnapshot('demo')).toBeNull();
  });

  it('stops listening when the page is left', () => {
    const { unmount } = renderHook(() => useSnapshotSaver(detail()));
    unmount();
    localStorage.clear();
    ball(1);
    act(() => void vi.advanceTimersByTime(2000));
    act(() => void window.dispatchEvent(new Event('pagehide')));
    expect(loadMatchSnapshot('demo')).toBeNull();
  });
});
