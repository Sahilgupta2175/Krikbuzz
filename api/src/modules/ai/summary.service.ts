// Writes the recap of an innings when it ends (G2, docs/12 section 7). Runs after the closing ball is stored and
// sent, so it never holds up the feed. The LLM phrases facts that code picked; its JSON must have the exact shape,
// pass the number guard on the text and on all three highlights, and the word list, or the template is used.
import type { Pool } from 'pg';
import { pool as defaultPool } from '../../db/pool.js';
import { logger } from '../../lib/logger.js';
import { wordlistVerdict } from '../chat/wordlist.js';
import { hub as defaultHub, type Hub } from '../realtime/hub.js';
import { loadSummaryInput } from './facts.repo.js';
import { llm as defaultLlm, type LlmClient } from './llm-client.js';
import { allowedNumbers, passesNumberGuard } from './number-guard.js';
import { buildSummaryFacts, parseSummaryReply, SUMMARY_SYSTEM, templateSummary, type InningsSummary } from './summary.js';

export type InningsSummaryMessage = { type: 'innings_summary'; match_id: string; innings: number; summary: InningsSummary };

const LLM_TIMEOUT_MS = 5000;
const stripMarkup = (s: string) => s.replace(/[*_`#>]/g, '').replace(/\s+/g, ' ').trim();

export function createSummaries(deps: { llm?: Pick<LlmClient, 'configured' | 'complete'>; hub?: Pick<Hub, 'publish'>; db?: Pick<Pool, 'query'> } = {}) {
  const llm = deps.llm ?? defaultLlm;
  const hub = deps.hub ?? defaultHub;
  const db = deps.db ?? defaultPool;

  /** Stores and sends the summary of a finished innings. Returns it, or null if there was nothing to do. Never throws. */
  async function generate(matchId: string, innings: number): Promise<InningsSummary | null> {
    try {
      const loaded = await loadSummaryInput(db as Pool, matchId, innings);
      if (!loaded || loaded.hasSummary || loaded.input.balls.length === 0) return null;

      const facts = buildSummaryFacts(loaded.input, loaded.result);
      const template = templateSummary(facts);
      let summary: InningsSummary = template;
      let outcome = 'no_llm';

      if (llm.configured) {
        const factsJson = JSON.stringify(facts);
        const reply = await llm.complete({
          purpose: 'summary', system: SUMMARY_SYSTEM, user: JSON.stringify({ FACTS: facts, HIGHLIGHTS: template.highlights }),
          maxTokens: 220, temperature: 0, timeoutMs: LLM_TIMEOUT_MS, json: true,
        });
        const parsed = reply === null ? null : parseSummaryReply(reply);
        if (reply === null) outcome = 'llm_failed';
        else if (!parsed) outcome = 'bad_shape';
        else {
          const lines = [parsed.text, ...parsed.highlights].map(stripMarkup);
          if (lines.some((l) => l === '')) outcome = 'empty';
          else if (!lines.every((l) => passesNumberGuard(l, allowedNumbers(factsJson)))) outcome = 'guard_fail';
          // the raw reply is checked too: stripping * would hide f*ck
          else if (wordlistVerdict(reply as string).blocked || lines.some((l) => wordlistVerdict(l).blocked)) outcome = 'wordlist_fail';
          else {
            summary = { text: lines[0] as string, highlights: lines.slice(1) as InningsSummary['highlights'], source: 'llm' };
            outcome = 'llm_ok';
          }
        }
      }

      // `summary is null` makes this safe to run twice: the first summary stays and is sent once
      const res = await db.query('update innings set summary = $3 where match_id = $1 and number = $2 and summary is null', [matchId, innings, JSON.stringify(summary)]);
      if (res.rowCount === 0) return null;
      const message: InningsSummaryMessage = { type: 'innings_summary', match_id: matchId, innings, summary };
      hub.publish(matchId, message);
      logger.info({ match_id: matchId, innings, source: summary.source, outcome }, 'innings summary');
      return summary;
    } catch (err) {
      logger.error({ err, match_id: matchId, innings }, 'innings summary failed'); // never reaches the feed
      return null;
    }
  }

  return { generate };
}

export const summaries = createSummaries();
