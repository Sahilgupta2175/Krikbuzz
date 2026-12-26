import { describe, expect, it, vi } from 'vitest';
import { useLiveMatch } from '../src/stores/live-match';
import { makeBall } from './helpers/socket';

const s = () => useLiveMatch.getState();

describe('live store: offline support', () => {
  it('stamps asOf when a ball arrives', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 22, 20, 14));
    s().reset('demo', 0);
    expect(s().asOf).toBeNull();
    s().applyBall(makeBall(1));
    expect(s().asOf).toBe(new Date(2026, 11, 22, 20, 14).getTime());
    vi.useRealTimers();
  });

  it('a ball already seen does not move asOf', () => {
    vi.useFakeTimers();
    vi.setSystemTime(1000);
    s().reset('demo', 0);
    s().applyBall(makeBall(1));
    vi.setSystemTime(9000);
    s().applyBall(makeBall(1));
    expect(s().asOf).toBe(1000);
    vi.useRealTimers();
  });

  it('wasOffline is set by going offline, kept while reconnecting, cleared by being live', () => {
    s().reset('demo', 0);
    expect(s().wasOffline).toBe(false);
    s().setConn('reconnecting');
    expect(s().wasOffline).toBe(false);
    s().setConn('offline');
    expect(s().wasOffline).toBe(true);
    s().setConn('reconnecting');
    s().setConn('catching_up');
    expect(s().wasOffline).toBe(true);
    s().setConn('live');
    expect(s().wasOffline).toBe(false);
  });

  it('reset clears both', () => {
    s().setConn('offline');
    s().applyBall(makeBall(1));
    s().reset('demo', 0);
    expect(s()).toMatchObject({ asOf: null, wasOffline: false });
  });

  it('restore puts saved balls on screen as ready, with the saved time and the given connection state', () => {
    s().restore('demo', [makeBall(8), makeBall(9)], 123, 'offline');
    expect(s()).toMatchObject({ matchId: 'demo', lastSeq: 9, conn: 'offline', ready: true, asOf: 123, failure: null });
    expect(s().balls.map((b) => b.seq)).toEqual([8, 9]);
  });

  it('restore with no balls is still ready and starts at seq 0', () => {
    s().restore('demo', [], 5, 'failed');
    expect(s()).toMatchObject({ lastSeq: 0, ready: true, conn: 'failed' });
  });
});
