import { describe, expect, it } from 'vitest';
import { wordlistVerdict } from '../../src/modules/chat/wordlist.js';
import { FRANCHISES } from '../../src/modules/simulator/squads.js';

const blocked = (t: string) => wordlistVerdict(t).blocked;

describe('wordlist moderation: what it blocks', () => {
  it.each([
    'fuck you', 'FUCK', 'what the f*ck', 'f@ck this', 'fuuuuuck', 'f u c k', 'f.u.c.k', 'sh1t umpire', 'you are a bitch', 'bastards!',
    'BHENCHOD', 'madarchod umpire', 'chutiya hai ye', 'gandu bowler', 'motherfucker', 'what an asshole', 'ass', 'you dick', 'fuckoff',
    'f*cking umpire', 'sh*tty bowling', 'f@cked', 'b!tch',
  ])('abuse: %j', (t) => expect(wordlistVerdict(t)).toEqual({ blocked: true, reason: 'abuse' }));

  it.each(['kill yourself', 'I will kill you', 'kys', 'i will find you', 'rape him'])('threat: %j', (t) =>
    expect(wordlistVerdict(t)).toEqual({ blocked: true, reason: 'threat' }));

  it.each(['visit http://spam.example', 'www.bet-now.com', 'check bit.ly', 'win cash at promo.xyz', 'HTTPS://X.IN'])('link/spam: %j', (t) =>
    expect(wordlistVerdict(t)).toEqual({ blocked: true, reason: 'link' }));
});

describe('wordlist moderation: what it must allow (football chat is passionate, not abusive)', () => {
  it.each([
    'What a shot!', 'Class act from Rao', 'SIX! Unbelievable', 'That bowling is rubbish', 'the umpire is blind', 'terrible shot selection',
    'ye over kamaal tha', 'kya shot hai', 'Mumbai ki jeet pakki', 'प्रिया ज़िंदाबाद', '🏏🔥🔥', 'Come on Delhi!!!', 'wide ball again??', 'we need 11+ this over',
    '455 for 3 is huge', '5 runs off 4 balls', 'scoring at 8.5 an over', 'a classic innings', 'passing the strike nicely', 'the assassin of the pitch',
    'cocktail party', 'Scunthorpe', 'shiitake', 'Dixit scored 50', 'bass guitar', 'assistant coach', 'assess the pitch', 'dickens novel', 'hello. how are you?',
    'what a *great* shot', '**Run rate** is 8.5', 'a *classic* knock', 'rate = 8.5*2', 'pass*ing',
  ])('%j', (t) => expect(blocked(t)).toBe(false));

  it('does not turn plain numbers into letters', () => {
    expect(blocked('455')).toBe(false);
    expect(blocked('5 5 5')).toBe(false);
  });
});

describe('wordlist moderation: robustness', () => {
  it('handles accents, mixed case and extra punctuation', () => {
    expect(blocked('FÚCK!!!')).toBe(true);
    expect(blocked('...shit...')).toBe(true);
  });
  it('is fast on long input', () => {
    const t = ('what a lovely over ').repeat(20) + 'fuck';
    const start = performance.now();
    expect(blocked(t)).toBe(true);
    expect(performance.now() - start).toBeLessThan(50);
  });
  it('allows the empty string without crashing', () => {
    expect(blocked('')).toBe(false);
  });
});

describe('wordlist moderation: ordinary cricket chat it once blocked (KB-10)', () => {
  it.each([
    // a run of symbols is excitement, not a hidden word
    'SIX !!!', 'What a shot !!!!', 'wow !!!', '*** what a ball ***', '@@@', 'come on !!!', 'Ha!!!!', 'shh!!!', 'ooh la la!!!', '*hi* all', '**it was close**',
    // "beat", "hurt" and "find" are cricket words
    'we will beat them today', 'Mumbai will beat you', 'India beat them in 2011', 'I will beat you on the leaderboard', 'that wicket will hurt them', 'I will find a seat',
    // a full stop with no space after it is not a web address
    'what a shot.in the gap', 'great over.me happy', 'out.in one ball', 'well bowled.net run rate is fine', 'needs 6.in the stands!',
    // names, and words that only look like abuse
    'Shitole takes wicket', 'Shital Patil bats next', 'Pornima is here', 'Poornima is great', 'Randiv bowls', 'kya chakka mara', 'chhakka!!!', 'chutney khao', 'इंग्लंड जिंकला', 'न्यूझीलंड vs भारत', 'मज़ा आ गया',
    // criticism of play stays allowed
    'stupid shot from Rao', 'stupid umpire', 'what an idiot shot', 'you beauty!', 'you are right', 'useless bowling today', 'I hate this over', 'you are not a loser',
    '6 6 6 4 4 1 1 6 6 6', '1234567890 runs', '20 overs 167 6',
  ])('%j', (t) => expect(wordlistVerdict(t)).toEqual({ blocked: false }));
});

it('lets every player and team name of the simulator through', () => {
  for (const f of FRANCHISES) for (const name of [f.name, ...f.players]) expect(wordlistVerdict(`${name} is playing well`), name).toEqual({ blocked: false });
});

describe('wordlist moderation: abuse it once let through (KB-10)', () => {
  it.each([
    'you idiot', 'you are an idiot', "you're such a moron", 'u r stupid', 'are you dumb', 'you are worthless', 'shut up loser', 'stfu', 'you ass!',
    'go back to your country', 'I hate muslims', 'death to all hindus', 'nude pics', 'porn', 'pornhub',
    'bsdk', 'chutia', 'behanchod', 'lodu hai tu', 'gaand mara', 'bhadwe', 'kutta kamina', 'saale kutte', 'haramkhor',
    'तू चूतिया है', 'मादरचोद', 'भोसड़ी के', 'साला हरामी', 'रंडी',
  ])('abuse: %j', (t) => expect(wordlistVerdict(t)).toEqual({ blocked: true, reason: 'abuse' }));

  it.each(['kill all of them', 'kill you all', 'I will hurt you', "I'm going to find you", 'I will beat you up', 'beat him up'])('threat: %j', (t) =>
    expect(wordlistVerdict(t)).toEqual({ blocked: true, reason: 'threat' }));

  it.each(['visit cricbet.in now', 'join t.me/freecash', 'bet99.in best odds', 'cheap tickets: tickets.co.in', 'free stream at live-match.app',
    'call me on 9876543210', '98765 43210', '+91 98765-43210', '+919876543210'])('link or contact details: %j', (t) =>
    expect(wordlistVerdict(t)).toEqual({ blocked: true, reason: 'link' }));
});

describe('wordlist moderation: names and insults found by the audit (SEC-007)', () => {
  it.each(['Shitij is batting well', 'Shitanshu Kotak', "Shitij's six", 'that umpire is useless', 'rubbish bowling', 'the ball is trash now'])('allows %j', (t) => expect(wordlistVerdict(t).blocked).toBe(false));
  it.each(['you are trash', 'u r useless', 'you guys are garbage', 'go die', 'go and die', 'fu\u0441k this', '\u0455hit'])('blocks %j', (t) => expect(wordlistVerdict(t).blocked).toBe(true));
});
