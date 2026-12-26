import { randomInt, randomUUID } from 'node:crypto';
import { ballPool, pool } from '../../db/pool.js';
import { AppError } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';
import { ballsSince, NotDriverError } from '../matches/balls.repo.js';
import { recordDelivery } from '../matches/balls.service.js';
import { addNextMatch, getMatchForRunner, releaseMatch, takeMatch, type MatchRow } from '../matches/matches.repo.js';
import type { BallMessage } from '../matches/serializers.js';
import { newMatchState, nextDelivery, type SimState, type Step } from './engine.js';
import { DEMO_PAIRINGS, franchiseIndexByName } from './squads.js';
import { hub } from '../realtime/hub.js';

// How long a match stays with a runner that has stopped storing balls (a crash). A clean shutdown releases it at once,
// and a server that starts during a deploy does not wait for either (`takeOver` below).
const MIN_LEASE_MS = 8_000;
// How often a runner that is not driving looks for the other one's balls
const FOLLOW_MS = 500;

export type StartOptions = {
  /** Take the match from the process that drives it, instead of waiting until that one is gone */
  takeOver?: boolean;
};

export type RunnerOptions = {
  minMs: number;
  maxMs: number;
  /** Seed for a brand-new match. Injected in tests so runs are reproducible. */
  seed?: () => number;
  leaseMs?: number;
};

// Drives ONE match: one ball every minMs..maxMs. The simulator state is saved with every ball, so a
// restarted process loads it and continues exactly where it stopped, with seq continuing too.
//
// Several processes can share a database (a Render deploy runs old and new side by side). Only the holder
// of the match's lease bowls; the others follow, passing its balls on to their own fans.
export class MatchRunner {
  private readonly owner = randomUUID();
  private readonly leaseMs: number;
  /** Set only while this runner drives: its state, and the seq that state is based on */
  private cursor: { state: SimState; seq: number } | null = null;
  /** The last seq this process's fans were given */
  private seen: number | null = null;
  private timer: NodeJS.Timeout | null = null;
  // Timer ticks and admin "step" calls share one queue so two balls are never in flight at once
  private queue: Promise<unknown> = Promise.resolve();
  private finished = false;
  private takeFirst = false;
  running = false;
  lastBallAt: number | null = null;

  constructor(
    readonly matchId: string,
    private readonly opts: RunnerOptions,
  ) {
    this.leaseMs = opts.leaseMs ?? Math.max(MIN_LEASE_MS, opts.maxMs * 3);
  }

  private initialState(match: MatchRow): SimState {
    if (match.sim_state) return match.sim_state as SimState;

    // First ball of a match that has no saved state yet
    const pairing = match.is_demo
      ? (DEMO_PAIRINGS[0] as readonly [number, number])
      : ([franchiseIndexByName(match.team_a), franchiseIndexByName(match.team_b)] as const);
    if (pairing[0] === pairing[1] || pairing.includes(-1)) throw new AppError(409, 'UNKNOWN_TEAMS', 'The simulator has no players for these teams');
    return newMatchState({
      seed: this.opts.seed?.() ?? randomInt(2 ** 31),
      innings: match.current_innings + 1,
      matchNumber: 1,
      teams: pairing,
      oversPerInnings: match.overs_per_innings,
      isDemo: match.is_demo,
    });
  }

  // Publishes the balls another process has stored since this one last looked
  private async relay(lastSeq: number): Promise<void> {
    if (this.seen !== null && lastSeq > this.seen) {
      for (const ball of await ballsSince(pool, this.matchId, this.seen, 100)) {
        hub.publish(this.matchId, ball);
        this.seen = ball.seq;
        this.lastBallAt = Date.now();
      }
    } else {
      this.seen = lastSeq;
    }
  }

  // Loads the match. Returns false, after relaying, while another runner holds it.
  private async takeOver(): Promise<boolean> {
    const match = await getMatchForRunner(pool, this.matchId, this.owner);
    if (!match) throw new Error(`Unknown match ${this.matchId}`);
    await this.relay(Number(match.last_seq));
    if (match.held) return false;
    this.cursor = { state: this.initialState(match), seq: Number(match.last_seq) };
    return true;
  }

