import { create } from 'zustand';
import { describeBall } from '../lib/ball';
import type { ConnState } from '../lib/live-client';
import type { Ball } from '../types/api';

export type { ConnState };

const MAX_BALLS = 600; // four innings: this match and the last one. Keeps memory flat on a match that never ends.

type LiveState = {
  matchId: string | null;
  /** Oldest to newest, strictly increasing seq */
  balls: Ball[];
  lastSeq: number;
  conn: ConnState;
  /** True once the first replay finished, so the page can stop showing skeletons */
  ready: boolean;
  pingMs: number | null;
  notice: string | null;
  /** Text for the screen-reader live region. Changes on key moments only, not on every ball. */
  announcement: string;
  failure: string | null;
  /** When the numbers on screen were last updated (ms), for "offline, as of 20:14" */
  asOf: number | null;
  /** When the last ball was bowled (ms). For a ball that came in live this device's own clock, which may be wrong but never disagrees with itself */
  lastBallAt: number | null;
  /** The connection went offline at some point since it was last live, so "back online" is true news */
  wasOffline: boolean;

  reset: (matchId: string, since: number) => void;
  /** Oldest first. A replay is handed over in one call, so the page renders once and not once per ball. */
  applyBall: (...balls: Ball[]) => void;
  /** The AI line for a ball arrives after the ball itself, as its own message */
  applyCommentary: (seq: number, text: string, source: string) => void;
  /** Shows a saved scorecard with no connection (the page was opened offline) */
  restore: (matchId: string, balls: Ball[], savedAt: number, conn: ConnState) => void;
  setConn: (conn: ConnState) => void;
  setPing: (ms: number | null) => void;
  setNotice: (notice: string | null) => void;
  markReady: () => void;
  fail: (message: string) => void;
};

const scoreWords = (b: Ball) => `${b.score.runs} for ${b.score.wickets}, ${b.score.overs} overs`;

// Key moments only: announcing every ball every 2.5 seconds would drown a screen-reader user (docs/03 section 11)
function announce(prev: Ball | undefined, b: Ball): string | null {
  if (b.wicket) return `${describeBall(b)}. ${scoreWords(b)}`;
  if (prev && prev.innings !== b.innings) return `New innings. ${scoreWords(b)}`;
  if (b.legal && b.ball_in_over === 6) return `End of over ${b.over + 1}. ${scoreWords(b)}`;
  return null;
}

export const useLiveMatch = create<LiveState>((set) => ({
  matchId: null,
  balls: [],
  lastSeq: 0,
  conn: 'connecting',
  ready: false,
  pingMs: null,
  notice: null,
  announcement: '',
  failure: null,
  asOf: null,
  lastBallAt: null,
  wasOffline: false,

  reset: (matchId, since) =>
    set({ matchId, balls: [], lastSeq: since, conn: 'connecting', ready: false, pingMs: null, notice: null, announcement: '', failure: null, asOf: null, lastBallAt: null, wasOffline: false }),

  restore: (matchId, balls, savedAt, conn) =>
    set({ matchId, balls, lastSeq: balls.at(-1)?.seq ?? 0, conn, ready: true, pingMs: null, notice: null, announcement: '', failure: null, asOf: savedAt, wasOffline: true }),

  applyBall: (...incoming) =>
    set((s) => {
      const fresh = incoming.filter((b) => b.seq > s.lastSeq); // the rest we already have
      const last = fresh.at(-1);
      if (!last) return s;
      const balls = [...s.balls, ...fresh].slice(-MAX_BALLS);
      const lastBallAt = s.conn === 'live' ? Date.now() : Date.parse(last.created_at);
      return { balls, lastSeq: last.seq, announcement: announce(balls.at(-2), last) ?? s.announcement, asOf: Date.now(), lastBallAt };
    }),

  applyCommentary: (seq, text, source) =>
    set((s) => {
      const i = s.balls.findIndex((b) => b.seq === seq);
      if (i < 0 || s.balls[i]?.commentary) return s; // unknown ball, or it already has its line
      const balls = s.balls.slice();
      balls[i] = { ...(balls[i] as Ball), commentary: text, commentary_source: source };
      return { balls };
    }),

  setConn: (conn) => set((s) => ({ conn, wasOffline: conn === 'offline' ? true : conn === 'live' ? false : s.wasOffline })),
  setPing: (pingMs) => set({ pingMs }),
  setNotice: (notice) => set({ notice }),

  markReady: () =>
    set((s) => {
      const last = s.balls.at(-1);
      return { ready: true, announcement: s.announcement || (last ? scoreWords(last) : '') };
    }),

  fail: (failure) => set({ failure, conn: 'failed' }),
}));
