import { useQuery } from '@tanstack/react-query';
import { ApiError, apiGet } from './api';
import type { MatchDetail, MatchSummary } from '../types/api';

// Match list. Re-fetched every few seconds so the cards on the home page stay roughly live.
export const useMatches = () =>
  useQuery({
    queryKey: ['matches'],
    queryFn: ({ signal }) => apiGet<{ matches: MatchSummary[] }>('/api/matches', signal).then((r) => r.matches),
    refetchInterval: 5000,
  });

export const useMatch = (id: string) =>
  useQuery({
    queryKey: ['match', id],
    queryFn: ({ signal }) => apiGet<{ match: MatchDetail }>(`/api/matches/${encodeURIComponent(id)}`, signal).then((r) => r.match),
    // a missing match will not appear by asking again
    retry: (count, err) => !(err instanceof ApiError && err.status === 404) && count < 1,
  });
