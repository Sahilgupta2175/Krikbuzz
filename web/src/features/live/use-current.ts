import { useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { inningsInMatch, matchNumber } from '../../lib/format';
import { oversOf } from '../../lib/innings';
import { overParam, readOverParam, type OverRef } from '../../lib/over-ref';
import type { Situation } from '../../lib/situation';
import { ordinal } from '../../lib/words';
import { useLiveMatch } from '../../stores/live-match';
import type { MatchDetail } from '../../types/api';
import { usePaused } from './use-paused';

/** Where the match stands now. Nothing the reader selects on the page may change any of this. */
export function useCurrent(match: MatchDetail) {
  const balls = useLiveMatch((s) => s.balls);
  const paused = usePaused(match);
  return useMemo(() => {
    const score = balls.at(-1)?.score ?? match.score ?? null;
    const innings = score?.innings ?? match.current_innings;
    const item = match.innings.find((i) => i.number === innings);
    const before = match.innings.find((i) => i.number === innings - 1);
    const chasing = score !== null && score.target !== null;
    // For a moment after a new innings starts the match has not been re-read yet: in a chase the sides have swapped
    const batting = item?.batting_team ?? (chasing ? before?.bowling_team : undefined) ?? match.score?.batting_team ?? match.team_a;
    const bowling = item?.bowling_team ?? (batting === match.team_a ? match.team_b : match.team_a);
    const overs = oversOf(balls, innings, match.overs_per_innings);
    const situation: Situation = { score, batting, bowling, oversPerInnings: match.overs_per_innings, result: item?.result, lastOver: overs.findLast((o) => o.complete) };
    return {
      ...situation,
      innings,
      situation,
      overs,
      paused,
      /** The side being chased */
      first: chasing ? before : undefined,
      /** The demo starts its next match at once, so the last result is kept in view through the first innings */
      lastResult: !chasing && match.is_demo ? (before?.result ?? null) : null,
      inningsName: innings > 0 ? `${ordinal(match.is_demo ? inningsInMatch(innings) : innings)} innings` : null,
      matchName: match.is_demo && innings > 0 ? `Match ${matchNumber(innings)}` : match.format,
    };
  }, [balls, match, paused]);
}
export type Current = ReturnType<typeof useCurrent>;

/** The over the reader picked, kept in the address (?over=36.18) so it can be linked to. null: follow the latest. */
export function useOverChoice(): [OverRef | null, (ref: OverRef | null) => void] {
  const [params, setParams] = useSearchParams();
  const asked = params.get('over');
  const ref = useMemo(() => readOverParam(asked), [asked]);
  const choose = (next: OverRef | null) =>
    setParams(
      (p) => {
        if (next) p.set('over', overParam(next));
        else p.delete('over');
        return p;
      },
      { replace: true },
    );
  return [ref, choose];
}
