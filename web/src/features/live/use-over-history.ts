import { useMemo } from 'react';
import { matchNumber } from '../../lib/format';
import { oversOf, wholeInnings, type Over } from '../../lib/innings';
import type { OverRef } from '../../lib/over-ref';
import { shortTeam } from '../../lib/words';
import { useLiveMatch } from '../../stores/live-match';
import type { MatchDetail } from '../../types/api';
import { useOverChoice } from './use-current';

export type InningsOption = { innings: number; label: string; /** From the match before this one, in the demo that never ends */ lastMatch: boolean };

/** The innings that can be opened: both of this match, and in the demo the last match's chase while a new one begins */
export function useInningsChoices(match: MatchDetail): InningsOption[] {
  const balls = useLiveMatch((s) => s.balls);
  return useMemo(() => {
    const whole = wholeInnings(balls);
    const now = whole.at(-1);
    if (now === undefined) return [];
    const here = whole.filter((n) => !match.is_demo || matchNumber(n) === matchNumber(now));
    const shown = here.length === 1 && whole.length > 1 ? whole.slice(-2) : here;
    return shown.map((innings) => {
      const team = match.innings.find((i) => i.number === innings)?.batting_team;
      const lastMatch = !here.includes(innings);
      return { innings, lastMatch, label: `${team ? shortTeam(team) : 'Innings'}${lastMatch ? ', last match' : ''}` };
    });
  }, [balls, match]);
}

export type OverHistory = {
  /** Every over of the innings on screen, oldest first */
  overs: Over[];
  /** The chosen over, or the latest completed one while the reader follows play */
  over: Over;
  top: number;
  following: boolean;
  select: (ref: OverRef | null) => void;
  choices: InningsOption[];
  shown: number;
  showInnings: (innings: number) => void;
};

const latestOf = (overs: Over[]) => overs.findLast((o) => o.complete) ?? overs.at(-1);

/** null until the innings being played is loaded */
export function useOverHistory(match: MatchDetail): OverHistory | null {
  const balls = useLiveMatch((s) => s.balls);
  const choices = useInningsChoices(match);
  const [asked, choose] = useOverChoice();

  const byInnings = useMemo(() => new Map(choices.map((c) => [c.innings, oversOf(balls, c.innings, match.overs_per_innings)])), [balls, choices, match.overs_per_innings]);
  const now = choices.at(-1)?.innings;
  if (now === undefined) return null;

  // An over that is no longer kept, or not bowled yet, counts as "follow the latest"
  const chosen = asked && byInnings.get(asked.innings)?.find((o) => o.over === asked.over);
  const shown = chosen ? chosen.innings : now;
  const overs = byInnings.get(shown) as Over[];
  const latest = latestOf(byInnings.get(now) as Over[]) as Over;

  // Stepping onto the latest over means following play again
  const select = (ref: OverRef | null) => choose(ref && ref.innings === latest.innings && ref.over === latest.over ? null : ref);
  return {
    overs,
    over: chosen ?? latest,
    top: Math.max(12, ...[...byInnings.values()].flat().map((o) => o.runs)),
    following: !chosen,
    select,
    choices,
    shown,
    showInnings: (innings) => {
      const target = latestOf(byInnings.get(innings) as Over[]) as Over;
      select({ innings, over: target.over });
    },
  };
}
