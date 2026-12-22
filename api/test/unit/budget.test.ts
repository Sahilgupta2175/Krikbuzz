import { describe, expect, it } from 'vitest';
import { LlmBudget } from '../../src/modules/ai/budget.js';

const limits = { maxRpm: 25, reserveRpm: 8, commentaryPerMin: 10, maxPerDay: 100 };
const T0 = 1_000_000;

describe('LLM budget for commentary', () => {
  it('allows commentary while fans watch and nothing has been spent', () => {
    expect(new LlmBudget(limits, T0).allowCommentary(1, T0)).toBe(true);
  });

  it('never spends on a match nobody is watching', () => {
    expect(new LlmBudget(limits, T0).allowCommentary(0, T0)).toBe(false);
  });

  it('stops at the commentary cap of 10 a minute, then resumes as calls leave the window', () => {
    const b = new LlmBudget(limits, T0);
    for (let i = 0; i < 10; i++) b.record('commentary', T0 + i * 1000);
    expect(b.allowCommentary(5, T0 + 10_000)).toBe(false);
    expect(b.allowCommentary(5, T0 + 60_500)).toBe(true); // the first call is more than a minute old
  });

  it('keeps room for moderation and Ask: commentary stops at maxRpm minus the reserve (17)', () => {
    const b = new LlmBudget(limits, T0);
    for (let i = 0; i < 17; i++) b.record(i % 2 ? 'moderation' : 'ask', T0 + i);
    expect(b.allowCommentary(5, T0 + 100)).toBe(false);
    const fewer = new LlmBudget(limits, T0);
    for (let i = 0; i < 16; i++) fewer.record('moderation', T0 + i);
    expect(fewer.allowCommentary(5, T0 + 100)).toBe(true);
  });

  it('counts only commentary calls against the commentary cap', () => {
    const b = new LlmBudget(limits, T0);
    for (let i = 0; i < 9; i++) b.record('commentary', T0 + i);
    for (let i = 0; i < 5; i++) b.record('ask', T0 + i);
    expect(b.allowCommentary(1, T0 + 100)).toBe(true); // 14 calls in total, 9 of them commentary
    b.record('commentary', T0 + 101);
    expect(b.allowCommentary(1, T0 + 102)).toBe(false);
  });

  it('stops for the day at maxPerDay and starts again the next day', () => {
    const small = new LlmBudget({ ...limits, maxPerDay: 3 }, T0);
    for (let i = 0; i < 3; i++) small.record('moderation', T0 + i * 61_000);
    expect(small.allowCommentary(1, T0 + 4 * 61_000)).toBe(false);
    expect(small.allowCommentary(1, T0 + 25 * 3_600_000)).toBe(true);
  });

  it('a cap of 0 turns LLM commentary off', () => {
    expect(new LlmBudget({ ...limits, commentaryPerMin: 0 }, T0).allowCommentary(3, T0)).toBe(false);
  });
});
