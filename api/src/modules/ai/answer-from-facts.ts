// Answers a question straight from the fact sheet with no LLM (M6, docs/12 section 4.4). Used when the LLM is not
// configured, is down, or produced something the number guard rejected, so "Ask the match" always works and
// never invents anything. Pure.
import { plural } from '../../lib/words.js';
import type { Facts } from './facts.js';
import { mentions, normalise as norm, onlyKnownWords } from './question-words.js';

export const REFUSAL = "I don't have that in this match's data.";
export const NOT_STARTED = "The match hasn't started yet.";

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

/** `whole`: the figure is for the whole innings, so it must not answer "who hit the most sixes?" */
type Intent = { id: string; whole?: true; test: (q: string, f: Facts) => boolean; say: (f: Facts) => string };

const asksBowling = /wicket|bowl|economy|figures|overs|conced/;
const onlyBowlersHave = /(how many|kitne) wickets?|economy|figures|overs|conced|\bbowl(s|ing)?\b/;

function playerAnswer(name: string, q: string, f: Facts): string | null {
  const bat = f.batters.find((b) => b.name === name);
  const bowl = f.bowlers.find((b) => b.name === name);
  if (bowl && (asksBowling.test(q) || !bat)) {
    return `${bowl.name} has figures of ${bowl.wickets}/${bowl.runs} from ${bowl.overs} overs (economy ${bowl.economy}).`;
  }
  if (!bat || onlyBowlersHave.test(q)) return null;
  const detail = bat.fours + bat.sixes > 0 || /four|six|boundar/.test(q) ? ` (${plural(bat.fours, 'four')}, ${plural(bat.sixes, 'six', 'sixes')})` : '';
  return `${bat.name} has ${bat.runs} off ${plural(bat.balls, 'ball')}${detail}${bat.out === 'run out' ? ', run out' : bat.out ? `, out ${bat.out}` : ', not out'}.`;
}

const INTENTS: Intent[] = [
  {
    id: 'last_wicket', test: (q) => /last wicket|who (got|is|was) out|who took the last|last (man )?out|dismissed|fell last/.test(q),
    say: (f) => (f.last_wicket ? `${f.last_wicket.batter} was ${f.last_wicket.dismissal} (bowler ${f.last_wicket.bowler}) at ${f.last_wicket.score_at}.` : 'No wicket has fallen yet.'),
  },
  {
    id: 'last_over', test: (q) => /last over|previous over|over before/.test(q),
    say: (f) => (f.last_over ? `Over ${f.last_over.over} went for ${plural(f.last_over.runs, 'run')}: ${f.last_over.balls}.` : 'No over has been completed yet.'),
  },
  {
    id: 'required_rate', test: (q, f) => /required|\brrr\b/.test(q) && f.required_run_rate !== undefined,
    say: (f) => `${f.batting_team} need ${f.runs_needed} off ${plural(f.balls_remaining, 'ball')}, a required rate of ${f.required_run_rate}.`,
  },
  {
    id: 'target', test: (q) => /\b(need|needs|needed|target|chase|chasing|require|required|to win|chahiye|chahie)\b/.test(q),
    say: (f) =>
      f.target !== undefined
        ? `The target is ${f.target}. ${f.batting_team} need ${f.runs_needed} off ${plural(f.balls_remaining, 'ball')}.`
        : 'There is no target yet: this is the first innings.',
  },
  {
    id: 'run_rate', test: (q) => /run ?rate|\bcrr\b|\brr\b|per over|runs an over/.test(q),
    say: (f) => `${f.batting_team} are scoring at ${f.run_rate} an over (${f.runs} in ${f.overs} overs).`,
  },
  {
    id: 'top_scorer', test: (q) => /top scor|highest scor|most runs|best bat|leading (run|scor)|who (has )?scored the most/.test(q),
    say: (f) => (f.top_scorer ? `${f.top_scorer.name} is the top scorer with ${f.top_scorer.runs} off ${plural(f.top_scorer.balls, 'ball')}.` : NOT_STARTED),
  },
  {
    id: 'best_bowler', test: (q) => /best bowl|most wickets|leading wicket|top wicket|who took the most/.test(q),
    say: (f) => (f.best_bowler ? `${f.best_bowler.name} has the best figures: ${f.best_bowler.wickets}/${f.best_bowler.runs}.` : 'No bowler has taken a wicket yet.'),
  },
  { id: 'wickets', whole: true, test: (q) => /wicket|\bdown\b|\blost\b|fallen/.test(q), say: (f) => `${plural(f.wickets, 'wicket')} ${f.wickets === 1 ? 'has' : 'have'} fallen (${f.score}).` },
  { id: 'sixes', whole: true, test: (q) => /\bsix(es)?\b/.test(q), say: (f) => `${plural(f.sixes, 'six', 'sixes')} so far.` },
  { id: 'fours', whole: true, test: (q) => /\bfours?\b|boundar/.test(q), say: (f) => `${plural(f.fours, 'four')} so far.` },
  {
    id: 'extras', whole: true, test: (q) => /extras?|\bwides?\b|no.?balls?|\bbyes?\b/.test(q),
    say: (f) => `${plural(f.extras, 'extra')}: ${f.extras_detail.wides} from wides, ${plural(f.extras_detail.no_balls, 'no-ball')}, ${plural(f.extras_detail.byes, 'bye')} and ${plural(f.extras_detail.leg_byes, 'leg-bye')}.`,
  },
  { id: 'balls_left', test: (q) => /\b(balls|overs)\b.*\b(left|remaining|remain|to go|baki|bacha|bache)\b|how many balls/.test(q), say: (f) => `${plural(f.balls_remaining, 'ball')} ${f.balls_remaining === 1 ? 'is' : 'are'} left in the innings.` },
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
    id: 'score', whole: true, test: (q) => /score|how many runs|\btotal\b|how are .*doing|where are|status|situation/.test(q),
    say: (f) => `${f.batting_team} are ${f.score} after ${f.overs} overs.`,
  },
];

