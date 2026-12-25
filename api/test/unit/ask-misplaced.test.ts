import { describe, expect, it } from 'vitest';
import { answerFromFacts, REFUSAL } from '../../src/modules/ai/answer-from-facts.js';
import { createAsker } from '../../src/modules/ai/ask.service.js';
import { buildFacts } from '../../src/modules/ai/facts.js';
import { answerAboutOver, buildOverFacts, type OverFacts } from '../../src/modules/ai/over-facts.js';
import { INPUT, SCENARIO } from '../helpers/facts-fixture.js';

// The danger with no LLM: the numbers are real but belong to somebody or something else. "How many runs did Virat
// Kohli score?" once got the team's score. A question with a word we do not know is refused, never guessed at.
const MID = buildFacts(INPUT); // Mumbai Monsoons 21/1 after 1.2 overs against Delhi Dynamos, first innings
const CHASE = buildFacts({ ...INPUT, inningsInMatch: 2, target: 168, previous: { team: 'Delhi Dynamos', runs: 167, wickets: 6, overs: '20.0' } });
const OVER = buildOverFacts({ over: 0, inningsInMatch: 1, battingTeam: 'Mumbai Monsoons', target: null, balls: SCENARIO }) as OverFacts;

const MISPLACED = [
  // people and teams that are not in this match
  'How many runs did Virat Kohli score?', "What is Kohli's score?", 'How many sixes did Rohit Sharma hit?', 'How many wickets did Bumrah take?',
  'What is the run rate of Australia?', 'How many runs did Virat Rao score?', 'chennai score', 'कोहली score',
  // another moment than now
  'What was the score after 3 overs?', 'How many runs in the powerplay?', 'What was the score in the first over?', 'runs in over 5',
  'How many runs in this over?', 'How many runs off the last ball?', 'How many runs in the last 5 overs?',
  // things the balls do not say
  'How many catches did Rao take?', "What is Rao's strike rate?", 'What is the pitch report and total attendance?', 'Highest partnership runs?',
  'Who hit the most sixes?', 'Who is the captain?', 'Who won?',
  // the side that is not batting
  'Who is the top scorer for Delhi?', 'How many sixes did Delhi hit?',
];

describe('a question about someone or something else is refused, not answered with the nearest number', () => {
  it.each(MISPLACED)('%s', (q) => expect(answerFromFacts(q, MID)).toBeNull());

  it.each([
    ['no LLM', { configured: false, complete: async () => null }],
    ['the LLM is down', { configured: true, complete: async () => null }],
    ['the LLM invents a number', { configured: true, complete: async () => 'Virat Kohli has 999.' }],
  ])('Ask says the fixed refusal to all of them when %s', async (_name, llm) => {
    const asker = createAsker({ llm, load: async () => ({ facts: MID, asOfSeq: 8 }) });
    for (const q of MISPLACED) expect(await asker.ask('m', q), q).toMatchObject({ answer: REFUSAL, refused: true, facts_used: [] });
  });

  it.each(['How many runs did Kohli score in this over?', 'Did Bumrah take a wicket?', 'What happened in over 7?'])('about one over: %s', (q) =>
    expect(answerAboutOver(q, OVER)).toBeNull());
});

describe('a question this match can answer still gets its answer', () => {
  it.each([
    ['How many runs did Rao score?', 'A. Rao has 5 off 4 balls'],
    ['a rao kitne run banaye', 'A. Rao has 5 off 4 balls'],
    ['How many fours did Rao hit?', 'A. Rao has 5 off 4 balls (1 four, 0 sixes)'],
    ['How many runs do Rao and Naik have?', 'V. Naik has 8 off 2 balls'],
    ['Has Rao reached 50?', 'A. Rao has 5 off 4 balls'],
    ['How is Rao doing now?', 'A. Rao has 5'],
    ["What are Mehta's figures?", 'K. Mehta has figures of 1/14'],
    ["What's Mumbai's score?", '21/1'],
    ['How many overs are left?', '112 balls are left'],
    ['What is the current score please?', '21/1'],
    ['score kya hai', '21/1'],
    ['kitne wicket gire', '1 wicket has fallen'],
    ['How many runs did Delhi score?', 'Delhi Dynamos have not batted yet.'],
  ])('%s', (q, part) => expect(answerFromFacts(q, MID)).toContain(part));

  it.each([
    ['How many runs did Delhi score?', 'Delhi Dynamos scored 167/6 in 20.0 overs.'],
    ['What was the first innings score?', 'Delhi Dynamos scored 167/6 in 20.0 overs.'],
    ['How many wickets fell in the first innings?', 'Delhi Dynamos scored 167/6 in 20.0 overs.'],
  ])('in the chase: %s', (q, a) => expect(answerFromFacts(q, CHASE)).toBe(a));

  it('in the chase, first-innings details that were not kept are refused', () => {
    expect(answerFromFacts('How many sixes in the first innings?', CHASE)).toBeNull();
  });

  it('about one over, a named batter gets their own runs, not the total', () => {
    expect(answerAboutOver('How many runs did Desai score?', OVER)).toBe('In over 1, N. Desai made 4 off 3 balls.');
    expect(answerAboutOver('What happened in over 1?', OVER)).toContain('Over 1 went for 14 runs');
  });
});

