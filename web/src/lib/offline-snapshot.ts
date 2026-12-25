// The last scorecard, kept in localStorage so the app still has something to show with no network (B2, docs/03 S9).
// Only public match data goes in: no token, chat, predictions or questions. Everything read back is checked,
// because a damaged or old entry must never crash the page: it is simply treated as "nothing saved".
import type { Ball, MatchDetail, MatchSummary } from '../types/api';

/** Enough for both innings of a match, so the scorecard and the over chart work offline too (about 150 kB) */
export const SNAPSHOT_BALLS = 300;

const matchKey = (id: string) => `krikbuzz:v1:match:${id}`;
const LIST_KEY = 'krikbuzz:v1:matches';

export type MatchSnapshot = { saved_at: number; match: MatchDetail; balls: Ball[] };
export type MatchesSnapshot = { saved_at: number; matches: MatchSummary[] };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function isScore(v: unknown): boolean {
  return isObj(v) && isNum(v.runs) && isNum(v.wickets) && typeof v.overs === 'string' && isNum(v.legal_balls) && isNum(v.run_rate);
}
function isBall(v: unknown): v is Ball {
  return (
    isObj(v) && isNum(v.seq) && isNum(v.innings) && isNum(v.over) && isNum(v.ball_in_over) && typeof v.legal === 'boolean' &&
    isNum(v.runs_bat) && isNum(v.extras) && typeof v.wicket === 'boolean' && typeof v.batter === 'string' && typeof v.non_striker === 'string' && typeof v.bowler === 'string' && isScore(v.score)
  );
}
function isSummary(v: unknown): v is MatchSummary {
  return isObj(v) && typeof v.id === 'string' && typeof v.team_a === 'string' && typeof v.team_b === 'string' && typeof v.status === 'string' && (v.score === null || isScore(v.score));
}
function isMatch(v: unknown, id: string): v is MatchDetail {
  if (!isSummary(v) || v.id !== id) return false;
  const innings = (v as { innings?: unknown }).innings;
  return Array.isArray(innings) && innings.every((i) => isObj(i) && isNum(i.number) && typeof i.batting_team === 'string');
}

function read(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? null : (JSON.parse(raw) as unknown);
  } catch {
    return null; // unreadable JSON, or storage blocked
  }
}
function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage full or blocked (private mode): being offline-capable is a bonus, never a reason to fail
  }
}

export function saveMatchSnapshot(match: MatchDetail, balls: Ball[], now: number = Date.now()): void {
  write(matchKey(match.id), { saved_at: now, match, balls: balls.slice(-SNAPSHOT_BALLS) } satisfies MatchSnapshot);
}

export function loadMatchSnapshot(id: string): MatchSnapshot | null {
  const v = read(matchKey(id));
  if (!isObj(v) || !isNum(v.saved_at) || !isMatch(v.match, id) || !Array.isArray(v.balls) || !v.balls.every(isBall)) return null;
  return { saved_at: v.saved_at, match: v.match, balls: v.balls };
}

export function saveMatchesSnapshot(matches: MatchSummary[], now: number = Date.now()): void {
  write(LIST_KEY, { saved_at: now, matches } satisfies MatchesSnapshot);
}

export function loadMatchesSnapshot(): MatchesSnapshot | null {
  const v = read(LIST_KEY);
  if (!isObj(v) || !isNum(v.saved_at) || !Array.isArray(v.matches) || !v.matches.every(isSummary)) return null;
  return { saved_at: v.saved_at, matches: v.matches };
}

/** The match this device saved last: what `/me` is about */
export function loadLastMatchId(): string | null {
  let last: { id: string; at: number } | null = null;
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(matchKey(''))) continue;
      const saved = read(key);
      if (isObj(saved) && isNum(saved.saved_at) && saved.saved_at > (last?.at ?? 0)) last = { id: key.slice(matchKey('').length), at: saved.saved_at };
    }
  } catch {
    return null; // storage blocked
  }
  return last?.id ?? null;
}
