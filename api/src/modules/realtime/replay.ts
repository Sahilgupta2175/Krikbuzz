// The reconnect guarantee (M3, docs/02 section 5.2). For one connected fan:
//
//   1. the fan is subscribed to live messages FIRST, and they are held in a buffer
//   2. every stored ball with seq > since is sent, in order
//   3. the buffer is flushed, skipping any ball whose seq was already sent
//   4. `replay_complete` is sent and the fan goes live
//
// Subscribing before the replay query closes the gap where a ball is committed between the query and
// the subscription. Skipping by seq closes the duplicate where that same ball is in both. Steps 3 and 4
// run in one synchronous block, so no live message can slip in between them.

export type LiveMessage = { type: string; seq?: number; [key: string]: unknown };

export type ReplayChannelOptions = {
  matchId: string;
  /** The last seq the client already has (0 = send everything stored) */
  since: number;
  /** Sends one already-serialized message to the client */
  emit: (text: string) => void;
  /** Called if the buffer overflows (a replay that takes too long). The caller drops the client; it reconnects and replays. */
  onOverflow: () => void;
  maxBuffer?: number;
};

const DEFAULT_MAX_BUFFER = 5000;

// Fans are replayed the same ball objects (recent-balls.ts), so each is turned into text once, not once per fan
const texts = new WeakMap<LiveMessage, string>();
function textOf(ball: LiveMessage): string {
  let text = texts.get(ball);
  if (text === undefined) texts.set(ball, (text = JSON.stringify(ball)));
  return text;
}

export class ReplayChannel {
  private buffering = true;
  private closed = false;
  private buffer: { msg: LiveMessage; text: string }[] = [];
  private lastBallSeq: number;

  constructor(private readonly o: ReplayChannelOptions) {
    this.lastBallSeq = o.since;
  }

  get lastSeq(): number {
    return this.lastBallSeq;
  }

  /** A live message from the hub. `text` is the message serialized once for all fans. */
  deliver(msg: LiveMessage, text: string): void {
    if (this.closed) return;
    if (this.buffering) {
      if (this.buffer.length >= (this.o.maxBuffer ?? DEFAULT_MAX_BUFFER)) {
        this.closed = true;
        this.buffer = [];
        this.o.onOverflow();
        return;
      }
      this.buffer.push({ msg, text });
      return;
    }
    this.emitLive(msg, text);
  }

  /**
   * Replays everything after `since`, flushes the buffer, then goes live. `fetchPage(afterSeq)` returns the next
   * stored balls in order, at most `pageSize` of them. A short page ends the replay: the fan was subscribed
   * first, so any ball stored after that query is already in the buffer. Asking again until a page came back
   * empty never finishes when queries queue for longer than the gap between balls.
   * `matchIsAt`: only for a fan who is ahead of the match, because the database was put back. The closing message then says
   * where the match is, so the page can start again. Without it, it would say "Live" and wait for numbers far away.
   */
  async run(fetchPage: (afterSeq: number) => Promise<LiveMessage[]>, pageSize = 1, matchIsAt?: number): Promise<void> {
    for (;;) {
      const page = await fetchPage(this.lastBallSeq);
      if (this.closed) return;
      for (const ball of page) this.emitBall(ball, textOf(ball));
      if (page.length < pageSize) break;
    }

    // Steps 3 and 4: no await below, so nothing can be delivered in between
    const held = this.buffer;
    this.buffer = [];
    for (const { msg, text } of held) this.emitLive(msg, text);
    this.o.emit(JSON.stringify({ type: 'replay_complete', match_id: this.o.matchId, last_seq: matchIsAt ?? this.lastBallSeq }));
    this.buffering = false;
  }

  close(): void {
    this.closed = true;
    this.buffer = [];
  }

  private emitLive(msg: LiveMessage, text: string): void {
    if (msg.type === 'ball') this.emitBall(msg, text);
    else this.o.emit(text); // commentary, chat, leaderboard...: separate messages that never wait for a ball
  }

  private emitBall(msg: LiveMessage, text: string): void {
    const seq = msg.seq as number;
    if (seq <= this.lastBallSeq) return; // already sent: the duplicate the buffer could otherwise cause
    this.lastBallSeq = seq;
    this.o.emit(text);
  }
}
