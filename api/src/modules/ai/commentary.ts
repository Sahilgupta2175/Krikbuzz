// Per-ball commentary (M6a, docs/12 section 3). It runs AFTER a ball is stored and sent, so it can never delay
// or block the feed. The LLM sees only that one ball's fields; its line must pass the guard and the word
// list, otherwise a template line built from the same fields is used. Every ball ends up with a line.
import type { Pool } from 'pg';
import { pool as defaultPool } from '../../db/pool.js';
import { logger } from '../../lib/logger.js';
import { wordlistVerdict } from '../chat/wordlist.js';
import { ballsSince } from '../matches/balls.repo.js';
import type { BallMessage } from '../matches/serializers.js';
import { hub as defaultHub, type Hub } from '../realtime/hub.js';
import type { LlmBudget } from './budget.js';
import { llm as defaultLlm, llmBudget as defaultBudget, type LlmClient } from './llm-client.js';
import { passesGuard } from './number-guard.js';
import { templateCommentary, type CommentaryBall } from './templates.js';

export type CommentaryMessage = { type: 'commentary'; match_id: string; seq: number; text: string; source: 'llm' | 'template' };

const SYSTEM = `You are a lively cricket commentator. Write ONE line (max 25 words) describing a single delivery.
Rules:
- Use ONLY the facts in the JSON. Do not add statistics, records, history, or predictions.
- Every number you write must appear in the JSON, written as digits.
- Mention only the players named in the JSON. A run out is not the bowler's wicket.
- Do not describe the shot, the line or length, the fielding or the crowd: the JSON does not hold them.
- No emojis, hashtags, or quotation marks. Plain text only.`;

const CONCURRENCY = 2;
const MAX_QUEUE = 10;
const LLM_TIMEOUT_MS = 2500;
const MAX_CHARS = 160;

export function toCommentaryBall(b: BallMessage): CommentaryBall {
  return {
    seq: b.seq, over: b.over, ball_in_over: b.ball_in_over, legal: b.legal, runs_bat: b.runs_bat, extras: b.extras,
    extra_type: b.extra_type as CommentaryBall['extra_type'], wicket: b.wicket, dismissal: b.dismissal,
    batter: b.batter, bowler: b.bowler, score: { runs: b.score.runs, wickets: b.score.wickets, overs: b.score.overs },
  };
}

/** The facts the LLM may use for one delivery, and the only numbers and names its line may contain */
export function ballFacts(b: CommentaryBall) {
  return {
    over: b.score.overs, bowler: b.bowler, batter: b.batter, runs_bat: b.runs_bat, extras: b.extras,
    extra_type: b.extra_type, wicket: b.wicket, dismissal: b.dismissal, score_after: `${b.score.runs}/${b.score.wickets}`,
  };
}

