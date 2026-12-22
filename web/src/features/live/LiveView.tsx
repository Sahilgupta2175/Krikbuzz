import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { Banner } from '../../components/Banner';
import { OfflineBanner } from '../../components/OfflineBanner';
import { Tabs, type TabDef } from '../../components/Tabs';
import { useLiveMatch } from '../../stores/live-match';
import type { MatchDetail } from '../../types/api';
import { AskPanel } from '../ask/AskPanel';
import { BoardPanel } from '../board/BoardPanel';
import { ChatPanel } from '../chat/ChatPanel';
import { PredictPanel } from '../predict/PredictPanel';
import { useScoredNotices } from '../predict/use-scored-notices';
import { Feed } from './Feed';
import { ScoreHeader } from './ScoreHeader';
import { SummaryCard } from './SummaryCard';
import { ThisOver } from './ThisOver';
import { useLiveFeed } from './use-live-feed';
import { useSnapshotSaver } from './use-snapshot-saver';

// Only the last stretch of a long match is loaded on open. Older balls are one REST call away if ever needed.
const WINDOW = 60;

const TABS: TabDef[] = [
  { id: 'live', label: 'Live' },
  { id: 'predict', label: 'Predict' },
  { id: 'chat', label: 'Chat' },
  { id: 'ask', label: 'Ask' },
  { id: 'board', label: 'Board' },
];

export function LiveView({ match }: { match: MatchDetail }) {
  // Captured once when the page opens: later refetches of the match must not restart the connection
  const [since] = useState(() => Math.max(0, match.last_seq - WINDOW));
  useLiveFeed(match.id, since);
  useScoredNotices(match.id);
  useSnapshotSaver(match);

  const notice = useLiveMatch((s) => s.notice);
  const failure = useLiveMatch((s) => s.failure);
  const announcement = useLiveMatch((s) => s.announcement);
  const conn = useLiveMatch((s) => s.conn);
  const asOf = useLiveMatch((s) => s.asOf);
  const wasOffline = useLiveMatch((s) => s.wasOffline);

  // The tab lives in the URL (?tab=predict) so it can be linked to and the back button works
  const [params, setParams] = useSearchParams();
  const asked = params.get('tab');
  const tab = TABS.some((t) => t.id === asked) ? (asked as string) : 'live';
  const setTab = (id: string) => setParams(id === 'live' ? {} : { tab: id }, { replace: true });

  return (
    <>
      <ScoreHeader match={match} />
      {/* Screen readers hear key moments (wickets, end of over, new innings), not every ball */}
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </div>
      <main id="main" tabIndex={-1} className="mx-auto max-w-3xl space-y-4 px-4 py-4 pb-24 md:px-6 md:pb-6">
        {failure && <Banner kind="error">{failure}</Banner>}
        {conn === 'offline' && <OfflineBanner state="offline" savedAt={asOf} />}
        {wasOffline && (conn === 'reconnecting' || conn === 'catching_up') && <OfflineBanner state="back" savedAt={asOf} />}
        {notice && <Banner kind="info">{notice}</Banner>}
        <Tabs
          tabs={TABS}
          value={tab}
          onChange={setTab}
          panelFor={(id) =>
            id === 'predict' ? (
              <PredictPanel match={match} />
            ) : id === 'chat' ? (
              <ChatPanel matchId={match.id} />
            ) : id === 'ask' ? (
              <AskPanel matchId={match.id} />
            ) : id === 'board' ? (
              <BoardPanel matchId={match.id} />
            ) : (
              <>
                <ThisOver />
                <SummaryCard match={match} />
                <Feed />
              </>
            )
          }
        />
      </main>
    </>
  );
}
