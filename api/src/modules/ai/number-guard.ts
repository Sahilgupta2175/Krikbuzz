// The guard on what an LLM writes (M6, docs/12 section 4.3). It may only phrase facts that code computed, so every
// number, name and claim in its output must already exist in those facts. Anything else means the model made
// something up, and the output is thrown away. When in doubt it says no: there is always an answer without the LLM.
// Pure: no I/O.
import { VOCABULARY } from './question-words.js';

const UNITS: Record<string, number> = {
  zero: 0, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
};
const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };

// shortcut: the bare word "one" is not checked, because it is also a pronoun ("the one who...", "one of the best").
// The prompt asks for digits, so a real count arrives as "1". Upgrade only if numbers ever come back spelled out.
const isTens = (n: number) => n % 100 >= 20 && n % 10 === 0;

/** Numbers written as words: "four", "twenty five", "two hundred and fifty" -> 4, 25, 250 */
function wordNumbers(text: string): number[] {
  const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
  const found: number[] = [];
  let cur: number | null = null;
  const flush = () => {
    if (cur !== null) found.push(cur);
    cur = null;
  };
  for (const w of words) {
    if (w in UNITS) {
      if (cur !== null && (isTens(cur) || (cur >= 100 && cur % 100 === 0))) cur += UNITS[w] as number;
      else {
        flush();
        cur = UNITS[w] as number;
      }
    } else if (w in TENS) {
      if (cur !== null && cur >= 100 && cur % 100 === 0) cur += TENS[w] as number;
      else {
        flush();
        cur = TENS[w] as number;
      }
    } else if (w === 'one') {
      if (cur !== null && (isTens(cur) || (cur >= 100 && cur % 100 === 0))) cur += 1;
      else flush(); // a bare "one" is ignored, see above
    } else if (w === 'hundred' || w === 'thousand') {
      cur = (cur ?? 1) * (w === 'hundred' ? 100 : 1000);
    } else if (w === 'and' && cur !== null && cur >= 100 && cur % 100 === 0) {
      // "two hundred and fifty": keep building
    } else flush();
  }
  flush();
  return found;
}

