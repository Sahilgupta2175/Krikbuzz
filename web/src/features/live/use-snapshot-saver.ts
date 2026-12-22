import { useEffect } from 'react';
import { loadMatchSnapshot, saveMatchSnapshot } from '../../lib/offline-snapshot';
import { useLiveMatch } from '../../stores/live-match';
import type { MatchDetail } from '../../types/api';

const SAVE_AFTER_MS = 500;

// Keeps the last scorecard of the open match in localStorage (B2). Saves at most every half second while balls
// arrive, once on open, and when the page is left. An empty feed (still loading) never replaces a saved one.
export function useSnapshotSaver(match: MatchDetail): void {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const save = () => {
      timer = undefined;
      const { matchId, balls } = useLiveMatch.getState();
      if (matchId !== match.id) return;
      if (balls.length === 0 && loadMatchSnapshot(match.id)) return;
      saveMatchSnapshot(match, balls);
    };
    // A throttle, not a debounce: a pending save is never pushed back, so a steady stream of balls cannot starve it
    const later = () => {
      timer ??= setTimeout(save, SAVE_AFTER_MS);
    };
    later();
    const unsubscribe = useLiveMatch.subscribe((s, prev) => {
      if (s.balls !== prev.balls) later();
    });
    window.addEventListener('pagehide', save);
    return () => {
      unsubscribe();
      window.removeEventListener('pagehide', save);
      if (timer !== undefined) {
        clearTimeout(timer);
        save();
      }
    };
  }, [match]);
}
