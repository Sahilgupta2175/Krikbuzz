import { useEffect, useState } from 'react';
import { useLiveMatch } from '../../stores/live-match';
import type { MatchDetail } from '../../types/api';

const QUIET_MS = 20_000; // a ball comes every 2 to 3 seconds, and a restart of the server takes about 10

/** The match has started and has not ended, but nobody is bowling. Told by the time of the last ball, so it costs no request. */
export function usePaused(match: MatchDetail): boolean {
  const lastBallAt = useLiveMatch((s) => s.lastBallAt);
  const [now, setNow] = useState(() => Date.now());
  const canPause = match.status === 'live' && !match.is_demo;

  useEffect(() => {
    if (!canPause) return;
    const timer = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(timer);
  }, [canPause]);

  return canPause && lastBallAt !== null && now - lastBallAt > QUIET_MS;
}
