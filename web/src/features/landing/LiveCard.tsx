import { Link } from 'react-router';
import { equation, progress } from '../../lib/chase';
import type { Situation } from '../../lib/situation';
import { shortTeam } from '../../lib/words';
import type { MatchSummary } from '../../types/api';

/** The match being played now, in the shape of the score panel */
export function LiveCard({ match, state }: { match: MatchSummary; state: MatchSummary['status'] | 'paused' }) {
  const { score } = match;
  const batting = score?.batting_team ?? match.team_a;
  const s: Situation = { score, batting, bowling: batting === match.team_a ? match.team_b : match.team_a, oversPerInnings: match.overs_per_innings };
  const { share, label } = progress(s, null);
  return (
    <article>
      <div className="flex items-center justify-between gap-3">
        <h2 className="h3">
          {shortTeam(match.team_a)} v {shortTeam(match.team_b)}
        </h2>
        <p className={`status ${state === 'live' ? '' : 'bars'}`}>
          <i aria-hidden="true" />
          {{ live: 'Live', paused: 'Paused', scheduled: 'Upcoming', completed: 'Finished' }[state]}
        </p>
      </div>
      {score && (
        <p className="num mt-1 text-[3.25rem] leading-none font-semibold tracking-tight">
          {`${score.runs}/${score.wickets}`} <span className="soft text-base font-normal tracking-normal">{score.overs} overs</span>
        </p>
      )}
      <p className="h2 num mt-2">{score ? equation(s) : 'Not started yet'}</p>
      {score && (
        <div role="img" aria-label={label} className="chase">
          <i style={{ width: `${share * 100}%` }} />
        </div>
      )}
      <Link to={`/match/${match.id}`} className="text">
        Open the match<span className="sr-only">: {match.team_a} v {match.team_b}</span>
      </Link>
    </article>
  );
}
