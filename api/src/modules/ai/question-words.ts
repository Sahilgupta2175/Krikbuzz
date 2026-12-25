// With no LLM, a question is answered only when every word in it is understood. Otherwise "How many runs did Virat
// Kohli score?" would match on "how many runs" and get somebody else's number (KB-06). Pure.

export const normalise = (q: string) => q.toLowerCase().replace(/[’‘]/g, "'").replace(/[^\p{L}\p{N}\s.']/gu, ' ').replace(/\s+/g, ' ').trim();

// Leave a word out when a question using it cannot be answered from the facts (catch, strike, partnership, he).
export const VOCABULARY = new Set(
  `what whats which who whos whose how hows many much when where is are was were am has have had do does did can could be been being
   the a an of in on for to by at from with and or it its this that there any some all so far now right current currently moment
   just please pls plz tell me give show us you i we they their them know want hi hello hey ok okay thanks bro sir yes
   match game innings team teams side playing play live
   score scores scored scoring scorer scorers run runs rate rr rrr crr required require requires target chase chasing chased
   need needs needed win total wicket wickets down lost lose fall falls fell fallen out got get gets dismissed take taken took
   hit hits made make four fours six sixes boundary boundaries extra extras wide wides no noball noballs balls bye byes leg legbye
   legbyes concede conceded left remaining remain go gone done bowl bowls bowled bowling bowler bowlers bat bats batted batting
   batter batters batsman batsmen crease best top highest leading most figures economy overs face faced reach reached cross crossed
   per each status situation summary update latest doing happen happened happening set vs v versus against
   kya hai hain h kitna kitne kitni ka ki ke ko kaun kisne bana bane banaye banae hua hue hui gira gire gaya gaye gayi abhi tak ab
   batao bata do chahiye chahie baki bacha bache maara maare lage liya liye raha rahe rahi aur mein par pe se sabse zyada jyada bhai yaar
   jeetne`.split(/\s+/),
);

const surnameOf = (name: string) => (name.split(/\s+/).at(-1) ?? name).toLowerCase();

/** True when the question names this player, by surname */
export const mentions = (q: string, name: string) => new RegExp(`\\b${surnameOf(name)}\\b`).test(q);

/**
 * True when every word is in the vocabulary, a number, or a name of this match.
 * `allow` is for words that are only understood in certain phrases ("last wicket" but not "last ball").
 */
export function onlyKnownWords(q: string, names: { players: string[]; teams: string[] }, allow: RegExp): boolean {
  let rest = q.replace(allow, ' ');
  // "a. rao" is A. Rao, "k. rao" is nobody here: an initial is understood only in front of its own surname
  for (const p of names.players) rest = rest.replace(new RegExp(`\\b(${p.charAt(0).toLowerCase()}\\.? )?${surnameOf(p)}('s)?\\b`, 'g'), ' ');
  const teamWords = new Set(names.teams.flatMap((t) => t.toLowerCase().split(/\s+/)));
  return rest
    .split(/\s+/)
    .map((w) => w.replace(/^[.']+|'s$|[.']+$/g, '').replace(/'/g, ''))
    .every((w) => w === '' || VOCABULARY.has(w) || teamWords.has(w) || /^\d+(\.\d+)?$/.test(w));
}
