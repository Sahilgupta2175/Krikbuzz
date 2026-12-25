import { useQuery } from '@tanstack/react-query';
import { ApiError, apiGet } from './api';
import { saveMatchesSnapshot } from './offline-snapshot';
import { useAuth } from '../stores/auth';
import type { ChatMessage, LeaderboardResponse, MatchDetail, MatchSummary, MyPredictions, ServerStatus } from '../types/api';

/** While the server is not answering, ask again this often, so a saved scorecard turns live by itself */
export const RETRY_WHILE_DOWN_MS = 10_000;
const whileDown = (query: { state: { status: string } }) => (query.state.status === 'error' ? RETRY_WHILE_DOWN_MS : false);

// A missing match will not appear by asking again, and with no network a second try only delays the saved scorecard
const retryOnce = (count: number, err: unknown) => !(err instanceof ApiError && err.status === 404) && count < 1 && navigator.onLine !== false;

// Match list. Re-fetched every few seconds so the cards on the home page stay roughly live.
// networkMode 'always': with no network the request should fail so the saved copy is shown, not wait forever.
export const useMatches = () =>
  useQuery({
    queryKey: ['matches'],
    queryFn: ({ signal }) =>
      apiGet<{ matches: MatchSummary[] }>('/api/matches', signal).then((r) => {
        saveMatchesSnapshot(r.matches);
        return r.matches;
      }),
    refetchInterval: 5000,
    networkMode: 'always',
    refetchOnReconnect: true, // 'always' mode turns this off unless asked: it is what brings the page back when the network returns
  });

// Which matches the server is bowling right now. The list itself says "live" from the first ball of a match to its last.
export const useServerStatus = (refetchInterval: number, enabled = true) =>
  useQuery({ queryKey: ['status'], queryFn: ({ signal }) => apiGet<ServerStatus>('/api/status', signal), refetchInterval, enabled });

export const useMatch = (id: string) =>
  useQuery({
    queryKey: ['match', id],
    queryFn: ({ signal }) => apiGet<{ match: MatchDetail }>(`/api/matches/${encodeURIComponent(id)}`, signal).then((r) => r.match),
    networkMode: 'always',
    refetchOnReconnect: true, // 'always' mode turns this off unless asked: it is what brings the page back when the network returns
    refetchInterval: whileDown,
    retry: retryOnce,
  });

// The leaderboard is public. The server pushes a new one after every scored over (see use-live-feed), so asking again
// only matters if a push got lost, or for the rank of a fan below the pushed rows.
export const useLeaderboard = (matchId: string) => {
  const userId = useAuth((s) => s.user?.id ?? null); // "me" differs per fan
  return useQuery({
    queryKey: ['leaderboard', matchId, userId],
    queryFn: ({ signal }) => apiGet<LeaderboardResponse>(`/api/matches/${encodeURIComponent(matchId)}/leaderboard?limit=20`, signal),
    refetchInterval: 60_000,
  });
};

export const useMyPredictions = (matchId: string) => {
  const userId = useAuth((s) => s.user?.id ?? null);
  return useQuery({
    queryKey: ['mine', matchId, userId],
    enabled: userId !== null,
    queryFn: ({ signal }) =>
      apiGet<MyPredictions>(`/api/matches/${encodeURIComponent(matchId)}/predictions/me`, signal),
    // use-live-feed asks again when an over I predicted is scored. This is for when that message got lost.
    refetchInterval: (query) => (query.state.data?.predictions.some((p) => p.status === 'open') ? 30_000 : false),
  });
};

export const fetchChat = (matchId: string, signal?: AbortSignal) =>
  apiGet<{ messages: ChatMessage[] }>(`/api/matches/${encodeURIComponent(matchId)}/chat?limit=50`, signal).then((r) => r.messages);

// The latest messages, loaded when Chat opens and again after an outage. Otherwise new ones arrive over the WebSocket.
export const useChatHistory = (matchId: string) =>
  useQuery({
    queryKey: ['chat', matchId],
    queryFn: ({ signal }) => fetchChat(matchId, signal),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    gcTime: 0, // leaving the tab forgets it, so coming back loads fresh history and fills any gap
  });
