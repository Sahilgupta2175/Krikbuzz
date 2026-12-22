import { beforeEach, describe, expect, it } from 'vitest';
import { useAsk } from '../src/stores/ask';

const answer = { answer: 'a', refused: false, facts_used: [], as_of_seq: 1 };
beforeEach(() => useAsk.getState().reset('demo'));

describe('ask store', () => {
  it('adds answers oldest first with increasing ids', () => {
    useAsk.getState().add('q1', answer);
    useAsk.getState().add('q2', answer);
    const { entries } = useAsk.getState();
    expect(entries.map((e) => e.question)).toEqual(['q1', 'q2']);
    expect(entries[1]!.id).toBeGreaterThan(entries[0]!.id);
  });
  it('keeps only the last 30', () => {
    for (let i = 0; i < 45; i++) useAsk.getState().add(`q${i}`, answer);
    const { entries } = useAsk.getState();
    expect(entries).toHaveLength(30);
    expect(entries[0]?.question).toBe('q15');
    expect(entries.at(-1)?.question).toBe('q44');
  });
  it('reset clears the list for a new match', () => {
    useAsk.getState().add('q', answer);
    useAsk.getState().reset('final-2026');
    expect(useAsk.getState()).toMatchObject({ matchId: 'final-2026', entries: [] });
  });
});
