// Chat messages with the match between them, so an old message still makes sense.
import type { Ball, ChatMessage } from '../types/api';
import { oversOf } from './innings';
import { BIG_OVER } from './moments';

export type ChatLine = { kind: 'message'; id: string; message: ChatMessage } | { kind: 'match'; id: string; text: string; ball?: Ball };

export function withMatch(messages: ChatMessage[], balls: Ball[], oversPerInnings: number): ChatLine[] {
  const from = messages[0]?.created_at;
  if (from === undefined) return [];
  const since = Date.parse(from);
  const events: { at: number; line: ChatLine }[] = [];
  balls.forEach((b, i) => {
    const at = Date.parse(b.created_at);
    if (at < since) return;
    const add = (kind: string, text: string, ball?: Ball) => events.push({ at, line: { kind: 'match', id: `${b.seq}-${kind}`, text, ball } });
    if (i > 0 && balls[i - 1]?.innings !== b.innings) add('innings', 'New innings');
    if (b.wicket) add('wicket', `${b.batter} out, ${b.score.runs}/${b.score.wickets}`, b);
  });
  for (const innings of new Set(balls.map((b) => b.innings))) {
    for (const o of oversOf(balls, innings, oversPerInnings)) {
      const last = o.balls.at(-1) as Ball;
      const at = Date.parse(last.created_at);
      if (o.complete && o.runs >= BIG_OVER && at >= since) events.push({ at, line: { kind: 'match', id: `${last.seq}-over`, text: `Over ${o.over + 1}, ${o.runs} runs` } });
    }
  }
  const all = [...events, ...messages.map((m) => ({ at: Date.parse(m.created_at), line: { kind: 'message', id: `m${m.id}`, message: m } as ChatLine }))].sort((a, b) => a.at - b.at);
  // Two dividers without a message between them become one, the latest
  return all.filter((e, i) => e.line.kind === 'message' || all[i + 1]?.line.kind !== 'match').map((e) => e.line);
}