  // Takes the match from the runner that holds it, and returns how long ago the last ball was. It goes over the
  // connection that stores the balls, so opening it (about 1 s, the database is far away) is done while the other
  // runner still bowls, and the first ball only has to be stored.
  private async takeFromOther(): Promise<number> {
    const match = await takeMatch(ballPool, this.matchId, this.owner);
    if (!match) throw new Error(`Unknown match ${this.matchId}`);
    await this.relay(Number(match.last_seq));
    this.cursor = { state: this.initialState(match), seq: Number(match.last_seq) };
    return match.last_ball_ms;
  }

  private enqueue<T>(job: () => Promise<T>): Promise<T> {
    const run = this.queue.then(job);
    this.queue = run.catch(() => undefined);
    return run;
  }

  /** Records the next delivery now. Returns null once a non-demo match is over, or while another process drives it. */
  stepOnce(): Promise<{ message: BallMessage; step: Step } | null> {
    return this.enqueue(async () => {
      if (this.finished) return null;
      if (!this.cursor && !(await this.takeOver())) return null;
      const { state: before, seq } = this.cursor as { state: SimState; seq: number };
      const step = nextDelivery(before);
      // If this throws, the cursor is untouched and the next tick retries the same ball. If the ball was stored after
      // all and only the answer got lost, that retry is refused (NotDriverError) and takeOver() sends the stored one.
      let message: BallMessage;
      try {
        message = await recordDelivery(this.matchId, step, before, { owner: this.owner, expectedSeq: seq, leaseMs: this.leaseMs });
      } catch (err) {
        if (!(err instanceof NotDriverError)) throw err;
        this.cursor = null; // load again on the next tick
        return null;
      }
      this.cursor = { state: step.after, seq: message.seq };
      this.seen = message.seq;
      this.lastBallAt = Date.now();
      if (step.matchEnded && !before.isDemo) {
        this.finished = true;
        // The match is over either way. If this fails, the next server start adds it.
        await addNextMatch(pool).catch((err) => logger.warn({ err, match_id: this.matchId }, 'sim.next_match_failed'));
      }
      return { message, step };
    });
  }

  start({ takeOver = false }: StartOptions = {}): void {
    if (this.running) return;
    this.running = true;
    this.takeFirst = takeOver;
    this.schedule(0);
  }

  stop(): void {
    this.running = false;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  /** Stops the timer, waits for any ball that is mid-write, then hands the match to whoever is next */
  async shutdown(): Promise<void> {
    this.stop();
    await this.queue;
    if (!this.cursor) return;
    this.cursor = null;
    await releaseMatch(pool, this.matchId, this.owner).catch((err) => logger.warn({ err, match_id: this.matchId }, 'sim.release_failed'));
  }

  isFinished(): boolean {
    return this.finished;
  }

  status() {
    return {
      running: this.running,
      driving: this.cursor !== null,
      finished: this.finished,
      last_ball_age_ms: this.lastBallAt === null ? null : Date.now() - this.lastBallAt,
    };
  }

  private schedule(delayMs: number): void {
    this.timer = setTimeout(() => void this.tick(), delayMs);
  }

  // setTimeout chain instead of setInterval: a slow database never makes ticks pile up (docs/13 section 5.2)
  private async tick(): Promise<void> {
    if (!this.running) return;
    const started = Date.now();
    let following = false;
    try {
      if (this.takeFirst) {
        const lastBallMs = await this.enqueue(() => this.takeFromOther());
        this.takeFirst = false;
        if (this.running) this.schedule(Math.max(0, this.opts.minMs - lastBallMs)); // the first ball keeps the rhythm
        return;
      }
      const result = await this.stepOnce();
      if (result) logger.debug({ match_id: this.matchId, seq: result.message.seq, ms: Date.now() - started }, 'sim.ball');
      else if (this.finished) return this.stop();
      else following = true;
    } catch (err) {
      logger.error({ err, match_id: this.matchId }, 'sim.db_error'); // retry next tick, state untouched
    }
    if (!this.running) return;
    const interval = following ? Math.min(FOLLOW_MS, this.opts.maxMs) : this.opts.minMs + Math.random() * (this.opts.maxMs - this.opts.minMs);
    this.schedule(Math.max(0, interval - (Date.now() - started)));
  }
}
