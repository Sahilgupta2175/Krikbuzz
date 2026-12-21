import { useState } from 'react';
import { useLiveMatch } from '../../stores/live-match';
import type { MatchDetail } from '../../types/api';
import { Banner } from '../../components/Banner';
import { Feed } from './Feed';
import { ScoreHeader } from './ScoreHeader';
import { ThisOver } from './ThisOver';
import { useLiveFeed } from './use-live-feed';

// Only the last stretch of a long match is loaded on open. Older balls are one REST call away if ever needed.
const WINDOW = 60;

export function LiveView({ match }: { match: MatchDetail }) {
  // Captured once when the page opens: later refetches of the match must not restart the connection
  const [since] = useState(() => Math.max(0, match.last_seq - WINDOW));
  useLiveFeed(match.id, since);

  const notice = useLiveMatch((s) => s.notice);
  const failure = useLiveMatch((s) => s.failure);
  const announcement = useLiveMatch((s) => s.announcement);

  return (
    <>
      <ScoreHeader match={match} />
      {/* Screen readers hear key moments (wickets, end of over, new innings), not every ball */}
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </div>
      <main id="main" tabIndex={-1} className="mx-auto max-w-3xl space-y-4 px-4 py-4 md:px-6">
        {failure && <Banner kind="error">{failure}</Banner>}
        {notice && <Banner kind="info">{notice}</Banner>}
        <ThisOver />
        <Feed />
      </main>
    </>
  );
}
