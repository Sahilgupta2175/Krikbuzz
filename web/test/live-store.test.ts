import { beforeEach, describe, expect, it } from 'vitest';
import { useLiveMatch } from '../src/stores/live-match';
import { makeBall } from './helpers/socket';

const store = () => useLiveMatch.getState();

beforeEach(() => store().reset('demo', 0));

describe('live match store', () => {
  it('keeps balls in order and ignores a ball it already has', () => {
    for (const s of [1, 2, 3, 2, 1, 4]) store().applyBall(makeBall(s));
    expect(store().balls.map((b) => b.seq)).toEqual([1, 2, 3, 4]);
    expect(store().lastSeq).toBe(4);
  });

  it('starts counting from the since it was reset with', () => {
    store().reset('demo', 40);
    store().applyBall(makeBall(40)); // not newer than since: ignored
    store().applyBall(makeBall(41));
    expect(store().balls.map((b) => b.seq)).toEqual([41]);
  });

  it('keeps only the latest 600 balls so a match that never ends uses flat memory', () => {
    for (let s = 1; s <= 750; s++) store().applyBall(makeBall(s));
    expect(store().balls).toHaveLength(600);
    expect(store().balls[0]?.seq).toBe(151);
    expect(store().lastSeq).toBe(750);
  });

  describe('screen-reader announcements are for key moments only', () => {
    it('stays silent for ordinary balls', () => {
      store().applyBall(makeBall(1));
      store().applyBall(makeBall(2, { runs_bat: 4 }));
      expect(store().announcement).toBe('');
    });

    it('announces a wicket with the score', () => {
      store().applyBall(makeBall(1, { wicket: true, dismissal: 'bowled', runs_bat: 0, batter: 'A. Rao', score: { ...makeBall(1).score, runs: 42, wickets: 3, overs: '6.1' } }));
      expect(store().announcement).toBe('Wicket! A. Rao is bowled. 42 for 3, 6.1 overs');
    });

    it('announces the end of an over', () => {
      store().applyBall(makeBall(6, { ball_in_over: 6, over: 0 }));
      expect(store().announcement).toMatch(/^End of over 1\. /);
    });

    it('does not treat a wide on the 6th label as the end of an over', () => {
      store().applyBall(makeBall(6, { ball_in_over: 6, legal: false, extra_type: 'wide', extras: 1, runs_bat: 0 }));
      expect(store().announcement).toBe('');
    });

    it('announces a new innings', () => {
      store().applyBall(makeBall(1));
      store().applyBall(makeBall(2, { innings: 2 }));
      expect(store().announcement).toMatch(/^New innings\. /);
    });

    it('keeps the last announcement when a quiet ball arrives', () => {
      store().applyBall(makeBall(1, { wicket: true, dismissal: 'lbw' }));
      const said = store().announcement;
      store().applyBall(makeBall(2));
      expect(store().announcement).toBe(said);
    });

    it('says the current score once when the feed first loads', () => {
      store().applyBall(makeBall(1));
      store().markReady();
      expect(store().announcement).toMatch(/^\d+ for \d+, /);
    });
  });

  it('tracks connection, ping, notice and failure', () => {
    store().setConn('reconnecting');
    store().setPing(80);
    store().setNotice('Caught up 3 balls');
    expect(store()).toMatchObject({ conn: 'reconnecting', pingMs: 80, notice: 'Caught up 3 balls' });
    store().fail('nope');
    expect(store()).toMatchObject({ conn: 'failed', failure: 'nope' });
  });
});

describe('commentary arrives after the ball', () => {
  it('attaches the line to its ball', () => {
    store().applyBall(makeBall(1));
    store().applyBall(makeBall(2));
    store().applyCommentary(2, 'Lovely shot.', 'llm');
    expect(store().balls.map((b) => b.commentary)).toEqual([null, 'Lovely shot.']);
    expect(store().balls[1]?.commentary_source).toBe('llm');
  });
  it('ignores a ball it does not have, and a ball that already has its line', () => {
    store().applyBall(makeBall(1, { commentary: 'First line.', commentary_source: 'template' }));
    store().applyCommentary(1, 'Second line.', 'llm');
    store().applyCommentary(9, 'Nobody home.', 'llm');
    expect(store().balls).toHaveLength(1);
    expect(store().balls[0]?.commentary).toBe('First line.');
  });
  it('does not touch the last seq or the announcement', () => {
    store().applyBall(makeBall(1));
    const before = { lastSeq: store().lastSeq, announcement: store().announcement };
    store().applyCommentary(1, 'Line.', 'template');
    expect({ lastSeq: store().lastSeq, announcement: store().announcement }).toEqual(before);
  });
});
