import { describe, expect, it } from 'vitest';
import { withMatch } from '../src/lib/chat-lines';
import { moments } from '../src/lib/moments';
import type { ChatMessage } from '../src/types/api';
import { bowl } from './helpers/innings-data';

const facts = (codes: string, first = '') => moments(bowl(codes, { innings: 2, target: 90 }), 20, first ? bowl(first) : [], 'Mumbai Monsoons').map((m) => m.fact + m.rest);

describe('key moments', () => {
  it('lists wickets and sixes, newest first, with the score', () => {
    expect(facts('1 6 0 W 0 1')).toEqual(['A. Rao out for 7, caught, 7/1', 'Six by A. Rao, 7/0']);
  });
  it('lists an over of fifteen, a maiden, and fifty with its balls', () => {
    expect(facts('4 4 4 1 1 1')).toEqual(['15 off over 1, bowled by T. Patkar']);
    expect(facts('0 0 0 0 0 0')).toEqual(['A maiden, over 1 by T. Patkar']);
    expect(facts('4 4 4 4 4 4 4 4 4 4 4 4 4')).toContain('50 for A. Rao, from 13 balls');
  });
  it('names the over that moved the comparison most, from six runs up', () => {
    expect(facts('4 4 0 1 1 0', '0 0 1 0 0 0')).toEqual(['Biggest swing, over 1: Mumbai gained 9 on the other side']);
    expect(facts('1 1 0 1 1 0', '0 0 1 0 0 0')).toEqual([]);
  });
  it('is empty before the first ball', () => expect(moments([], 20)).toEqual([]));
});

describe('chat with the match in it', () => {
  const at = (s: number) => new Date(Date.UTC(2026, 11, 23, 10, 0, s)).toISOString();
  const say = (id: number, s: number): ChatMessage => ({ id, match_id: 'demo', user: { id: 'u', name: 'Asha' }, text: `m${id}`, created_at: at(s) });
  const balls = bowl('W 1 W 6 6 6').map((b, i) => ({ ...b, created_at: at(i * 10) }));

  it('puts wickets and big overs between the messages, and joins neighbours', () => {
    const lines = withMatch([say(1, 5), say(2, 15), say(3, 55)], balls, 20);
    expect(lines.map((l) => (l.kind === 'message' ? l.message.text : l.text))).toEqual(['m1', 'm2', 'Over 1, 19 runs', 'm3']);
  });
  it('shows nothing from before the first message', () => {
    expect(withMatch([say(1, 58)], balls, 20)).toHaveLength(1);
    expect(withMatch([], balls, 20)).toEqual([]);
  });
});
