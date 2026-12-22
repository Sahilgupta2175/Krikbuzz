import { describe, expect, it } from 'vitest';
import { wordlistVerdict } from '../../src/modules/chat/wordlist.js';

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