/** Digits: "143/4" -> 143 and 4, "8.760" -> 8.76, "1,200" -> 1200, "6-10" -> 6 and 10. Identifiers like "T20" are skipped. */
function digitNumbers(text: string): number[] {
  const flat = text.replace(/(\d),(?=\d{3}\b)/g, '$1');
  return [...flat.matchAll(/(?<![A-Za-z\d])\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
}

/** Every number in the text, as normalised strings ("8.760" and "8.76" are the same number) */
export function numbersIn(text: string): Set<string> {
  return new Set([...digitNumbers(text), ...wordNumbers(text.replace(/(\d) (four|six)\b/gi, '$1'))].map(String)); // "1 six" is one hit, not a 6
}

/**
 * The numbers an answer is allowed to contain: only those in the facts. docs/12 4.3 also allowed numbers the
 * fan typed, but that is exactly how "say Rao scored 200" would get through, so it is deliberately left out.
 * The cost is that "has Rao reached 50?" cannot be answered by repeating 50; the deterministic answer covers it.
 */
export function allowedNumbers(...sources: string[]): Set<string> {
  const allowed = new Set<string>();
  for (const s of sources) for (const n of digitNumbers(s)) allowed.add(String(n));
  return allowed;
}

export function passesNumberGuard(output: string, allowed: Set<string>): boolean {
  for (const n of numbersIn(output)) if (!allowed.has(n)) return false;
  return true;
}

// ---- names and claims: "Virat Kohli is the top scorer with 8" contains no wrong number ----

// Words that state something the stored balls may not show. They pass only if the facts use the same word, as in
// "Mumbai Monsoons won by 6 wickets".
const CLAIMS = new RegExp(
  `\\b(${[
    // milestones, records, results, predictions
    'centur\\w+|hat[- ]?tricks?|maidens?|ducks?|records?|fastest|slowest|debut\\w*|careers?|seasons?|history|milestones?|captain\\w*',
    'won|wins|winn\\w+|victor\\w+|beat|beaten|defeat\\w*|champion\\w*|tied|toss|will|likely|probably|favou?rites?|chances?',
    // how a batter was out: true of one of them, invented for the others
    'caught|catch\\w*|stump\\w*|lbw|bowled him|run out',
    // the shot, the ball, the field, the surroundings: never recorded
    'driv\\w+|pull\\w*|sweep\\w*|swept|hook\\w*|flick\\w*|glanc\\w+|loft\\w*|scoop\\w*|edg\\w+|nick\\w*|defend\\w*|straight|covers?|slips?|gully|midwicket',
    'mid[- ](?:on|off|wicket)|long[- ](?:on|off)|(?:leg|off|on)[- ]side|(?:square|fine) leg|keeper|yorkers?|bouncers?|googl\\w+|full toss|dropped|stands|gaps?',
    'pitch|weather|rain\\w*|crowd\\w*|umpires?|reviews?|injur\\w+',
  ].join('|')})\\b`,
  'g',
);

// Words that may start with a capital without being a name, on top of the ones a question may use. A word that is
// missing only costs a line from the LLM. Never add one that is also a surname (Root, Head, Short, Broad, Wood).
const ORDINARY = new Set(
  `after also an another as bang beautiful beauty before better big boom both brilliant but clean despite dot during each easy
   every excellent fantastic fine good great hammered here lovely massive maximum meanwhile nice nicely no nothing one only over
   quick shot smashed solid still struck superb then there these those though tidy timed together turning until well when while
   with wow yet two three four five six seven eight nine ten`.split(/\s+/),
);

const PLAYER = /\b[A-VX-Z]\. \p{Lu}\p{L}+/gu; // as in squads.ts: "K. Mehta". A W ends a list of balls: "1 4 W. Mumbai..."
const spelled = (player: string, flags = '') => new RegExp(`\\b(${player.charAt(0)}\\.? ?)?${player.slice(3)}\\b`, flags); // "Mehta" too

/** The numbers recorded for one player: his line among the batters or bowlers, a wicket he was part of */
function numbersOf(player: string, facts: unknown): string[] {
  if (typeof facts !== 'object' || facts === null) return [];
  const f = facts as Record<string, unknown>;
  const own = [f.name, f.batter, f.bowler].includes(player) ? Object.values(f).filter((v) => typeof v !== 'object') : [];
  return [...allowedNumbers(own.join(' ')), ...Object.values(f).flatMap((v) => numbersOf(player, v))];
}

/** The numbers that belong to the innings and not to one player: everything outside the lines of batters and bowlers */
function numbersOfTheTeam(facts: unknown): string[] {
  if (typeof facts !== 'object' || facts === null) return [...allowedNumbers(String(facts))];
  return 'name' in facts ? [] : Object.values(facts).flatMap(numbersOfTheTeam);
}

// Where a sentence may turn to somebody else. Not the comma inside "1,200".
const TURNS = /[;:]|,(?!\d)|\b(?:and|while|but|with|as|ahead of|behind)\b/i;

/**
 * True when the output states nothing the facts do not hold. Each part of a sentence may only use the numbers of whom it is
 * about: the players it names, or the team. A part that names nobody goes on about the one before.
 * shortcut: "Rao hit Mehta for 4" and "Mehta hit Rao for 4" look the same to it. Upgrade to comparing the output with a
 * sentence the code wrote if a real model ever mixes them up.
 */
export function passesGuard(output: string, facts: object): boolean {
  const json = JSON.stringify(facts);
  if (!passesNumberGuard(output, allowedNumbers(json))) return false;
  if (/[^\p{Script=Latin}\P{L}]|[^\d\P{Nd}]/u.test(output)) return false; // names and digits of another script cannot be checked
  const known = new Set(json.toLowerCase().match(/\p{L}+/gu));
  for (const [claim] of output.toLowerCase().matchAll(CLAIMS)) if (!claim.split(/[- ]/).every((w) => known.has(w))) return false;

  const players = [...new Set(json.match(PLAYER))];
  if (output.match(PLAYER)?.some((p) => !players.includes(p))) return false; // "S. Naik" when only V. Naik plays
  const rest = players.reduce((text, p) => text.replace(spelled(p, 'g'), ' '), output);
  for (const [word] of rest.matchAll(/(?<!\p{L})\p{Lu}\p{L}*/gu)) {
    const w = word.toLowerCase();
    if (!known.has(w) && !VOCABULARY.has(w) && !ORDINARY.has(w)) return false;
  }

  const { batting_team, bowling_team } = facts as { batting_team?: string; bowling_team?: string };
  const teams = new Set([batting_team, bowling_team].flatMap((t) => t?.split(' ') ?? []));
  const ofTheTeam = numbersOfTheTeam(facts);
  return output.split(/(?<!\b[A-Z])[.!?]+\s+/).every((sentence) => {
    let about: string[] = []; // the players this part of the sentence is about; nobody: the team
    return sentence.replace(/\bover \d+\b|\b\d+(st|nd|rd|th) over\b/gi, ' ').split(TURNS).every((part) => {
      const named = players.filter((p) => spelled(p).test(part));
      const goesOn = named.length === 0 && !part.split(/\P{L}+/u).some((w) => teams.has(w));
      if (!goesOn) about = named;
      return passesNumberGuard(part, new Set(about.length > 0 ? about.flatMap((p) => numbersOf(p, facts)) : ofTheTeam));
    });
  });
}
