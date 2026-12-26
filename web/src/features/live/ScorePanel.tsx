import { useMemo, useRef, type CSSProperties, type ReactNode } from 'react';
import { ConnectionStatus } from '../../components/ConnectionStatus';
import { Icon } from '../../components/Icon';
import { atThisStage, equation, outWords, paceLines, progress } from '../../lib/chase';
import { wholeInnings } from '../../lib/innings';
import { shortTeam } from '../../lib/words';
import { useLiveMatch } from '../../stores/live-match';
import type { MatchDetail } from '../../types/api';
import { RestingBall } from '../ball/RestingBall';
import { Crease } from './Crease';
import type { Current } from './use-current';
import { usePanelTurn } from './use-panel-turn';

/** The runs the side being chased had made after as many balls. null outside a chase, or when their start is not here. */
export function useTheirs({ first, score }: Current): number | null {
  const balls = useLiveMatch((s) => s.balls);
  const theirs = useMemo(() => (first && wholeInnings(balls).includes(first.number) ? balls.filter((b) => b.innings === first.number) : null), [balls, first]);
  return score ? atThisStage(theirs, score.legal_balls) : null;
}

export function ChaseBar({ current }: { current: Current }) {
  const { share, marker, label } = progress(current.situation, useTheirs(current));
  return (
    <div role="img" aria-label={label} className="chase">
      <i style={{ width: `${share * 100}%` }} />
      {marker !== null && <b style={{ left: `${Math.min(99, marker * 100)}%` }} />}
    </div>
  );
}

/** The height is fixed and the letters get narrower, so a longer score never moves what is below it */
function Score({ runs, wickets }: { runs: number; wickets: number }) {
  const text = `${runs}/${wickets}`;
  const digits = text.length - 1;
  return (
    <p className="score" style={{ fontStretch: digits <= 3 ? '112%' : digits === 4 ? '94%' : '80%' }}>
      <span className="sr-only">{`${runs} for ${wickets}`}</span>
      <span aria-hidden="true">
        {[...text].map((c, i) => (
          <i key={`${i}${c}`} className="roll">
            {c}
          </i>
        ))}
      </span>
    </p>
  );
}

// The present, always: nothing the fan opens or reads changes anything in here
export function ScorePanel({ match, current, onTeam, share }: { match: MatchDetail; current: Current; onTeam?: () => void; share?: ReactNode }) {
  const conn = useLiveMatch((s) => s.conn);
  const balls = useLiveMatch((s) => s.balls);
  const panel = useRef<HTMLElement>(null);
  usePanelTurn(panel, match.overs_per_innings);
  const { score, batting, situation, first, paused } = current;
  const [pace, rate] = paceLines(situation, first, useTheirs(current));
  const marked = pace?.endsWith('at this stage');
  const out = balls.at(-1)?.wicket && wholeInnings(balls).includes(current.innings) ? outWords(balls.filter((b) => b.innings === current.innings), match.overs_per_innings) : null;
  const words = out ?? equation(situation);
  const running = match.status === 'live' || conn !== 'live';

  return (
    <section ref={panel} aria-label="Current score" className="panel live">
      <div className="flex min-h-6 items-center justify-between gap-3">
        <button type="button" className="h3 -my-2.5 flex min-h-11 min-w-0 items-center gap-1" onClick={onTeam} disabled={!onTeam}>
          <span className="truncate">{score ? batting : `${shortTeam(match.team_a)} v ${shortTeam(match.team_b)}`}</span>
          {onTeam && <Icon name="down" size={18} />}
          {onTeam && <span className="sr-only">, change match</span>}
        </button>
        {running ? <ConnectionStatus state={conn} paused={paused} /> : <p className="status">{match.status === 'completed' ? 'Finished' : 'Upcoming'}</p>}
      </div>
      {score && <Score runs={score.runs} wickets={score.wickets} />}
      <div className="mt-[calc(var(--score)*0.115)] flex items-center gap-3 empty:hidden">
        {score && <p className="soft num">{score.overs} overs</p>}
        {share}
      </div>
      <p className="h2 num mt-2 one-line" style={{ '--n': words.length } as CSSProperties}>
        {words}
      </p>
      {score && <ChaseBar current={current} />}
      <p className="sayer small num min-h-11">
        {marked && <i aria-hidden="true" className="notch" />}
        {pace}
        {rate && <span className="block">{rate}</span>}
      </p>
      <div className="pb-2 max-lg:hidden">
        <div className="mt-[min(20px,2dvh)] mb-[min(12px,1.4dvh)] border-t border-ink/15" />
        <Crease current={current} />
      </div>
      <RestingBall />
    </section>
  );
}
