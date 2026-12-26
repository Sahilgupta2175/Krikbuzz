// The fallback moderator: used first (it is free and instant) and on its own whenever the LLM is missing,
// slow or down, so chat always works (M5, docs/12 section 6). It catches strong profanity, threats, links, and
// insults aimed at another fan. It is deliberately short and conservative: criticism of the play is allowed
// ("that bowling is rubbish"), and subtler abuse is left to the LLM classifier. Known limit: it cannot understand
// context or catch every spelling, which is why the classifier exists.

// Words that are abusive wherever they appear, whatever follows them. Hinglish terms are included.
// "chakka" is left out of both lists on purpose: in a cricket chat it is a six.
const STRONG = [
  'fuck', 'shit', 'bitch', 'bastard', 'asshole', 'cunt', 'slut', 'whore', 'motherfucker', 'dickhead',
  'madarchod', 'maderchod', 'behenchod', 'behanchod', 'bahenchod', 'bhenchod', 'bhosdike', 'bhosdi', 'bhosad', 'chutiy', 'chutia',
  'gandu', 'gaand', 'harami', 'haramkhor', 'haramzad', 'porn',
] as const;
// Words that are only abusive as whole words (they sit inside innocent ones: "classic", "passing")
const EXACT = [
  'ass', 'dick', 'cock', 'lund', 'loda', 'laude', 'retard', 'retarded', 'faggot', 'nigger', 'nigga',
  'stfu', 'nude', 'bsdk', 'chut', 'randi', 'randiya', 'lodu', 'lauda', 'lavda', 'bhadwa', 'bhadwe', 'kamina', 'kamine', 'kameena',
  'kutta', 'kutte', 'kutiya',
] as const;

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's', '!': 'i' };

// Letters of other alphabets that look like ours: "fu\u0441k" with a Russian c
const LOOKALIKE: Record<string, string> = {
  '\u0430': 'a', '\u0435': 'e', '\u043e': 'o', '\u0440': 'p', '\u0441': 'c', '\u0443': 'y', '\u0445': 'x', '\u0456': 'i', '\u0455': 's', '\u043a': 'k',
  '\u03bf': 'o', '\u03b1': 'a', '\u03b9': 'i', '\u03ba': 'k', '\u03c5': 'u',
};

// each letter may repeat, so "fuuuuck" and "fuck" are the same word
const letters = (w: string) => w.split('').map((c) => `${c}+`).join('');
const STRONG_RE = new RegExp(`^(?:${STRONG.map(letters).join('|')})`);
const EXACT_RE = new RegExp(`^(?:${EXACT.map(letters).join('|')})(?:s|ed|er|ing)?$`);

// Innocent words and surnames that happen to start with an abusive stem
const ALLOW = /^(?:shi+takes?|shital|shitole|shiti[jz]|shitansh[ui]|po+rnima)$/;

// Hindi in its own script, as whole words: "लंड" also ends "इंग्लंड" (England). The dot below a letter is dropped first.
const HINDI_RE = /(?<![\p{L}\p{M}])(?:चू?ु?तिय|मा?दरचो|बहनचो|बहेनचो|भेनचो|भो?सड|गा[ंँ]ड|रंडी|हरामी|हरामज|हरामख|लौड|लंड(?!\p{M}|\p{L})|कमीन|कुत्ते|कुतिय)/u;

// Insults count only when aimed at another fan, so "stupid umpire" and "useless bowling" stay allowed
const INSULT = '(?:idiots?|morons?|losers?|stupid|dumb|fools?|imbeciles?|worthless|pathetic|scum|pigs?|trash|garbage|rubbish|useless)';
const INSULT_RE = new RegExp(
  `\\b(?:you|u)(?: (?:guys|all|people))?(?: (?:are|r|re))?(?: (?:a|an|such|so|all|just|total|bloody|really))* ${INSULT}\\b` +
    `|\\bare (?:you|u)(?: (?:a|an|that|so))* ${INSULT}\\b|\\bshut up(?: you)? ${INSULT}\\b|\\bgo (?:and )?die\\b`,
);
const HATE_RE = /\b(?:hate|kill|death to)(?: all)?(?: the| these| those)? (?:muslims?|hindus?|christians?|sikhs?|jews?|dalits?|blacks|gays?|pakistanis|indians|bangladeshis)\b|\bgo back to (?:(?:your|ur)(?: own)? country|pakistan)\b/;

