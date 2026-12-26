// The browser half of the reconnect guarantee (docs/02 section 5.2, docs/06 section 5.5).
//   - remembers the last seq it handed to the page and reconnects with `since=<lastSeq>`
//   - backs off 0.5 s, 1 s, 2 s, then 5 s (plus or minus 20% jitter) and resets once a connection stays up 30 s
//   - ignores any ball it already has (the server never repeats one, but a REST backfill could overlap)
//   - drops the socket when the browser goes offline, because it may never report a close
//   - asks over REST when nothing has arrived for 5 s, and reconnects if the server has balls this connection did not bring
//   - if a ball ever skips ahead, it backfills the gap over REST before delivering anything newer
//   - stops for good on close 4404 / 4400 (the match does not exist or the request is malformed)
import type { Ball, ServerMessage } from '../types/api';

export type ConnState = 'connecting' | 'live' | 'catching_up' | 'reconnecting' | 'offline' | 'failed';

export type SocketLike = {
  onopen: ((ev: unknown) => void) | null;
  onmessage: ((ev: { data: unknown }) => void) | null;
  onclose: ((ev: { code: number }) => void) | null;
  onerror: ((ev: unknown) => void) | null;
  close: (code?: number, reason?: string) => void;
};

export type LiveClientOptions = {
  matchId: string;
  /** The last seq the page already has (or the start of the window it wants to show) */
  since: number;
  wsUrl: (matchId: string, since: number) => string;
  fetchBalls: (since: number) => Promise<Ball[]>;
  onBall: (ball: Ball) => void;
  onState: (state: ConnState, detail?: { code?: number }) => void;
  /** Any message that is not a ball or the replay marker (leaderboard pushes today; chat and commentary later) */
  onMessage?: (message: ServerMessage) => void;
  /** Fired after a reconnect, once the missed balls have been replayed */
  onCaughtUp?: (count: number) => void;
  /** The server is behind what this page has: its database was put back. The page must forget its balls, they are sent again. */
  onRewound?: () => void;
  /** Fired after every replay_complete (the first one means "the feed is loaded") */
  onReady?: () => void;
  createSocket?: (url: string) => SocketLike;
  backoffMs?: readonly number[];
  random?: () => number;
};

const DEFAULT_BACKOFF = [500, 1000, 2000, 5000] as const;
const STABLE_AFTER_MS = 30_000;
// A ball comes every 2 to 3 s. The later steps are for a match that is over or paused, where silence is normal.
const SILENT_AFTER_MS = [5000, 10_000, 20_000, 40_000] as const;
const FATAL_CODES = new Set([4400, 4404]);
const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false;

export class LiveClient {
  private lastSeq: number;
  private socket: SocketLike | null = null;
  private generation = 0; // events from an older socket are ignored
  private attempt = 0;
  private closed = false;
  private everLive = false;
  private replaying = false;
  private replayed = 0;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private stableTimer: ReturnType<typeof setTimeout> | undefined;
  private silenceTimer: ReturnType<typeof setTimeout> | undefined;
  private quietChecks = 0; // how often in a row the silence turned out to be real
  private queue: Promise<void> = Promise.resolve(); // messages are handled strictly one after another

  constructor(private readonly o: LiveClientOptions) {
    this.lastSeq = o.since;
  }

  get seq(): number {
    return this.lastSeq;
  }

  start(): void {
    this.connect();
  }

  close(): void {
    this.closed = true;
    this.generation++;
    clearTimeout(this.retryTimer);
    clearTimeout(this.stableTimer);
    this.stopListening();
    this.socket?.close(1000, 'page closed');
    this.socket = null;
  }

  /** The browser came back online: do not wait for the backoff timer */
  reconnectNow(): void {
    if (this.closed || this.socket) return; // already connected or connecting
    clearTimeout(this.retryTimer);
    this.attempt = 0;
    this.connect();
  }

  /** The browser went offline. An open socket may never report it, so give it up here and let a retry replay the gap. */
  notifyOffline(): void {
    if (this.closed) return;
    if (!this.socket) return this.o.onState('offline');
    this.drop('offline');
  }

  /** Gives up a socket that has not reported a close, and starts the retries */
  private drop(reason: string): void {
    const old = this.socket;
    this.generation++; // whatever it still sends comes back in the replay
    this.socket = null;
    old?.close(1000, reason);
    this.onClosed(1006);
  }

  private stopListening(): void {
    clearTimeout(this.silenceTimer);
    this.silenceTimer = undefined;
  }

  /** Called on every sign of life: starts the wait for the next one */
  private listen(): void {
    clearTimeout(this.silenceTimer);
    const ms = SILENT_AFTER_MS[Math.min(this.quietChecks, SILENT_AFTER_MS.length - 1)] as number;
    this.silenceTimer = setTimeout(() => void this.checkSilence(), this.jitter(ms));
  }