function cleanLine(reply: string): string {
  return ((reply.split('\n')[0] ?? '').replace(/["“”*_`#]/g, '').replace(/\s+/g, ' ').trim()).slice(0, MAX_CHARS);
}

export type CommentaryDeps = {
  llm?: Pick<LlmClient, 'configured' | 'complete'>;
  budget?: Pick<LlmBudget, 'allowCommentary'>;
  hub?: Pick<Hub, 'publish' | 'subscriberCount'>;
  db?: Pick<Pool, 'query'>;
};

export function createCommentary(deps: CommentaryDeps = {}) {
  const llm = deps.llm ?? defaultLlm;
  const budget = deps.budget ?? defaultBudget;
  const hub = deps.hub ?? defaultHub;
  const db = deps.db ?? defaultPool;
  const queue: { matchId: string; ball: CommentaryBall; templateOnly: boolean }[] = [];
  let active = 0;
  let idle: (() => void)[] = [];

  async function phrase(matchId: string, ball: CommentaryBall): Promise<{ text: string; source: 'llm' | 'template'; outcome: string }> {
    const fallback = (outcome: string) => ({ text: templateCommentary(ball), source: 'template' as const, outcome });
    if (!llm.configured) return fallback('no_llm');
    if (!budget.allowCommentary(hub.subscriberCount(matchId))) return fallback('no_budget');

    const facts = ballFacts(ball);
    const reply = await llm.complete({ purpose: 'commentary', system: SYSTEM, user: JSON.stringify(facts), maxTokens: 60, temperature: 0.4, timeoutMs: LLM_TIMEOUT_MS });
    if (reply === null) return fallback('llm_failed');
    const text = cleanLine(reply);
    if (text === '') return fallback('empty');
    if (!passesGuard(text, facts)) return fallback('guard_fail');
    // checked on the raw reply too: cleaning strips * and _, which would hide f*ck
    if (wordlistVerdict(text).blocked || wordlistVerdict(reply).blocked) return fallback('wordlist_fail');
    return { text, source: 'llm', outcome: 'llm_ok' };
  }

  async function run(job: (typeof queue)[number]): Promise<void> {
    try {
      const out = job.templateOnly ? { text: templateCommentary(job.ball), source: 'template' as const, outcome: 'queue_full' } : await phrase(job.matchId, job.ball);
      // `commentary is null` makes this safe to run twice: the first line stays
      const res = await db.query('update balls set commentary = $3, commentary_source = $4 where match_id = $1 and seq = $2 and commentary is null', [job.matchId, job.ball.seq, out.text, out.source]);
      if (res.rowCount === 0) return; // the ball is gone (match cleaned up) or already has a line
      const message: CommentaryMessage = { type: 'commentary', match_id: job.matchId, seq: job.ball.seq, text: out.text, source: out.source };
      hub.publish(job.matchId, message);
      logger.debug({ match_id: job.matchId, seq: job.ball.seq, source: out.source, outcome: out.outcome }, 'commentary');
    } catch (err) {
      logger.error({ err, match_id: job.matchId, seq: job.ball.seq }, 'commentary failed'); // never reaches the feed
    }
  }

  function start(job: (typeof queue)[number]): void {
    active += 1;
    void run(job).finally(() => {
      active -= 1;
      pump();
      if (active === 0 && queue.length === 0) {
        const waiting = idle;
        idle = [];
        for (const f of waiting) f();
      }
    });
  }

  function pump(): void {
    while (active < CONCURRENCY && queue.length > 0) start(queue.shift() as (typeof queue)[number]);
  }

  return {
    /** Fire and forget: returns at once, so the ball pipeline never waits for it */
    enqueue(matchId: string, ball: BallMessage): void {
      // If the LLM is slow and the queue backs up, the oldest waiting ball gets a template now instead of a late line
      if (queue.length >= MAX_QUEUE) start({ ...(queue.shift() as (typeof queue)[number]), templateOnly: true });
      queue.push({ matchId, ball: toCommentaryBall(ball), templateOnly: false });
      pump();
    },
    /** Writes the lines that were lost when a server stopped or the database failed. A younger ball may still get its own. */
    async fill(): Promise<void> {
      const { rows } = await db.query<{ match_id: string; before: string }>(
        `select match_id, min(seq) - 1 as before from balls where commentary is null and created_at < now() - interval '1 minute' group by match_id`);
      for (const { match_id, before } of rows) {
        const old = (await ballsSince(db as Pool, match_id, Number(before), 2000)).filter((b) => b.commentary === null && Date.now() - Date.parse(b.created_at) > 60_000);
        for (const ball of old) await run({ matchId: match_id, ball: toCommentaryBall(ball), templateOnly: true });
      }
    },
    /** Resolves when everything queued so far has finished (tests, graceful shutdown) */
    drain(): Promise<void> {
      return active === 0 && queue.length === 0 ? Promise.resolve() : new Promise((resolve) => idle.push(resolve));
    },
    get pending(): number {
      return queue.length + active;
    },
  };
}

export const commentary = createCommentary();
