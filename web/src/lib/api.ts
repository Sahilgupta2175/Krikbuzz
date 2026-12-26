// The single HTTP gateway (docs/08 section 4.3): components never call fetch directly.
import { useAuth } from '../stores/auth';

export const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:8080').replace(/\/$/, '');

// The WebSocket lives on the same host as the API unless VITE_WS_URL says otherwise
const WS_BASE = import.meta.env.VITE_WS_URL ?? `${API_URL.replace(/^http/, 'ws')}/ws`;
export const wsUrl = (matchId: string, since: number) => `${WS_BASE}?matchId=${encodeURIComponent(matchId)}&since=${since}`;

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    /** Per-field problems of a 400 VALIDATION_ERROR: [{ field, message }] */
    public readonly details: { field: string; message: string }[] = [],
    /** Whole seconds from a 429's Retry-After header */
    public readonly retryAfter?: number,
  ) {
    super(message);
  }
}

type ErrorBody = { error?: { code?: string; message?: string; details?: { field: string; message: string }[] } } | null;

// Every API error uses one envelope (docs/06 section 3): { error: { code, message } }.
// The login token, when there is one, is attached to every request. A 401 on such a request means the
// token has expired or been rejected, so the fan is logged out instead of being stuck with a dead session. A wrong password is
// a 401 too, and says nothing about the session.
async function request<T>(method: 'GET' | 'POST' | 'DELETE', path: string, body?: unknown, signal?: AbortSignal, keepalive?: boolean): Promise<T> {
  const token = useAuth.getState().token;
  const res = await fetch(`${API_URL}${path}`, {
    method,
    signal,
    keepalive,
    headers: {
      Accept: 'application/json',
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as ErrorBody;
    if (res.status === 401 && token && err?.error?.code !== 'INVALID_CREDENTIALS') useAuth.getState().logout();
    const wait = Number(res.headers.get('Retry-After'));
    throw new ApiError(res.status, err?.error?.code ?? 'HTTP_ERROR', err?.error?.message ?? `Request failed (${res.status})`, err?.error?.details, Number.isFinite(wait) && wait > 0 ? wait : undefined);
  }
  return (await res.json()) as T;
}

export const apiGet = <T>(path: string, signal?: AbortSignal) => request<T>('GET', path, undefined, signal);
/** `keepalive`: the request survives the page being closed or put in the background */
export const apiPost = <T>(path: string, body: unknown, keepalive?: boolean) => request<T>('POST', path, body, undefined, keepalive);

export const apiDelete = <T>(path: string, body: unknown) => request<T>('DELETE', path, body);

/** Round-trip time to the API in milliseconds, measured with the cheap liveness endpoint (no database call) */
export async function measurePing(): Promise<number> {
  const started = performance.now();
  const res = await fetch(`${API_URL}/api/health`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`ping failed (${res.status})`);
  return Math.round(performance.now() - started);
}
