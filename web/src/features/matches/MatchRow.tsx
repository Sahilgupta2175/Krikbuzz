import { Link } from 'react-router';
import { Skyline } from '../../components/Stadium';
import { asText, situation } from '../../lib/situation';
import type { MatchSummary } from '../../types/api';

/** What the list knows about a match, in the words the match page would use */
export function noteOf(m: MatchSummary): string {
  if (!m.score) return m.status === 'scheduled' ? 'Not started yet' : 'No score yet';
  const batting = m.score.batting_team;
  return asText(situation({ score: m.score, batting, bowling: batting === m.team_a ? m.team_b : m.team_a, oversPerInnings: m.overs_per_innings }));
}

export function MatchRow({ match }: { match: MatchSummary }) {
  const s = match.score;
  return (
    <Link to={`/match/${match.id}`} className="group flex items-center gap-4 border-b border-rule py-4 tab:gap-7">
      <Skyline team={match.team_a} className="h-14 w-24 shrink-0 max-sm:hidden tab:h-16 tab:w-32" />
      <span className="min-w-0 flex-1">
        <span className="headline block text-xl tab:text-2xl">
          {match.team_a} <span className="font-normal text-quiet">v</span> {match.team_b}
        </span>
        <span className="mt-0.5 block text-[15px] text-quiet">{noteOf(match)}</span>
      </span>
      {s && (
        <span className="shrink-0 text-2xl font-bold tracking-[-0.05em] tabular-nums tab:text-3xl">
          {`${s.runs}/${s.wickets}`}
        </span>
      )}
      <span className="link shrink-0 text-sm group-hover:decoration-2 max-tab:sr-only">Open match</span>
    </Link>
  );
}
