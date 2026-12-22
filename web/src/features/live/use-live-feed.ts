import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { apiGet, measurePing, wsUrl } from '../../lib/api';
import { LiveClient } from '../../lib/live-client';
import { fetchChat } from '../../lib/queries';
import { useAsk } from '../../stores/ask';
import { useChat } from '../../stores/chat';
import { useLiveMatch } from '../../stores/live-match';
import type { Ball, ChatMessage, MatchDetail } from '../../types/api';

const PING_EVERY_MS = 20_000;
const NOTICE_MS = 4000;
const HISTORY_WITHIN_MS = 5000; // a slow history request must not hold up the live connection

// Keeps the store live for as long as the match page is open. The history the over chart and the scorecard need
// comes over REST first (compressed, one response); the WebSocket then carries on from its last ball. If that
// request fails, the socket replays the history instead, so nothing depends on it.
export function useLiveFeed(matchId: string, since: number): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    const store = useLiveMatch.getState();
    store.reset(matchId, since);
    useChat.getState().reset(matchId);
    useAsk.getState().reset(matchId);

    let noticeTimer: ReturnType<typeof setTimeout> | undefined;
    const ping = () => {
      measurePing().then(store.setPing, () => store.setPing(null));
    };

    const apply = (balls: Ball[]) => {
      const last = balls.at(-1);
      if (!last) return;
      store.applyBall(...balls);
      // A new innings started: re-read the match so the header shows the right batting team
      const known = queryClient.getQueryData<MatchDetail>(['match', matchId]);
      if (known && !known.innings.some((i) => i.number === last.innings)) {
        void queryClient.invalidateQueries({ queryKey: ['match', matchId] });
      }
    };
    const fetchBalls = (after: number, signal?: AbortSignal) =>
      apiGet<{ balls: Ball[] }>(`/api/matches/${encodeURIComponent(matchId)}/balls?since=${after}`, signal).then((r) => r.balls);

    // The server replays missed balls but not chat, so after an outage the page asks for it
    const catchUpChat = (lostAt: string) => {
      const chatIsOpen = queryClient.getQueryState(['chat', matchId]) !== undefined;
      if (chatIsOpen) return void queryClient.invalidateQueries({ queryKey: ['chat', matchId] });
      // On another section only what is new may be added, because all of it is counted on the Chat name
      fetchChat(matchId).then(
        (messages) => {
          if (!left) useChat.getState().merge(messages.filter((m) => m.created_at > lostAt));
        },
        () => {}, // only the count misses out: opening Chat loads everything
      );
    };

    // Balls that arrive before the connection is live again are a replay: held back and applied together
    let live = false;
    let held: Ball[] = [];
    // Server time of the last ball before an outage. shortcut: if play had stopped earlier, messages since that last
    // ball count as new too. Use a time from the server's own messages if that ever matters.
    let lostAt: string | null = null;

    const connect = (from: number) => new LiveClient({
      matchId,
      since: from,
      wsUrl,
      fetchBalls,
      onBall: (ball) => {
        if (live) apply([ball]);
        else held.push(ball);
      },
      onState: (state, detail) => {
        if (live && state !== 'live') lostAt = useLiveMatch.getState().balls.at(-1)?.created_at ?? '';
        live = state === 'live';
        apply(held);
        held = [];
        if (live && lostAt !== null) {
          catchUpChat(lostAt);
          lostAt = null;
        }
        if (state === 'failed') {
          store.fail(detail?.code === 4404 ? 'This match does not exist.' : 'The live connection was refused.');
        } else {
          store.setConn(state);
          if (state === 'live') ping();
        }
      },
      onReady: store.markReady,
      // The server pushed new standings after an over was scored: refresh the board and my own points
      onMessage: (msg) => {
        if (msg.type === 'commentary') return store.applyCommentary(Number(msg.seq), String(msg.text), String(msg.source));
        // The recap of an innings that just ended: re-read the match, which carries it
        if (msg.type === 'innings_summary') return void queryClient.invalidateQueries({ queryKey: ['match', matchId] });
        if (msg.type === 'chat') return useChat.getState().add(msg.message as ChatMessage);
        if (msg.type !== 'leaderboard') return;
        void queryClient.invalidateQueries({ queryKey: ['leaderboard', matchId] });
        void queryClient.invalidateQueries({ queryKey: ['mine', matchId] });
      },
      onCaughtUp: (count) => {
        store.setNotice(`Caught up ${count} ball${count === 1 ? '' : 's'}`);
        clearTimeout(noticeTimer);
        noticeTimer = setTimeout(() => store.setNotice(null), NOTICE_MS);
      },
    });

    let client: LiveClient | undefined;
    let left = false;
    const history = new AbortController();
    const tooSlow = setTimeout(() => history.abort(), HISTORY_WITHIN_MS);
    void fetchBalls(since, history.signal)
      .catch(() => [])
      .then((balls) => {
        clearTimeout(tooSlow);
        if (left) return;
        apply(balls);
        client = connect(balls.at(-1)?.seq ?? since);
        client.start();
      });

    const pingTimer = setInterval(ping, PING_EVERY_MS);
    const goOnline = () => client?.reconnectNow();
    const goOffline = () => client?.notifyOffline();
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);

    return () => {
      left = true;
      clearTimeout(tooSlow);
      history.abort();
      client?.close();
      clearInterval(pingTimer);
      clearTimeout(noticeTimer);
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, [matchId, since, queryClient]);
}