// Words that name another moment of the match are understood only in these phrases. "The last ball", "the first over",
// "this over" and "after 3 overs" are not in the fact sheet, and the figures for now would be the wrong answer.
const PHRASES = /\b((first|second|previous|1st|2nd) innings|batt?(ed|ing)? first|(last|previous) (wicket|over)|last (man |batter |batsman |player )?out|(got |get )?out last|fell last|(per|an|a|each|which) over|over before|no ball)\b/g;
const SOME_OVERS = /\d\s*overs\b/;
const FIRST_INNINGS = /\b((first|previous|1st) innings|batt?(ed|ing)? first)\b/;
const SECOND_INNINGS = /\b(second|2nd) innings\b/;
const A_PERSON = /\b(who|whose|kaun|kisne|most|highest|best|batters?|batsm[ae]n|bowlers?)\b/;
const MORE_THAN_THE_SCORE = /six|four|boundar|extra|wide|bye|no ?ball|rate|\brr\b|most|top|highest|best|bowl|\blast\b|who (?!batt?(ed|ing)? first)/;

/** null means "this is not something the facts can answer" */
export function answerFromFacts(question: string, f: Facts): string | null {
  if (isOutOfScope(question)) return null;
  const q = norm(question);
  const players = [...f.batters, ...f.bowlers].map((p) => p.name);
  if (SOME_OVERS.test(q) || !onlyKnownWords(q, { players, teams: [f.batting_team, f.bowling_team] }, PHRASES)) return null;
  if (SECOND_INNINGS.test(q) && f.innings_in_match === 1) return null;

  const before = f.previous_innings;
  const beforeScore = before && `${before.team} scored ${before.score} in ${before.overs} overs.`;
  const named = players.filter((p) => mentions(q, p));

  // Of a finished first innings only the total is kept
  if (beforeScore && FIRST_INNINGS.test(q)) return named.length > 0 || MORE_THAN_THE_SCORE.test(q) ? null : beforeScore;

  if (named.length > 0) {
    if (/(last|previous) over/.test(q)) return null;
    const answers = named.map((p) => playerAnswer(p, q, f));
    return answers.includes(null) ? null : answers.join(' ');
  }

  const intent = INTENTS.find((i) => i.test(q, f) && !(i.whole && A_PERSON.test(q)));
  if (!intent) return null;
  if (onlyTheBowlingSide(q, f)) {
    if (intent.id === 'wickets' && /\b(take|taken|took|got|get)\b/.test(q)) return intent.say(f);
    if (intent.id !== 'score' || /conced/.test(q)) return null;
    return beforeScore ?? `${f.bowling_team} have not batted yet.`;
  }
  // Not balls_bowled: that counts legal balls, and an innings can open with a wide
  if (f.current_bowler === undefined && intent.id !== 'previous') return NOT_STARTED;
  return intent.say(f);
}

function onlyTheBowlingSide(q: string, f: Facts): boolean {
  const names = (team: string) => team.toLowerCase().split(/\s+/).some((w) => new RegExp(`\\b${w}\\b`).test(q));
  return names(f.bowling_team) && !names(f.batting_team) && !/\b(vs|v|versus|against)\b/.test(q);
}
