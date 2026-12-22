import { useEffect, useRef } from 'react';
import { useMyPredictions } from '../../lib/queries';
import { useLiveMatch } from '../../stores/live-match';

const SHOW_MS = 6000;

// "Over 17: 9 runs. You scored +10". Runs on every tab, so the fan sees points the moment an over is scored.
// What was already scored when the page opened is not announced again.
export function useScoredNotices(matchId: string): void {
  const { data } = useMyPredictions(matchId);
  const seen = useRef<Set<number> | null>(null);

  useEffect(() => {
    if (!data) return;
    const scored = data.predictions.filter((p) => p.status === 'scored');
    if (seen.current === null) {
      seen.current = new Set(scored.map((p) => p.id));
      return;
    }
    const store = useLiveMatch.getState();
    for (const p of scored) {
      if (seen.current.has(p.id)) continue;
      seen.current.add(p.id);
      const text = `Over ${p.over + 1}: ${p.actual_runs} runs. You scored +${p.points}`;
      store.setNotice(text);
      setTimeout(() => {
        if (useLiveMatch.getState().notice === text) useLiveMatch.getState().setNotice(null);
      }, SHOW_MS);
    }
  }, [data]);
}
