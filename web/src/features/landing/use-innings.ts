import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { apiGet } from '../../lib/api';
import { wholeInnings } from '../../lib/innings';
import type { Ball, MatchSummary } from '../../types/api';

const WINDOW = 150; // one innings with its extras

/** The innings being played, from its first ball, for the working parts of the landing page. Empty: nothing to show. */
export function useInningsSoFar(match: MatchSummary | undefined): Ball[] {
  const client = useQueryClient();
  const key = ['landing-balls', match?.id];
  const { data } = useQuery({
    queryKey: key,
    enabled: match?.score != null,
    // Only what is new since the last time, so asking often costs little
    queryFn: async ({ signal }) => {
      const kept = client.getQueryData<Ball[]>(key) ?? [];
      const since = kept.at(-1)?.seq ?? Math.max(0, (match?.last_seq ?? 0) - WINDOW);
      const { balls } = await apiGet<{ balls: Ball[] }>(`/api/matches/${encodeURIComponent(match?.id ?? '')}/balls?since=${since}`, signal);
      return balls.length === 0 ? kept : [...kept, ...balls].slice(-2 * WINDOW);
    },
    refetchInterval: match?.status === 'live' ? 5000 : false,
  });
  return useMemo(() => {
    const now = data?.at(-1)?.innings;
    return data && now !== undefined && wholeInnings(data).includes(now) ? data.filter((b) => b.innings === now) : [];
  }, [data]);
}
