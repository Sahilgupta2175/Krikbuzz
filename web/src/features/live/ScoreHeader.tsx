import { ConnectionStatus } from '../../components/ConnectionStatus';
import { inningsInMatch, matchNumber } from '../../lib/format';
import { useLiveMatch } from '../../stores/live-match';
import type { MatchDetail } from '../../types/api';

// The most important thing on the page: biggest, highest-contrast, always visible (docs/03 section 1).
// Numbers come straight from the server's score for the latest ball, so the browser does no cricket maths.
export function ScoreHeader({ match }: { match: MatchDetail }) {
  const last = useLiveMatch((s) => s.balls.at(-1));
  const conn = useLiveMatch((s) => s.conn);
  const pingMs = useLiveMatch((s) => s.pingMs);

  const score = last?.score ?? match.score ?? null;
  const innings = score?.innings ?? match.current_innings;
  const batting = match.innings.find((i) => i.number === innings)?.batting_team ?? match.score?.batting_team ?? match.team_a;
  const where = match.is_demo && innings > 0 ? `Match #${matchNumber(innings)} · Innings ${inningsInMatch(innings)}` : innings > 0 ? `Innings ${innings}` : match.title;

  return (
    <div className="sticky top-0 z-10 border-b border-border-subtle bg-surface-1 px-4 py-3 md:px-6">
      <div className="mx-auto flex max-w-3xl items-start justify-between gap-3">
        <div>
          <p className="text-sm text-secondary">
            {batting} <span aria-hidden="true">·</span> {where}
          </p>
          <p className="tabular font-display text-6xl font-bold leading-none md:text-7xl">
            {score ? `${score.runs}/${score.wickets}` : '0/0'}
            <span className="ml-2 text-2xl font-semibold text-secondary md:text-3xl">({score?.overs ?? '0.0'})</span>
          </p>
          <p className="tabular mt-1 text-sm text-secondary">
            {score ? (
              <>
                CRR {score.run_rate.toFixed(2)}
                {score.target !== null && (
                  <>
                    {' '}
                    · Target {score.target}
                    {score.required_run_rate !== null && ` · RRR ${score.required_run_rate.toFixed(2)}`}
                  </>
                )}
              </>
            ) : (
              'Waiting for the first ball'
            )}
          </p>
        </div>
        <ConnectionStatus state={conn} pingMs={pingMs} />
      </div>
    </div>
  );
}
