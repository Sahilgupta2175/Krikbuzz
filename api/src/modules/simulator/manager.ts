import { env } from '../../config/env.js';
import { pool } from '../../db/pool.js';
import { AppError } from '../../lib/errors.js';
import { getMatchRow, matchesToResume, setSimRunning } from '../matches/matches.repo.js';
import { MatchRunner, type StartOptions } from './runner.js';

export type SimAction = 'start' | 'stop' | 'step';
export type SimResult = {
  match_id: string;
  status: 'running' | 'paused' | 'completed';
  last_seq: number;
  balls_added: number;
};

const MAX_ADMIN_SIMULATIONS = 3; // protects the free tiers of the host and the database

// Owns one MatchRunner per match: the always-live demo plus anything an admin starts.
export class SimulatorManager {
  private readonly runners = new Map<string, MatchRunner>();

  private runner(matchId: string): MatchRunner {
    let r = this.runners.get(matchId);
    if (!r) {
      r = new MatchRunner(matchId, { minMs: env.SIM_BALL_MIN_MS, maxMs: env.SIM_BALL_MAX_MS });
      this.runners.set(matchId, r);
    }
    return r;
  }

  startDemo(options?: StartOptions): void {
    this.runner('demo').start(options);
  }

  /** After a restart, the matches an admin had started go on until he stops them */
  async resume(options?: StartOptions): Promise<void> {
    for (const id of await matchesToResume(pool, MAX_ADMIN_SIMULATIONS)) this.runner(id).start(options);
  }

  status() {
    return Object.fromEntries([...this.runners].map(([id, r]) => [id, r.status()]));
  }

  async stopAll(): Promise<void> {
    await Promise.all([...this.runners.values()].map((r) => r.shutdown()));
  }

  // Admin control for POST /api/matches/:id/simulate (docs/06 C11)
  async command(matchId: string, action: SimAction, balls = 1): Promise<SimResult> {
    const match = await getMatchRow(pool, matchId);
    if (!match) throw new AppError(404, 'MATCH_NOT_FOUND', 'No such match');
    const runner = this.runner(matchId);
    const completed = match.status === 'completed' || runner.isFinished();

    let added = 0;
    if (action === 'stop') {
      if (match.is_demo) throw new AppError(409, 'DEMO_ALWAYS_LIVE', 'The demo match is always live and cannot be stopped');
      runner.stop();
      await setSimRunning(pool, matchId, false);
    } else if (completed) {
      throw new AppError(409, 'MATCH_COMPLETED', 'This match has finished');
    } else if (action === 'start') {
      const activeAdminRuns = [...this.runners.values()].filter((r) => r.running && r.matchId !== 'demo').length;
      if (!runner.running && !match.is_demo && activeAdminRuns >= MAX_ADMIN_SIMULATIONS) {
        throw new AppError(409, 'TOO_MANY_SIMULATIONS', `At most ${MAX_ADMIN_SIMULATIONS} simulations can run at once`);
      }
      runner.start();
      if (!match.is_demo) await setSimRunning(pool, matchId, true);
    } else {
      for (let i = 0; i < balls; i++) {
        if (!(await runner.stepOnce())) break;
        added++;
      }
    }

    const fresh = (await getMatchRow(pool, matchId)) as NonNullable<Awaited<ReturnType<typeof getMatchRow>>>;
    const status = fresh.status === 'completed' || runner.isFinished() ? 'completed' : runner.running ? 'running' : 'paused';
    return { match_id: matchId, status, last_seq: Number(fresh.last_seq), balls_added: added };
  }
}

export const simulator = new SimulatorManager();
