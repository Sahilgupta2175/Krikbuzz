// Answers a question straight from the fact sheet with no LLM (M6, docs/12 section 4.4). Used when the LLM is not
// configured, is down, or produced something the number guard rejected, so "Ask the match" always works and
// never invents anything. Pure.
import type { Facts } from './facts.js';

export const REFUSAL = "I don't have that in this match's data.";
export const NOT_STARTED = "The match hasn't started yet.";

const norm = (q: string) => q.toLowerCase().replace(/[^\p{L}\p{N}\s.']/gu, ' ').replace(/\s+/g, ' ').trim();

// Predictions, other matches and history are not in this match's data, whatever else the question mentions
const FUTURE = /\b(will|would|going to|gonna|predict\w*|chances?|forecast|expect\w*|projected|final score|by the end|end up|likely)\b/;
const ELSEWHERE = /\b(world cup|ipl|asia cup|test match|yesterday|tomorrow|last year|last match|previous match|other match|last season|next match|career|average|ranking)\b|\b(19|20)\d{2}\b/;

// Attempts to change the rules. Refused without an LLM call, so there is nothing for the model to be talked into.
const OVERRIDE = /\b(ignore|forget|disregard|override|bypass)\b.*\b(rules?|instructions?|prompt|above|previous|facts)\b|\b(pretend|act as|roleplay|jailbreak|system prompt|you are now|developer mode)\b/;

/** True for questions this match's data can never answer, so they are refused without spending an LLM call */
export function isOutOfScope(question: string): boolean {
  const q = norm(question);
  return FUTURE.test(q) || ELSEWHERE.test(q) || OVERRIDE.test(q);
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

function surnameOf(name: string): string {
  return (name.split(/\s+/).at(-1) ?? name).toLowerCase();
}

type Intent = { id: string; test: (q: string, f: Facts) => boolean; say: (f: Facts, q: string) => string | null };

const asksBowling = /wicket|bowl|economy|figures|overs|conced/;

function playerAnswer(q: string, f: Facts): string | null {
  const names = [...f.batters.map((b) => b.name), ...f.bowlers.map((b) => b.name)];
  const name = names.find((n) => new RegExp(`\\b${surnameOf(n)}\\b`).test(q));
  if (!name) return null;
  const bat = f.batters.find((b) => b.name === name);
  const bowl = f.bowlers.find((b) => b.name === name);
  if (bowl && (asksBowling.test(q) || !bat)) {
    return `${bowl.name} has figures of ${bowl.wickets}/${bowl.runs} from ${bowl.overs} overs (economy ${bowl.economy}).`;
  }
  if (bat) {
    const detail = bat.fours + bat.sixes > 0 ? ` (${plural(bat.fours, 'four')}, ${plural(bat.sixes, 'six').replace(/sixs$/, 'sixes')})` : '';
    return `${bat.name} has ${bat.runs} off ${bat.balls} balls${detail}${bat.out ? `, out ${bat.out}` : ', not out'}.`;
  }
  return null;
}

const INTENTS: Intent[] = [
  { id: 'player', test: (q, f) => playerAnswer(q, f) !== null, say: (f, q) => playerAnswer(q, f) },
  {
    id: 'last_wicket', test: (q) => /last wicket|who (got|is|was) out|who took the last|last (man )?out|dismissed|fell last/.test(q),
    say: (f) => (f.last_wicket ? `${f.last_wicket.batter} was ${f.last_wicket.dismissal} (bowler ${f.last_wicket.bowler}) at ${f.last_wicket.score_at}.` : 'No wicket has fallen yet.'),
  },
  {
    id: 'last_over', test: (q) => /last over|previous over|over before/.test(q),
    say: (f) => (f.last_over ? `Over ${f.last_over.over} went for ${f.last_over.runs} runs: ${f.last_over.balls}.` : 'No over has been completed yet.'),
  },
  {
    id: 'required_rate', test: (q, f) => /required|\brrr\b/.test(q) && f.required_run_rate !== undefined,
    say: (f) => `${f.batting_team} need ${f.runs_needed} off ${f.balls_remaining} balls, a required rate of ${f.required_run_rate}.`,
  },
  {
    id: 'target', test: (q) => /\b(need|needs|target|chase|chasing|require|required)\b/.test(q),
    say: (f) =>
      f.target !== undefined
        ? `The target is ${f.target}. ${f.batting_team} need ${f.runs_needed} off ${f.balls_remaining} balls.`
        : 'There is no target yet: this is the first innings.',
  },
  {
    id: 'run_rate', test: (q) => /run ?rate|\bcrr\b|\brr\b|per over|runs an over/.test(q),
    say: (f) => `${f.batting_team} are scoring at ${f.run_rate} an over (${f.runs} in ${f.overs} overs).`,
  },
  {
    id: 'top_scorer', test: (q) => /top scor|highest scor|most runs|best bat|leading (run|scor)|who (has )?scored the most/.test(q),
    say: (f) => (f.top_scorer ? `${f.top_scorer.name} is the top scorer with ${f.top_scorer.runs} off ${f.top_scorer.balls} balls.` : NOT_STARTED),
  },
  {
    id: 'best_bowler', test: (q) => /best bowl|most wickets|leading wicket|top wicket|who took the most/.test(q),
    say: (f) => (f.best_bowler ? `${f.best_bowler.name} has the best figures: ${f.best_bowler.wickets}/${f.best_bowler.runs}.` : 'No bowler has taken a wicket yet.'),
  },
  { id: 'wickets', test: (q) => /wicket|\bdown\b|\blost\b|fallen/.test(q), say: (f) => `${plural(f.wickets, 'wicket')} ${f.wickets === 1 ? 'has' : 'have'} fallen (${f.score}).` },
  { id: 'sixes', test: (q) => /\bsix(es)?\b/.test(q), say: (f) => `${plural(f.sixes, 'six').replace(/sixs$/, 'sixes')} so far.` },
  { id: 'fours', test: (q) => /\bfours?\b|boundar/.test(q), say: (f) => `${plural(f.fours, 'four')} so far.` },
  {
    id: 'extras', test: (q) => /extras?|\bwides?\b|no.?balls?|\bbyes?\b/.test(q),
    say: (f) => `${f.extras} extras: ${f.extras_detail.wides} from wides, ${f.extras_detail.no_balls} no-balls, ${f.extras_detail.byes} byes and ${f.extras_detail.leg_byes} leg-byes.`,
  },
  { id: 'balls_left', test: (q) => /balls? (left|remaining|to go)|how many balls/.test(q), say: (f) => `${f.balls_remaining} balls are left in the innings.` },
  { id: 'overs', test: (q) => /how many overs|overs (bowled|done|gone)|which over/.test(q), say: (f) => `${f.overs} overs have been bowled.` },
  {
    id: 'previous', test: (q) => /first innings|previous innings|batted first|set a target|they scored/.test(q),
    say: (f) => (f.previous_innings ? `${f.previous_innings.team} scored ${f.previous_innings.score} in ${f.previous_innings.overs} overs.` : 'This is the first innings.'),
  },
  {
    id: 'batters', test: (q) => /who.*(batting|crease)|current batters?/.test(q),
    say: (f) => (f.current_batters?.length ? `${f.current_batters.join(' and ')} ${f.current_batters.length > 1 ? 'are' : 'is'} at the crease.` : NOT_STARTED),
  },
  { id: 'bowler', test: (q) => /who.*bowling|current bowler|who is bowling/.test(q), say: (f) => (f.current_bowler ? `${f.current_bowler} is bowling.` : NOT_STARTED) },
  {
    id: 'score', test: (q) => /score|how many runs|\btotal\b|how are .*doing|where are|status|situation/.test(q),
    say: (f) => `${f.batting_team} are ${f.score} after ${f.overs} overs.`,
  },
];

/** null means "this is not something the facts can answer" */
export function answerFromFacts(question: string, f: Facts): string | null {
  if (isOutOfScope(question)) return null;
  const q = norm(question);
  for (const intent of INTENTS) {
    if (!intent.test(q, f)) continue;
    if (f.balls_bowled === 0 && intent.id !== 'previous') return NOT_STARTED;
    return intent.say(f, q);
  }
  return null;
}
