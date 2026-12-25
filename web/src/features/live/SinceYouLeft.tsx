import { useEffect, useState } from 'react';
import { formatWhen } from '../../lib/format';
import { loadMatchSnapshot } from '../../lib/offline-snapshot';
import type { OverRef } from '../../lib/over-ref';
import { plural, shortTeam } from '../../lib/words';
import { useLiveMatch } from '../../stores/live-match';
import type { Ball, MatchDetail } from '../../types/api';

const AWAY_MS = 60_000; // a glance at another tab is not leaving
const FORGET_MS = 6 * 60 * 60_000;
const WORTH_SAYING = 6; // balls bowled since

type Left = { ball: Ball; at: number };

/** Where the reader last left this match: on an earlier visit, or by putting this page in the background */
function useLeft(matchId: string): [Left | null, () => void] {
  const [left, setLeft] = useState<Left | null>(() => {
    const saved = loadMatchSnapshot(matchId);
    const ball = saved?.balls.at(-1);
    const away = saved ? Date.now() - saved.saved_at : 0;
    return saved && ball && away >= AWAY_MS && away < FORGET_MS ? { ball, at: saved.saved_at } : null;
  });
  useEffect(() => {
    let hidden: Left | null = null;
    const onChange = () => {
      const ball = useLiveMatch.getState().balls.at(-1);
      if (document.visibilityState === 'hidden') hidden = ball ? { ball, at: Date.now() } : null;
      else if (hidden && Date.now() - hidden.at >= AWAY_MS) setLeft(hidden);
    };
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);
  return [left, () => setLeft(null)];
}

const GONE_AFTER = 30; // balls watched since coming back

// A returning fan's first question is "what did I miss?". One sentence answers it, and opens the over they left in.
export function SinceYouLeft({ match, onOpen }: { match: MatchDetail; onOpen: (ref: OverRef) => void }) {
  const [left, dismiss] = useLeft(match.id);
  const last = useLiveMatch((s) => s.balls.at(-1));
  const ready = useLiveMatch((s) => s.ready);
  const [backAt, setBackAt] = useState<number | null>(null);
  if (left && last && ready && backAt === null) setBackAt(last.seq);
  if (!left || !last || !ready || last.seq - left.ball.seq < WORTH_SAYING || (backAt !== null && last.seq - backAt >= GONE_AFTER)) return null;

  const { ball } = left;
  const team = match.innings.find((i) => i.number === ball.innings)?.batting_team;
  const wickets = last.score.wickets - ball.score.wickets;
  const news = last.innings === ball.innings ? `${plural(last.score.runs - ball.score.runs, 'run')}${wickets > 0 ? ` and ${plural(wickets, 'wicket')}` : ''} since you left` : 'A new innings has started since you left';

  return (
    <aside aria-label="Since you left" className="card num" style={{ background: 'var(--tint)' }}>
      <p className="h2">{news}</p>
      <p className="mt-0.5">
        You left at {formatWhen(left.at)}, when {team ? shortTeam(team) : 'the score'} {team ? 'were' : 'was'} {`${ball.score.runs}/${ball.score.wickets}`}.
      </p>
      <div className="mt-3.5 flex flex-wrap gap-2">
        <button
          type="button"
          className="btn solid"
          onClick={() => {
            onOpen({ innings: ball.innings, over: ball.over });
            dismiss();
          }}
        >
          Catch up from over {ball.over + 1}
        </button>
        <button type="button" className="btn" onClick={dismiss}>
          Dismiss
        </button>
      </div>
    </aside>
  );
}
