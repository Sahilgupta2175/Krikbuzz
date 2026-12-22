// The number guard (M6, docs/12 section 4.3). The LLM may only phrase facts that code computed, so every number
// in its output must already exist in those facts (or in the fan's own question). Any other number means the
// model made something up, and the output is thrown away. Pure: no I/O.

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
  return new Set([...digitNumbers(text), ...wordNumbers(text)].map(String));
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
