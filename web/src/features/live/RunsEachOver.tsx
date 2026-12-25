import { useEffect, useState } from 'react';
import { OverMarks } from '../../components/BallMark';
import { Icon } from '../../components/Icon';
import { oversOf, type Over } from '../../lib/innings';
import type { OverRef } from '../../lib/over-ref';
import { headline, movement, overTally } from '../../lib/story';
import { shortTeam } from '../../lib/words';
import { useLiveMatch } from '../../stores/live-match';
import type { MatchDetail } from '../../types/api';
import { OverChart } from './OverChart';
import type { OverHistory } from './use-over-history';

type Props = {
  match: MatchDetail;
  history: OverHistory;
  /** Carry the open over into another section. Left out when there is no server to talk to. */
  onAsk?: (ref: OverRef) => void;
  onShare?: (ref: OverRef) => void;
};

// History. The chart is the navigation, the words explain the open over, and the ball marks prove it.
// Opening an over never touches the score, the prediction or the copied text.
export function RunsEachOver({ match, history, onAsk, onShare }: Props) {
  const { overs, over, top, following, select, choices, shown } = history;
  const [compared, setCompared] = useState(false);
  const balls = useLiveMatch((s) => s.balls);
  const cityOf = (innings: number) => shortTeam(match.innings.find((i) => i.number === innings)?.batting_team ?? match.team_a);
  const team = cityOf(shown);
  const other = choices.find((c) => c.innings === shown - 1 && !c.lastMatch);
  const ref = { innings: over.innings, over: over.over };
  const step = (to: number) => select({ innings: shown, over: to });

  useEffect(() => {
    if (following) return;
    const onEscape = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('dialog[open]') && select(null);
    window.addEventListener('keydown', onEscape);
    return () => window.removeEventListener('keydown', onEscape);
  });

  return (
    <section aria-labelledby="overs-title" className="card">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h2 id="overs-title" className="h3">
          Runs each over
        </h2>
        {other ? (
          <button type="button" className="text" aria-pressed={compared} onClick={() => setCompared((v) => !v)}>
            {compared ? 'Hide' : 'Show'} {cityOf(other.innings)}
          </button>
        ) : (
          <span className="soft">{team}</span>
        )}
      </div>

      <OverChart
        key={shown}
        overs={overs}
        other={compared && other ? oversOf(balls, other.innings, match.overs_per_innings) : undefined}
        total={match.overs_per_innings}
        top={top}
        selected={over.over}
        team={team}
        following={following}
        onSelect={step}
      />
      <p className="legend small soft mt-1">
        <span>
          <i /> {team}
        </span>
        <span>
          <i className="lw" /> Wicket
        </span>
        {compared && other && (
          <span>
            <i className="lo" /> {cityOf(other.innings)}
          </span>
        )}
        <span>Tap an over to open it</span>
      </p>

      <div className="rule" />
      {/* Room for two lines of words, so the page below stays where it is when the next over takes this place */}
      <div className="flex min-h-[78px] items-start justify-between gap-3 lg:min-h-[50px]">
        <div className="min-w-0">
          <p className="small soft num">
            Over {over.over + 1}, {overTally(over)}
          </p>
          <h3 className="h2">{headline(over)}</h3>
        </div>
        <div className="flex shrink-0 gap-2">
          <button type="button" aria-label="Previous over" className="btn round" disabled={over.over === (overs[0] as Over).over} onClick={() => step(over.over - 1)}>
            <Icon name="prev" />
          </button>
          <button type="button" aria-label="Next over" className="btn round" disabled={over.over >= overs.length - 1} onClick={() => step(over.over + 1)}>
            <Icon name="next" />
          </button>
        </div>
      </div>
      <div className="mt-3">
        <OverMarks balls={over.balls} />
      </div>
      {!following && (
        <>
          <p className="soft num mt-3">
            {movement(over, match.overs_per_innings)} {(over.balls[0] as Over['balls'][number]).bowler} bowled.
          </p>
          <div className="mt-1 flex flex-wrap gap-x-5">
            {onAsk && (
              <button type="button" className="text" onClick={() => onAsk(ref)}>
                Ask about this over
              </button>
            )}
            {onShare && (
              <button type="button" className="text" onClick={() => onShare(ref)}>
                Share in chat
              </button>
            )}
            <button type="button" className="text" onClick={() => select(null)}>
              Back to latest
            </button>
          </div>
        </>
      )}

      <details>
        <summary className="text">As a table</summary>
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Over</th>
              <th scope="col">Runs</th>
              <th scope="col">Wkts</th>
              <th scope="col">Score</th>
            </tr>
          </thead>
          <tbody>
            {overs.map((o) => (
              <tr key={o.over}>
                <th scope="row">
                  {o.over + 1}
                  {!o.complete && ' (so far)'}
                </th>
                <td>{o.runs}</td>
                <td>{o.wickets}</td>
                <td>
                  <b>{`${o.after.runs}/${o.after.wickets}`}</b>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
