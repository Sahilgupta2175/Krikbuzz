import type { Ball } from '../../src/types/api';
import type { SocketLike } from '../../src/lib/live-client';

export const makeBall = (seq: number, over: Partial<Ball> = {}): Ball => ({
  type: 'ball',
  match_id: 'demo',
  seq,
  innings: 1,
  over: Math.floor((seq - 1) / 6),
  ball_in_over: ((seq - 1) % 6) + 1,
  legal: true,
  runs_bat: 1,
  extras: 0,
  extra_type: null,
  wicket: false,
  dismissal: null,
  batter: 'A. Rao',
  non_striker: 'K. Mehta',
  bowler: 'T. Patkar',
  commentary: null,
  commentary_source: null,
  created_at: '2026-12-23T10:00:00.000Z',
  score: { innings: 1, runs: seq, wickets: 0, overs: `${Math.floor(seq / 6)}.${seq % 6}`, legal_balls: seq, run_rate: 6, target: null, required_run_rate: null },
  ...over,
});

// A WebSocket stand-in the test drives by hand
export class FakeSocket implements SocketLike {
  static all: FakeSocket[] = [];
  onopen: SocketLike['onopen'] = null;
  onmessage: SocketLike['onmessage'] = null;
  onclose: SocketLike['onclose'] = null;
  onerror: SocketLike['onerror'] = null;
  closedWith: number | undefined;
  closeCalled = false;
  constructor(readonly url: string) {
    FakeSocket.all.push(this);
  }
  close(code?: number) {
    this.closeCalled = true;
    this.closedWith = code;
  }
  open() {
    this.onopen?.({});
  }
  send(msg: unknown) {
    this.onmessage?.({ data: JSON.stringify(msg) });
  }
  drop(code = 1006) {
    this.onclose?.({ code });
  }
  static reset() {
    FakeSocket.all = [];
  }
  static get last(): FakeSocket {
    return FakeSocket.all.at(-1) as FakeSocket;
  }
}
