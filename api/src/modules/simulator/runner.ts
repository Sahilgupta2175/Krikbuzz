import { randomInt } from 'node:crypto';
import { pool } from '../../db/pool.js';
import { logger } from '../../lib/logger.js';
import { recordDelivery } from '../matches/balls.service.js';
import { getMatchRow } from '../matches/matches.repo.js';
import type { BallMessage } from '../matches/serializers.js';
import { newMatchState, nextDelivery, type SimState, type Step } from './engine.js';
import { DEMO_PAIRINGS, franchiseIndexByName } from './squads.js';

export type RunnerOptions = {
  minMs: number;
  maxMs: number;
  /** Seed for a brand-new match. Injected in tests so runs are reproducible. */
  seed?: () => number;
};

// Drives ONE match: one ball every minMs..maxMs. The simulator state is saved with every ball, so a
// restarted process loads it and continues exactly where it stopped, with seq continuing too.
export class MatchRunner {
  private state: SimState | null = null;
  private timer: NodeJS.Timeout | null = null;
  // Timer ticks and admin "step" calls share one queue so two balls are never in flight at once
  private queue: Promise<unknown> = Promise.resolve();
  private finished = false;
  running = false;
  lastBallAt: number | null = null;

  constructor(
    readonly matchId: string,
    private readonly opts: RunnerOptions,
  ) {}

  private async loadState(): Promise<SimState> {
    const match = await getMatchRow(pool, this.matchId);
    if (!match) throw new Error(`Unknown match ${this.matchId}`);
    if (match.sim_state) return match.sim_state as SimState;

    // First ball of a match that has no saved state yet
    const pairing = match.is_demo
      ? (DEMO_PAIRINGS[0] as readonly [number, number])
      : ([Math.max(0, franchiseIndexByName(match.team_a)), Math.max(1, franchiseIndexByName(match.team_b))] as const);
    return newMatchState({
      seed: this.opts.seed?.() ?? randomInt(2 ** 31),
      innings: match.current_innings + 1,
      matchNumber: 1,
      teams: pairing,
      oversPerInnings: match.overs_per_innings,
      isDemo: match.is_demo,
    });
  }

  /** Records the next delivery now. Returns null once a non-demo match is over. */
  stepOnce(): Promise<{ message: BallMessage; step: Step } | null> {
    const run = this.queue.then(async () => {
      if (this.finished) return null;
      const before = (this.state ??= await this.loadState());
      const step = nextDelivery(before);
      // If this throws, nothing was saved and this.state is untouched, so the next tick retries the same ball
      const message = await recordDelivery(this.matchId, step, before);
      this.state = step.after;
      this.lastBallAt = Date.now();
      if (step.matchEnded && !before.isDemo) this.finished = true;
      return { message, step };
    });
    this.queue = run.catch(() => undefined);
    return run;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.schedule(0);
  }

  stop(): void {
    this.running = false;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  /** Stops the timer and waits for any ball that is mid-write */
  async shutdown(): Promise<void> {
    this.stop();
    await this.queue;
  }

  isFinished(): boolean {
    return this.finished;
  }

  status() {
    return {
      running: this.running,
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
    try {
      const result = await this.stepOnce();
      if (result === null) return this.stop(); // finished
      logger.debug({ match_id: this.matchId, seq: result.message.seq, ms: Date.now() - started }, 'sim.ball');
    } catch (err) {
      logger.error({ err, match_id: this.matchId }, 'sim.db_error'); // retry next tick, state untouched
    }
    if (!this.running) return;
    const interval = this.opts.minMs + Math.random() * (this.opts.maxMs - this.opts.minMs);
    this.schedule(Math.max(0, interval - (Date.now() - started)));
  }
}
