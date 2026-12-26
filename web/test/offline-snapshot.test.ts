import { describe, expect, it, vi } from 'vitest';
import { formatClock } from '../src/lib/format';
import { loadMatchesSnapshot, loadMatchSnapshot, saveMatchesSnapshot, saveMatchSnapshot, SNAPSHOT_BALLS } from '../src/lib/offline-snapshot';
import { makeBall } from './helpers/socket';
import { detail, summary } from './helpers/render';

const balls = (n: number) => Array.from({ length: n }, (_, i) => makeBall(i + 1));

describe('match snapshot', () => {
  it('round trips the match, the time it was saved and the balls', () => {
    const match = detail();
    saveMatchSnapshot(match, balls(3), 1_700_000_000_000);
    expect(loadMatchSnapshot('demo')).toEqual({ saved_at: 1_700_000_000_000, match, balls: balls(3) });
  });

  it('keeps two innings of balls, oldest dropped, so the scorecard works offline too', () => {
    saveMatchSnapshot(detail(), balls(SNAPSHOT_BALLS + 20));
    const kept = loadMatchSnapshot('demo')?.balls.map((b) => b.seq);
    expect(kept).toHaveLength(300);
    expect([kept?.[0], kept?.at(-1)]).toEqual([21, 320]);
  });

  it('keeps one snapshot per match', () => {
    saveMatchSnapshot(detail(), balls(2));
    saveMatchSnapshot(detail({ id: 'final-2026' }), balls(5));
    expect(loadMatchSnapshot('demo')?.balls).toHaveLength(2);
    expect(loadMatchSnapshot('final-2026')?.balls).toHaveLength(5);
    expect(loadMatchSnapshot('other')).toBeNull();
  });

  it('saving again replaces the old one', () => {
    saveMatchSnapshot(detail(), balls(2), 1);
    saveMatchSnapshot(detail(), balls(4), 2);
    expect(loadMatchSnapshot('demo')).toMatchObject({ saved_at: 2, balls: expect.arrayContaining([expect.objectContaining({ seq: 4 })]) });
  });

  it('holds only public match data: no token, chat, predictions or questions', () => {
    saveMatchSnapshot(detail(), balls(2));
    const keys = Object.keys(localStorage);
    expect(keys).toEqual(['krikbuzz:v1:match:demo']);
    expect(Object.keys(JSON.parse(localStorage.getItem(keys[0] as string) as string) as object).sort()).toEqual(['balls', 'match', 'saved_at']);
  });

  it.each([
    ['not JSON', '{oops'],
    ['null', 'null'],
    ['an array', '[]'],
    ['no saved_at', JSON.stringify({ match: detail(), balls: [] })],
    ['saved_at not a number', JSON.stringify({ saved_at: 'yesterday', match: detail(), balls: [] })],
    ['saved_at infinite', '{"saved_at":1e999,"match":null,"balls":[]}'],
    ['no match', JSON.stringify({ saved_at: 1, balls: [] })],
    ['a match with another id', JSON.stringify({ saved_at: 1, match: detail({ id: 'someone-else' }), balls: [] })],
    ['a match without innings', JSON.stringify({ saved_at: 1, match: { ...detail(), innings: undefined }, balls: [] })],
    ['balls not an array', JSON.stringify({ saved_at: 1, match: detail(), balls: {} })],
    ['a ball with no score', JSON.stringify({ saved_at: 1, match: detail(), balls: [{ ...makeBall(1), score: undefined }] })],
    ['a ball with text for seq', JSON.stringify({ saved_at: 1, match: detail(), balls: [{ ...makeBall(1), seq: 'x' }] })],
  ])('treats %s as nothing saved, without throwing', (_name, raw) => {
    localStorage.setItem('krikbuzz:v1:match:demo', raw);
    expect(loadMatchSnapshot('demo')).toBeNull();
  });

  it('never throws when storage is full or blocked', () => {
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    expect(() => saveMatchSnapshot(detail(), balls(2))).not.toThrow();
    expect(() => saveMatchesSnapshot([summary()])).not.toThrow();
    set.mockRestore();
    const get = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    expect(loadMatchSnapshot('demo')).toBeNull();
    expect(loadMatchesSnapshot()).toBeNull();
    get.mockRestore();
  });
});

describe('matches list snapshot', () => {
  it('round trips', () => {
    saveMatchesSnapshot([summary(), summary({ id: 'final-2026', status: 'scheduled', score: null })], 42);
    expect(loadMatchesSnapshot()).toEqual({ saved_at: 42, matches: [summary(), summary({ id: 'final-2026', status: 'scheduled', score: null })] });
  });
  it('is nothing when empty or damaged', () => {
    expect(loadMatchesSnapshot()).toBeNull();
    localStorage.setItem('krikbuzz:v1:matches', JSON.stringify({ saved_at: 1, matches: [{ id: 5 }] }));
    expect(loadMatchesSnapshot()).toBeNull();
  });
});

describe('formatClock', () => {
  it('is local HH:MM with leading zeros', () => {
    expect(formatClock(new Date(2026, 11, 22, 7, 4).getTime())).toBe('07:04');
    expect(formatClock(new Date(2026, 11, 22, 20, 14).getTime())).toBe('20:14');
    expect(formatClock(new Date(2026, 11, 22, 0, 0).getTime())).toBe('00:00');
  });
});
