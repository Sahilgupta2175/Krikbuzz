// The fallback moderator: used first (it is free and instant) and on its own whenever the LLM is missing,
// slow or down, so chat always works (M5, docs/12 section 6). It catches strong profanity, threats, and links.
// It is deliberately short and conservative: mild insults and criticism of players are allowed ("that
// bowling is rubbish"), and subtler abuse is left to the LLM classifier. Known limit: it cannot understand
// context or catch every spelling, which is why the classifier exists.

// Words that are abusive wherever they appear. Hinglish terms are included.
const STRONG = [
  'fuck', 'shit', 'bitch', 'bastard', 'asshole', 'cunt', 'slut', 'whore', 'motherfucker', 'dickhead',
  'madarchod', 'behenchod', 'bhenchod', 'bhosdike', 'bhosdi', 'chutiya', 'chutiye', 'gandu', 'randi', 'harami',
] as const;
// Words that are only abusive as whole words (they sit inside innocent ones: "classic", "passing")
const EXACT = ['ass', 'dick', 'cock', 'lund', 'loda', 'laude', 'retard', 'retarded', 'faggot', 'nigger', 'nigga'] as const;

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's', '!': 'i' };

// each letter may repeat, so "fuuuuck" and "fuck" are the same word
const letters = (w: string) => w.split('').map((c) => `${c}+`).join('');
const STRONG_RE = new RegExp(`^(?:${STRONG.map(letters).join('|')})`);
const EXACT_RE = new RegExp(`^(?:${EXACT.map(letters).join('|')})(?:s|ed|er|ing)?$`);

// Innocent words that happen to start with an abusive stem
const ALLOW = /^(?:shi+takes?)$/;

// "f*ck", "f@ck" and "f*cking": a symbol standing in for a letter. A token with symbols is compared with each
// word letter by letter, a symbol matching anything. Strong words match as a prefix (like STRONG_RE, so
// "f*cking" is caught); the short exact words must be the same length.
const SYMBOLS = '*@#$%&!';
function shapeMatches(clean: string[], w: string): boolean {
  return clean.length >= w.length && [...w].every((ch, i) => SYMBOLS.includes(clean[i] as string) || clean[i] === ch);
}
function wildcardHit(token: string): boolean {
  if (![...token].some((c) => SYMBOLS.includes(c))) return false;
  const clean = [...token].filter((c) => SYMBOLS.includes(c) || /[\p{L}\p{N}]/u.test(c));
  return STRONG.some((w) => shapeMatches(clean, w)) || EXACT.some((w) => clean.length === w.length && shapeMatches(clean, w));
}

const THREAT_RE = /\b(?:kill|murder|rape|hurt|beat)\s+(?:you|yourself|him|her|them|u)\b|\bkys\b|\bi\s+will\s+(?:kill|find)\b/;
const LINK_RE = /https?:\/\/|www\.|\b[a-z0-9-]+\.(?:com|in|net|org|xyz|io|me|ly|co|app|link)\b/;

/** Lower case, accents folded, leetspeak undone in words (but never in plain numbers like "455") */
function tokens(text: string): string[] {
  const folded = text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
  return folded
    .split(/[\s.,;:_\-/\\|+=~`'"()[\]{}<>?]+/u)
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

  if (LINK_RE.test(flat)) return { blocked: true, reason: 'link' };
  if (THREAT_RE.test(toks.join(' '))) return { blocked: true, reason: 'threat' };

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
