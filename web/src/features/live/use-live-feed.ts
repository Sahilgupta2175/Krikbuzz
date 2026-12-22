import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { apiGet, measurePing, wsUrl } from '../../lib/api';
import { LiveClient } from '../../lib/live-client';
import { useAsk } from '../../stores/ask';
import { useChat } from '../../stores/chat';
import { useLiveMatch } from '../../stores/live-match';
import type { Ball, ChatMessage, MatchDetail } from '../../types/api';

const PING_EVERY_MS = 20_000;
const NOTICE_MS = 4000;

// Connects the store to the live WebSocket for as long as the match page is open.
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

    const client = new LiveClient({
      matchId,
      since,
      wsUrl,
      fetchBalls: (after) => apiGet<{ balls: Ball[] }>(`/api/matches/${encodeURIComponent(matchId)}/balls?since=${after}`).then((r) => r.balls),
      onBall: (ball) => {
        store.applyBall(ball);
        // A new innings started: re-read the match so the header shows the right batting team
        const known = queryClient.getQueryData<MatchDetail>(['match', matchId]);
        if (known && !known.innings.some((i) => i.number === ball.innings)) {
          void queryClient.invalidateQueries({ queryKey: ['match', matchId] });
        }
      },
      onState: (state, detail) => {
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
    client.start();

    const pingTimer = setInterval(ping, PING_EVERY_MS);
    const goOnline = () => client.reconnectNow();
    const goOffline = () => client.notifyOffline();
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);

    return () => {
      client.close();
      clearInterval(pingTimer);
      clearTimeout(noticeTimer);
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, [matchId, since, queryClient]);
}
