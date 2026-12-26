import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { vi } from 'vitest';
import { App } from '../../src/App';
import type { MatchDetail, MatchSummary } from '../../src/types/api';

export function renderAt(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryDelay: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

export const summary = (over: Partial<MatchSummary> = {}): MatchSummary => ({
  id: 'demo', title: 'Krikbuzz Demo League', status: 'live', is_demo: true, format: 'T20', overs_per_innings: 20,
  team_a: 'Mumbai Monsoons', team_b: 'Delhi Dynamos', current_innings: 1, last_seq: 3,
  score: { batting_team: 'Mumbai Monsoons', innings: 1, runs: 3, wickets: 0, overs: '0.3', legal_balls: 3, run_rate: 6, target: null, required_run_rate: null },
  ...over,
});

export const detail = (over: Partial<MatchDetail> = {}): MatchDetail => ({
  ...summary(),
  innings: [{ number: 1, batting_team: 'Mumbai Monsoons', bowling_team: 'Delhi Dynamos', status: 'live', result: null, innings: 1, runs: 3, wickets: 0, overs: '0.3', legal_balls: 3, run_rate: 6, target: null, required_run_rate: null }],
  ...over,
});

export type Req = { method: string; body: unknown; search: string };
type Handler = (req: Req) => Response | object | Promise<Response | object>;

// Answers fetch() by URL path. Anything not listed is a test mistake and fails loudly.
export function mockApi(routes: Record<string, Handler>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), 'http://localhost');
    const handler = routes[url.pathname];
    if (!handler) throw new Error(`Unexpected request in test: ${url.pathname}${url.search}`);
    const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined;
    const out = await handler({ method: init?.method ?? 'GET', body, search: url.search });
    return out instanceof Response ? out : new Response(JSON.stringify(out), { status: 200, headers: { 'Content-Type': 'application/json' } });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

export const apiError = (status: number, code: string) =>
  new Response(JSON.stringify({ error: { code, message: code } }), { status, headers: { 'Content-Type': 'application/json' } });

export const aUser = { id: 'u-1', email: 'priya@example.com', name: 'Priya', role: 'fan' as const, created_at: '2026-12-23T10:00:00.000Z' };
