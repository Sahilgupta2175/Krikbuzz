import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { Banner } from '../../components/Banner';
import { Destinations, type Destination } from '../../components/Destinations';
import { ErrorBoundary } from '../../components/ErrorBoundary';
import { OfflineBanner } from '../../components/OfflineBanner';
import { Fineprint } from '../../components/Fineprint';
import { Panel, Segments } from '../../components/Segments';
import { TopBar } from '../../components/TopBar';
import { formatClock } from '../../lib/format';
import { overParam, type OverRef } from '../../lib/over-ref';
import { useLeaderboard } from '../../lib/queries';
import { asText, situation } from '../../lib/situation';
import { useMedia } from '../../lib/use-media';
import { useTitle } from '../../lib/use-title';
import { ordinal, plural } from '../../lib/words';
import { useAuth } from '../../stores/auth';
import { useChat } from '../../stores/chat';
import { useLiveMatch } from '../../stores/live-match';
import type { MatchDetail } from '../../types/api';
import { AskPanel } from '../ask/AskPanel';
import { Leaderboard } from '../board/Leaderboard';
import { ChatPanel } from '../chat/ChatPanel';
import { MatchesSheet } from '../matches/MatchesSheet';
import { PredictCard } from '../predict/PredictCard';
import { PredictPanel } from '../predict/PredictPanel';
import { useScoredNotices } from '../predict/use-scored-notices';
import { Scorecard } from '../scorecard/Scorecard';
import { CompactBar } from './CompactBar';
import { CopyScore } from './CopyScore';
import { ThisOver } from './Crease';
import { LiveSection } from './LiveSection';
import { ScorePanel } from './ScorePanel';
import { SinceYouLeft } from './SinceYouLeft';
import { WicketAlerts } from './WicketAlerts';
import { useCurrent, useOverChoice } from './use-current';
import { useLiveFeed } from './use-live-feed';
import { useOverHistory } from './use-over-history';
import { useSnapshotSaver } from './use-snapshot-saver';

// Two full innings with extras: the match being played, or the last match while a new one begins
const WINDOW = 300;

// ?tab= in the address, and the destination it belongs to. "board" is older than this design and stays valid.
const TABS = { live: 'live', scorecard: 'scorecard', compare: 'scorecard', predict: 'predict', board: 'predict', chat: 'chat', ask: 'ask' } as const satisfies Record<string, Destination>;
type Tab = keyof typeof TABS;

/** How fresh the numbers are: the time of the last ball and the measured round trip */
function Freshness() {
  const pingMs = useLiveMatch((s) => s.pingMs);
  const asOf = useLiveMatch((s) => s.asOf);
  return (
    <>
      {asOf !== null && ` Updated ${formatClock(asOf)}.`}
      {pingMs !== null && <span title="Round-trip time to the server"> {pingMs} ms to the server.</span>}
    </>
  );
}

/** News that goes away by itself. It lies over the page and takes no room, so nothing moves. */
function News({ matchId, high }: { matchId: string; high: boolean }) {
  useScoredNotices(matchId);
  const notice = useLiveMatch((s) => s.notice);
  return <div role="status">{notice && <p className={`news num ${high ? 'high' : ''}`}>{notice}</p>}</div>;
}

function MyPlace({ matchId }: { matchId: string }) {
  const { data } = useLeaderboard(matchId);
  const myId = useAuth((s) => s.user?.id);
  const me = data?.leaderboard.find((r) => r.user_id === myId) ?? data?.me;
  return me ? <span className="num font-semibold">{`${plural(me.points, 'point')}, ${ordinal(me.rank)}`}</span> : null;
}

/** A sheet is a step in the history, so Back closes it instead of leaving the match */
function useSheet(): [string | null, (name: string) => void, () => void] {
  const [params, setParams] = useSearchParams();
  const { state } = useLocation() as { state: { sheet?: true } | null };
  const navigate = useNavigate();
  const open = (name: string) => setParams((p) => (p.set('sheet', name), p), { state: { sheet: true } });
  const close = () => (state?.sheet ? void navigate(-1) : setParams((p) => (p.delete('sheet'), p), { replace: true }));
  return [params.get('sheet'), open, close];
}

