import { Link } from 'react-router';
import { LiveBadge } from '../../components/LiveBadge';
import { matchNumber } from '../../lib/format';
import type { MatchSummary } from '../../types/api';

export function MatchCard({ match }: { match: MatchSummary }) {
  const s = match.score;
  return (
    <Link
      to={`/match/${match.id}`}
      className="block rounded-md border border-border-subtle bg-surface-1 p-4 hover:bg-surface-2"
    >
      <div className="flex items-center justify-between gap-3">
        <LiveBadge status={match.status} />
        <span className="text-sm text-secondary">
          {match.is_demo && s ? `Match #${matchNumber(s.innings)}` : match.format}
        </span>
      </div>
      <p className="mt-3 font-medium text-primary">
        {match.team_a} <span className="text-secondary">v</span> {match.team_b}
      </p>
      {s ? (
        <p className="tabular mt-1 text-secondary">
          <span className="font-display text-3xl font-bold text-primary">
            {s.runs}/{s.wickets}
          </span>{' '}
          ({s.overs}) · {s.batting_team} · CRR {s.run_rate.toFixed(2)}
        </p>
      ) : (
        <p className="mt-1 text-sm text-secondary">{match.status === 'scheduled' ? 'Not started yet' : 'No score yet'}</p>
      )}
      <p className="mt-3 text-sm font-medium text-accent">Open match →</p>
    </Link>
  );
}
