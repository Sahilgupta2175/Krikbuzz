import { Link } from 'react-router';
import { Icon } from '../../components/Icon';
import { asText, situation } from '../../lib/situation';
import { shortTeam } from '../../lib/words';
import type { MatchSummary } from '../../types/api';

/** What the list knows about a match, in the words the match page would use */
export function noteOf(m: MatchSummary): string {
  if (!m.score) return m.status === 'scheduled' ? 'Not started yet' : 'No score yet';
  const batting = m.score.batting_team;
  return asText(situation({ score: m.score, batting, bowling: batting === m.team_a ? m.team_b : m.team_a, oversPerInnings: m.overs_per_innings }));
}

/** Rows of matches: on the landing page, and in the sheet inside a match, where `current` is the open one */
export function MatchList({ matches, current }: { matches: MatchSummary[]; current?: string }) {
  return (
    <ul>
      {matches.map((m) => (
        <li key={m.id}>
          <Link to={`/match/${m.id}`} aria-current={m.id === current ? 'page' : undefined} className="game" style={m.id === current ? { background: 'var(--tint)' } : undefined}>
            <img src="/ball.webp" alt="" className="size-[52px]" />
            <span className="min-w-0">
              <span className="h3 block">
                {shortTeam(m.team_a)} v {shortTeam(m.team_b)}
              </span>
              <span className="small soft block">{noteOf(m)}</span>
            </span>
            <span className="h2 num flex items-center gap-2">
              {m.score && `${m.score.runs}/${m.score.wickets}`}
              {m.id === current && <Icon name="tick" />}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