/** True once the score panel has left the top of the window */
function usePanelGone() {
  const [gone, setGone] = useState(false);
  const watch = useCallback((panel: HTMLDivElement | null) => {
    if (!panel || typeof IntersectionObserver === 'undefined') return;
    const seen = new IntersectionObserver(([e]) => setGone(e !== undefined && !e.isIntersecting));
    seen.observe(panel);
    return () => seen.disconnect();
  }, []);
  return [gone, watch] as const;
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
  const history = useOverHistory(match);
  const [, chooseOver] = useOverChoice();
  useTitle(current.score ? `${current.score.runs}/${current.score.wickets} ${asText(situation(current))}` : `${match.team_a} v ${match.team_b}`);

  const [params, setParams] = useSearchParams();
  const asked = params.get('tab');
  const tab: Tab = asked !== null && Object.hasOwn(TABS, asked) ? (asked as Tab) : 'live';
  const place = TABS[tab];
  const [sheet, openSheet, closeSheet] = useSheet();
  const [panelGone, watchPanel] = usePanelGone();
  const beside = useMedia('(width >= 1280px)');
  const signedIn = useAuth((s) => s.user !== null);
  const userId = useAuth((s) => s.user?.id);
  // `?.` because this runs outside the Chat section: one bad message must not take the score down
  const newInChat = useChat((s) => s.messages.filter((m) => m.id > s.seenId && m.user?.id !== userId).length);

  const open = (to: Tab, over?: OverRef) =>
    setParams((p) => {
      if (to === 'live') p.delete('tab');
      else p.set('tab', to);
      if (over) p.set('over', overParam(over));
      return p;
    });
  const go = (to: Destination) => {
    if (to !== place) return open(to);
    if (to === 'live') chooseOver(null);
    else if (tab !== to) open(to);
    window.scrollTo(0, 0);
  };
  const openOnLive = (ref: OverRef) => open('live', ref);

  // Each section keeps its own place on the page while the match is open
  const places = useRef<Partial<Record<Tab, number>>>({});
  useLayoutEffect(() => {
    const kept = places.current;
    window.scrollTo(0, kept[tab] ?? 0);
    const onScroll = () => {
      kept[tab] = window.scrollY;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [tab]);
  useEffect(() => {
    if (asked !== null && tab === 'live') setParams((p) => (p.delete('tab'), p), { replace: true });
  }, [asked, tab, setParams]);

  const onLive = place === 'live';
  const predict = (
    <ErrorBoundary around="extra" resetKey={tab}>
      <PredictCard match={match} current={current} />
    </ErrorBoundary>
  );

  return (
    <div className="match">
      <TopBar className={onLive ? '' : 'only-nav'} actions={<CopyScore current={current} matchId={match.id} />}>
        <Destinations value={place} newInChat={place === 'chat' ? 0 : newInChat} onChange={go} />
      </TopBar>
      <CompactBar current={current} shown={!onLive || panelGone} onOpen={() => (onLive ? window.scrollTo(0, 0) : open('live'))} />
      <ErrorBoundary around="extra" resetKey={match.id}>
        <News matchId={match.id} high={place === 'chat' || place === 'ask'} />
      </ErrorBoundary>
      {/* Screen readers hear key moments (wickets, end of over, new innings), not every ball */}
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </div>
      <main id="main" tabIndex={-1} className={`page outline-none ${onLive ? '' : 'max-lg:pt-20'}`}>
        <h1 className="sr-only">{`${match.team_a} v ${match.team_b}`}</h1>
        <div ref={watchPanel} className={onLive ? '' : 'max-lg:hidden'}>
          <ScorePanel match={match} current={current} onTeam={() => openSheet('matches')} />
        </div>
        <div className="mt-3 empty:hidden lg:mb-4">
          {failure ? (
            <Banner kind="error">{failure}</Banner>
          ) : conn === 'offline' ? (
            <OfflineBanner state="offline" savedAt={asOf} />
          ) : wasOffline && (conn === 'reconnecting' || conn === 'catching_up') ? (
            <OfflineBanner state="back" savedAt={asOf} />
          ) : null}
        </div>
        <div className="cols">
          <Panel id={place}>
            <ErrorBoundary around="section" resetKey={tab}>
              {onLive ? (
                <div className="stack max-lg:mt-3">
                  <ErrorBoundary around="extra" resetKey={match.id}>
                    <SinceYouLeft match={match} onOpen={chooseOver} />
                  </ErrorBoundary>
                  <LiveSection
                    match={match}
                    current={current}
                    history={history}
                    predict={beside ? undefined : predict}
                    onOpen={chooseOver}
                    onAsk={(ref) => open('ask', ref)}
                    onShare={(ref) => {
                      useChat.getState().attach(ref);
                      open('chat');
                    }}
                  />
                  <WicketAlerts match={match} />
                </div>
              ) : place === 'scorecard' ? (
                <Scorecard match={match} current={current} compare={tab === 'compare'} onCompare={(on) => open(on ? 'compare' : 'scorecard')} onOpen={openOnLive} />
              ) : place === 'predict' ? (
                <div className="main">
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                    <Segments label="Predict" options={[{ id: 'predict', label: 'Predict' }, { id: 'board', label: 'Leaderboard' }]} value={tab === 'board' ? 'board' : 'predict'} onChange={open} />
                    {signedIn && <MyPlace matchId={match.id} />}
                  </div>
                  {tab === 'board' ? <Leaderboard matchId={match.id} onPredict={() => open('predict')} /> : <PredictPanel match={match} current={current} />}
                </div>
              ) : place === 'chat' ? (
                <ChatPanel match={match} />
              ) : (
                <AskPanel match={match} />
              )}
            </ErrorBoundary>
          </Panel>
          {beside && (
            <aside className="aside" aria-label="Meanwhile">
              {!onLive && current.overs.length > 0 && (
                <div className="card">
                  <ThisOver current={current} />
                </div>
              )}
              {place !== 'predict' && predict}
            </aside>
          )}
        </div>
        {onLive && (
          <Fineprint>
            {current.matchName}, {current.inningsName ?? 'not started'}.<Freshness />
          </Fineprint>
        )}
      </main>
      {sheet === 'matches' && <MatchesSheet current={match.id} onClose={closeSheet} />}
    </div>
  );
}
