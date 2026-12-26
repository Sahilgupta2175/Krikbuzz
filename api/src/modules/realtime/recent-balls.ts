// The stored balls of one match, held in memory while somebody watches it, so a crowd that joins or reconnects
// together costs one load and not two queries per fan (KB-08).
//
// The owner subscribes to the hub BEFORE the first after(), and passes every message to take(). A ball committed
// while a load runs is then either in the load's answer or held here, and is applied by seq: no gap, no duplicate.
import type { BallMessage } from '../matches/serializers.js';
import type { LiveMessage } from './replay.js';

// Balls come at most 2.8 s apart. A longer silence can mean that another process bowls this match and its balls
// do not reach this hub, so the next fan loads again.
const FRESH_MS = 5_000;
// The database prunes old innings (retention.ts). Loading again after this many balls drops them here too.
const MAX_GROWTH = 250;

export class RecentBalls {
  private balls: BallMessage[] = []; // no gaps: balls[i].seq === balls[0].seq + i
  private loaded = 0;
  private freshUntil = 0;
  private loading: Promise<boolean> | null = null;
  private held: LiveMessage[] = [];

  /** `load` returns every stored ball in order, or null if there is no such match */
  constructor(private readonly load: () => Promise<BallMessage[] | null>) {}

  /** A message from the hub */
  take(msg: LiveMessage): void {
    if (msg.type !== 'ball' && msg.type !== 'commentary') return;
    if (this.loading) this.held.push(msg);
    else this.apply(msg);
  }

  /** The last ball known here. 0: none yet */
  get last(): number {
    return this.balls.at(-1)?.seq ?? 0;
  }

  /** The balls after `seq`, or null if there is no such match */
  async after(seq: number): Promise<BallMessage[] | null> {
    // A fan who is ahead has a ball that another server stored, or numbers of a database that was put back: look again
    if ((Date.now() >= this.freshUntil || seq > this.last) && !(await (this.loading ??= this.reload()))) return null;
    return this.balls.slice(Math.max(0, seq + 1 - (this.balls[0]?.seq ?? 0)));
  }

  private async reload(): Promise<boolean> {
    try {
      const balls = await this.load();
      if (!balls) return false;
      this.balls = balls;
      this.loaded = balls.length;
      this.freshUntil = Date.now() + FRESH_MS;
      this.held.forEach((msg) => this.apply(msg));
      return true;
    } finally {
      this.loading = null;
      this.held = [];
    }
  }

  private apply(msg: LiveMessage): void {
    const seq = msg.seq as number;
    if (msg.type === 'commentary') {
      const i = seq - (this.balls[0]?.seq ?? 0);
      const ball = this.balls[i];
      // a new object: the old one may still be on its way to a fan
      if (ball) this.balls[i] = { ...ball, commentary: msg.text as string, commentary_source: msg.source as string };
      return;
    }
    const { last } = this;
    if (seq <= last) return;
    if (seq > last + 1 || this.balls.length - this.loaded >= MAX_GROWTH) {
      this.freshUntil = 0; // the next fan loads again
      return;
    }
    this.balls.push(msg as BallMessage);
    this.freshUntil = Date.now() + FRESH_MS;
  }
}