  // A server that is gone and a match that is paused look the same from here: nothing arrives. The network may take
  // 10 s or more to report the first (KB-46), so the question goes over REST.
  // It does not shorten a deploy on Render: for about 8 s after the switch, new requests are held up there as well.
  private async checkSilence(): Promise<void> {
    this.quietChecks++;
    this.listen(); // no answer, or a failed one, says nothing about this connection: ask again later
    const timer = this.silenceTimer;
    const newer = await this.o.fetchBalls(this.lastSeq).catch(() => []);
    if (timer !== this.silenceTimer) return; // it spoke meanwhile, or it is closed
    if (newer.some((b) => b.seq > this.lastSeq)) this.drop('silent');
  }

  /** Plus or minus 20%, so that all fans do not come at the same moment */
  private jitter(ms: number): number {
    return Math.round(ms * (1 + ((this.o.random ?? Math.random)() * 0.4 - 0.2)));
  }

  private connect(): void {
    const generation = ++this.generation;
    if (!isOffline()) this.o.onState(this.everLive ? 'reconnecting' : 'connecting');
    const create = this.o.createSocket ?? ((url: string) => new WebSocket(url) as unknown as SocketLike);
    const socket = create(this.o.wsUrl(this.o.matchId, this.lastSeq));
    this.socket = socket;

    socket.onopen = () => {
      if (generation !== this.generation) return;
      this.replaying = true;
      this.replayed = 0;
      if (this.everLive) this.o.onState('catching_up');
      clearTimeout(this.stableTimer);
      this.stableTimer = setTimeout(() => (this.attempt = 0), STABLE_AFTER_MS);
      this.listen();
    };
    socket.onmessage = (ev) => {
      if (generation !== this.generation) return;
      const text = typeof ev.data === 'string' ? ev.data : String(ev.data);
      this.queue = this.queue.then(() => this.handle(text, generation)).catch(() => undefined);
    };
    socket.onclose = (ev) => {
      if (generation !== this.generation) return;
      this.socket = null;
      this.onClosed(ev.code);
    };
    socket.onerror = () => undefined; // a close event always follows
  }

  private onClosed(code: number): void {
    clearTimeout(this.stableTimer);
    this.stopListening();
    this.replaying = false;
    if (this.closed) return;
    if (FATAL_CODES.has(code)) return this.o.onState('failed', { code });

    if (code === 4429) this.attempt = Math.max(this.attempt, 3); // too many connections: back off hard
    const steps = this.o.backoffMs ?? DEFAULT_BACKOFF;
    const base = steps[Math.min(this.attempt, steps.length - 1)] as number;
    this.attempt++;
    this.o.onState(isOffline() ? 'offline' : 'reconnecting');
    this.retryTimer = setTimeout(() => this.connect(), this.jitter(base));
  }

  private async handle(text: string, generation: number): Promise<void> {
    let msg: ServerMessage;
    try {
      msg = JSON.parse(text) as ServerMessage;
    } catch {
      return;
    }
    if (generation !== this.generation) return;
    if (msg.type === 'ball') this.quietChecks = 0;
    this.listen();

    if (msg.type === 'ball') return this.acceptBall(msg as Ball, generation);

    if (msg.type === 'replay_complete') {
      if (Number(msg.last_seq) < this.lastSeq) {
        this.lastSeq = 0;
        this.o.onRewound?.();
        return this.drop('rewound');
      }
      const wasReconnect = this.everLive;
      this.everLive = true;
      this.replaying = false;
      this.o.onState('live');
      this.o.onReady?.();
      if (wasReconnect && this.replayed > 0) this.o.onCaughtUp?.(this.replayed);
      this.replayed = 0;
    }
    // Everything else goes to the page, which ignores the types it does not know (docs/06 section 5.2)
    else this.o.onMessage?.(msg);
  }

  private async acceptBall(ball: Ball, generation: number): Promise<void> {
    if (ball.seq <= this.lastSeq) return;
    if (ball.seq > this.lastSeq + 1) {
      // Should never happen (the server replays in order). If it does, fill the hole over REST.
      try {
        const missing = await this.o.fetchBalls(this.lastSeq);
        if (generation !== this.generation) return;
        for (const m of missing) this.deliver(m);
      } catch {
        this.socket?.close(); // reconnect: the server replays from our lastSeq
        return;
      }
    }
    this.deliver(ball);
  }

  private deliver(ball: Ball): void {
    if (ball.seq <= this.lastSeq) return;
    this.lastSeq = ball.seq;
    if (this.replaying) this.replayed++;
    this.o.onBall(ball);
  }
}
