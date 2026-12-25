import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Banner } from '../../components/Banner';
import { ErrorBoundary } from '../../components/ErrorBoundary';
import { OfflineBanner } from '../../components/OfflineBanner';
import { Page } from '../../components/Page';
import { TabList, TabPanel, type TabDef } from '../../components/Tabs';
import { formatClock } from '../../lib/format';
import { overParam, type OverRef } from '../../lib/over-ref';
import { asText, situation } from '../../lib/situation';
import { useTitle } from '../../lib/use-title';
import { useAuth } from '../../stores/auth';
import { useChat } from '../../stores/chat';
import { useLiveMatch } from '../../stores/live-match';
import type { MatchDetail } from '../../types/api';
import { AskPanel } from '../ask/AskPanel';
import { BoardPanel } from '../board/BoardPanel';
import { ChatPanel } from '../chat/ChatPanel';
import { PredictPanel } from '../predict/PredictPanel';
import { useScoredNotices } from '../predict/use-scored-notices';
import { Scorecard } from '../scorecard/Scorecard';
import { ChaseStrip } from './ChaseStrip';
import { CopyScore } from './CopyScore';
import { LiveSection } from './LiveSection';
import { ScoreHero } from './ScoreHero';
import { SinceYouLeft } from './SinceYouLeft';
import { WicketAlerts } from './WicketAlerts';
import { useCurrent, useOverChoice } from './use-current';
import { useLiveFeed } from './use-live-feed';
import { useSnapshotSaver } from './use-snapshot-saver';

// Two full innings with extras: the match being played, or the last match while a new one begins
const WINDOW = 300;

const TABS: TabDef[] = [
  { id: 'live', label: 'Live' },
  { id: 'scorecard', label: 'Scorecard' },
  { id: 'predict', label: 'Predict' },
  { id: 'chat', label: 'Chat' },
  { id: 'ask', label: 'Ask' },
  { id: 'board', label: 'Board' },
];

/** How fresh the numbers are, in the footer: the measured round trip and the time of the last ball */
function Freshness() {
  const pingMs = useLiveMatch((s) => s.pingMs);
  const asOf = useLiveMatch((s) => s.asOf);
  return (
    <p className="tabular-nums">
      {asOf !== null && `Updated ${formatClock(asOf)}`}
      {pingMs !== null && <span title="Round-trip time to the server">{asOf !== null && ', '}{pingMs} ms to the server</span>}
    </p>
  );
}

/** News that goes away by itself: "Caught up 5 balls", "You scored +10". It lies over the page and takes no room, so nothing moves. */
function News({ matchId }: { matchId: string }) {
  useScoredNotices(matchId);
  const notice = useLiveMatch((s) => s.notice);
  return (
    <div role="status" className="pointer-events-none sticky top-0 z-10 h-0">
      {notice && <p className="mx-auto w-fit max-w-full animate-fade border border-t-0 border-ink bg-sage px-3 py-1 text-sm font-bold tabular-nums">{notice}</p>}
    </div>
  );
}

export function LiveView({ match }: { match: MatchDetail }) {
  // Captured once when the page opens: later refetches of the match must not restart the connection
  const [since] = useState(() => Math.max(0, match.last_seq - WINDOW));
  useLiveFeed(match.id, since);
  useSnapshotSaver(match);

  const failure = useLiveMatch((s) => s.failure);
  const announcement = useLiveMatch((s) => s.announcement);
  const conn = useLiveMatch((s) => s.conn);
  const asOf = useLiveMatch((s) => s.asOf);
  const wasOffline = useLiveMatch((s) => s.wasOffline);
  const current = useCurrent(match);
  const [, chooseOver] = useOverChoice();
  useTitle(current.score ? `${current.score.runs}/${current.score.wickets} ${asText(situation(current))}` : `${match.team_a} v ${match.team_b}`);

  // The section lives in the URL (?tab=predict) so it can be linked to and the back button works
  const [params, setParams] = useSearchParams();
  const asked = params.get('tab');
  const tab = TABS.some((t) => t.id === asked) ? (asked as string) : 'live';
  const userId = useAuth((s) => s.user?.id);
  // `?.` because this runs outside the Chat section: one bad message must not take the score down
  const newInChat = useChat((s) => s.messages.filter((m) => m.id > s.seenId && m.user?.id !== userId).length);
  const tabs = TABS.map((t) => (t.id === 'chat' && tab !== 'chat' ? { ...t, count: newInChat } : t));
  const open = (id: string, over?: OverRef) =>
    setParams(
      (p) => {
        if (id === 'live') p.delete('tab');
        else p.set('tab', id);
        if (over) p.set('over', overParam(over));
        return p;
      },
      { replace: true },
    );

  // A new section starts at its top, not wherever the last one was scrolled to
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab]);

  return (
    <Page docked meta={`${match.title} / ${current.matchName}`} actions={<CopyScore current={current} matchId={match.id} />} note={<Freshness />}>
      <nav aria-label="Match">
        <TabList tabs={tabs} value={tab} onChange={(id) => open(id)} />
      </nav>
      {/* Screen readers hear key moments (wickets, end of over, new innings), not every ball */}
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </div>
      <main id="main" tabIndex={-1} className="outline-none">
        {tab === 'live' && <ScoreHero match={match} current={current} />}
        {/* Off the Live section the strip stays at the top, and the news hangs under it. On Live the news stays at the top by itself. */}
        <div className={tab === 'live' ? 'contents' : 'sticky top-0 z-10'}>
          <ChaseStrip current={current} withScore={tab !== 'live'} />
          <ErrorBoundary around="extra" resetKey={match.id}>
            <News matchId={match.id} />
          </ErrorBoundary>
        </div>
        <div className="empty:hidden space-y-3 py-4">
          {failure && <Banner kind="error">{failure}</Banner>}
          {conn === 'offline' && <OfflineBanner state="offline" savedAt={asOf} />}
          {wasOffline && (conn === 'reconnecting' || conn === 'catching_up') && <OfflineBanner state="back" savedAt={asOf} />}
        </div>
        <TabPanel value={tab}>
          <ErrorBoundary around="section" resetKey={tab}>
            {tab === 'scorecard' ? (
              <Scorecard match={match} />
            ) : tab === 'predict' ? (
              <PredictPanel match={match} current={current} />
            ) : tab === 'chat' ? (
              <ChatPanel match={match} />
            ) : tab === 'ask' ? (
              <AskPanel match={match} />
            ) : tab === 'board' ? (
              <BoardPanel matchId={match.id} onPredict={() => open('predict')} />
            ) : (
              <>
                <SinceYouLeft match={match} onOpen={chooseOver} />
                <WicketAlerts match={match} />
                <LiveSection
                  match={match}
                  current={current}
                  onAsk={(ref) => open('ask', ref)}
                  onShare={(ref) => {
                    useChat.getState().attach(ref);
                    open('chat');
                  }}
                />
              </>
            )}
          </ErrorBoundary>
        </TabPanel>
      </main>
    </Page>
  );
}
