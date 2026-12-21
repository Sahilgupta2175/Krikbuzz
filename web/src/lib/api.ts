// The single HTTP gateway (docs/08 section 4.3): components never call fetch directly.
export const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:8080').replace(/\/$/, '');

// The WebSocket lives on the same host as the API unless VITE_WS_URL says otherwise
const WS_BASE = import.meta.env.VITE_WS_URL ?? `${API_URL.replace(/^http/, 'ws')}/ws`;
export const wsUrl = (matchId: string, since: number) => `${WS_BASE}?matchId=${encodeURIComponent(matchId)}&since=${since}`;

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

// Every API error uses one envelope (docs/06 section 3): { error: { code, message } }
export async function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { signal, headers: { Accept: 'application/json' } });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string } } | null;
    throw new ApiError(res.status, body?.error?.code ?? 'HTTP_ERROR', body?.error?.message ?? `Request failed (${res.status})`);
  }
  return (await res.json()) as T;
}

/** Round-trip time to the API in milliseconds, measured with the cheap liveness endpoint (no database call) */
export async function measurePing(): Promise<number> {
  const started = performance.now();
  const res = await fetch(`${API_URL}/api/health`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`ping failed (${res.status})`);
  return Math.round(performance.now() - started);
}