// "f*ck", "f@ck" and "f*cking": a symbol standing in for a letter. A token with symbols is compared with each
// word letter by letter, a symbol matching anything. Strong words match as a prefix (like STRONG_RE, so
// "f*cking" is caught); the short exact words must be the same length.
const SYMBOLS = '*@#$%&!';
function shapeMatches(clean: string[], w: string): boolean {
  return clean.length >= w.length && [...w].every((ch, i) => SYMBOLS.includes(clean[i] as string) || clean[i] === ch);
}
function wildcardHit(token: string): boolean {
  // at least one real letter: "!!!" stands for no word
  if (![...token].some((c) => SYMBOLS.includes(c)) || !/\p{L}/u.test(token)) return false;
  const clean = [...token].filter((c) => SYMBOLS.includes(c) || /[\p{L}\p{N}]/u.test(c));
  return STRONG.some((w) => shapeMatches(clean, w)) || EXACT.some((w) => clean.length === w.length && shapeMatches(clean, w));
}

// "beat", "hurt" and "find" are cricket words, so they are threats only as "I will ... you"
const I_WILL = '\\bi (?:will|ll|am going to|m going to|m gonna|am gonna)';
const THREAT_RE = new RegExp(
  '\\b(?:kill|murder|rape)(?: all(?: of)?)? (?:you|yourself|him|her|them|u)\\b|\\bkys\\b|\\bbeat (?:you|him|her|them|u) up\\b' +
    `|${I_WILL} (?:kill\\b|(?:find|hurt) (?:you|u)\\b|beat (?:you|u)\\b(?! (?:on|in|at|to|by)\\b))`, // "I will beat you on the leaderboard" is banter
);
// Endings that are also words ("in", "me", "net") are an address only with a path, a cue before them, a digit in the
// name, or nothing after them. Otherwise "what a shot.in the gap" would be one.
const WORDY = '(?:in|me|net|co|app|link)';
const LINK_RE = new RegExp(
  '(?:https?:\\/\\/|www\\.)|\\b[a-z0-9-]+\\.(?:com|org|xyz|io|ly|co\\.[a-z]{2})\\b' +
    `|\\b(?:visit|join|check|click|open|try|download|login|register) (?:on |at |now )?[a-z0-9-]+\\.${WORDY}\\b` +
    `|\\b(?=[a-z0-9-]*[a-z])(?=[a-z-]*\\d)[a-z0-9-]+\\.${WORDY}\\b|\\b[a-z][a-z0-9-]*\\.${WORDY}(?:\\/|[.!?)]*$)`,
);

// An Indian mobile number, written in one piece or as five and five. "6 6 6 4 4 1 1 6 6 6" is an over.
const PHONE_RE = /(?<!\d)(?:91)?[6-9]\d{4}[ -]?\d{5}(?!\d)/;

/** Lower case, accents folded, leetspeak undone in words (but never in plain numbers like "455") */
function tokens(text: string): string[] {
  const folded = text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[\u0370-\u04ff]/g, (c) => LOOKALIKE[c] ?? c);
  return folded
    .split(/[\s.,;:_\-/\\|+=~`'"()[\]{}<>?]+/u)
    .map((raw) => raw.replace(/^(?:[!#%&]+|\*{2,})|[!#%&]+$/g, '').replace(/^\*(.+)\*$/, '$1')) // "Ha!!!", "#six", **bold** and *bold*
    .filter(Boolean)
    .flatMap((raw) => {
      const keepSymbols = raw.replace(/[^\p{L}\p{N}*@#$%&!]/gu, '');
      // leetspeak is undone in words only, so a plain number like "455" never becomes "ass"
      const unleeted = /\p{L}/u.test(raw) ? raw.replace(/[0134579@$!]/g, (c) => LEET[c] ?? c) : raw;
      const letters = unleeted.replace(/[^\p{L}\p{N}]/gu, '');
      return keepSymbols === letters ? [letters] : [letters, keepSymbols]; // both readings are checked
    })
    .filter(Boolean);
}

export type Verdict = { blocked: boolean; reason?: 'abuse' | 'threat' | 'link' };

export function wordlistVerdict(text: string): Verdict {
  const toks = tokens(text);
  const flat = text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '');

  const words = toks.join(' ');

  if (LINK_RE.test(flat) || PHONE_RE.test(flat)) return { blocked: true, reason: 'link' };
  if (THREAT_RE.test(words)) return { blocked: true, reason: 'threat' };
  if (INSULT_RE.test(words) || HATE_RE.test(words) || HINDI_RE.test(text.normalize('NFD').replace(/\u093c/g, ''))) return { blocked: true, reason: 'abuse' };

  // "f u c k": runs of single letters are also tried as one word
  const joined: string[] = [];
  let run = '';
  for (const t of [...toks, '']) {
    if (/^\p{L}$/u.test(t)) run += t;
    else {
      if (run.length >= 3) joined.push(run);
      run = '';
    }
  }
  for (const t of [...toks, ...joined]) {
    if (ALLOW.test(t)) continue;
    if (STRONG_RE.test(t) || EXACT_RE.test(t) || wildcardHit(t)) return { blocked: true, reason: 'abuse' };
  }
  return { blocked: false };
}
