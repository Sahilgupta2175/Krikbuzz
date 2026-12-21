import { logger } from '../../lib/logger.js';

// A minimal in-process publish/subscribe seam. The WebSocket server (next feature) subscribes
// sockets here. Publishing happens only AFTER the database commit, so a subscriber never sees a
// ball that is not durable (docs/02 section 5.1).
type Listener = (message: unknown) => void;

export class Hub {
  private readonly subscribers = new Map<string, Set<Listener>>();

  subscribe(matchId: string, listener: Listener): () => void {
    const set = this.subscribers.get(matchId) ?? new Set<Listener>();
    set.add(listener);
    this.subscribers.set(matchId, set);
    return () => set.delete(listener);
  }

  publish(matchId: string, message: unknown): void {
    for (const listener of this.subscribers.get(matchId) ?? []) {
      try {
        listener(message);
      } catch (err) {
        // one broken subscriber must never stop the ball pipeline
        logger.error({ err, matchId }, 'hub listener failed');
      }
    }
  }

  subscriberCount(matchId: string): number {
    return this.subscribers.get(matchId)?.size ?? 0;
  }
}

export const hub = new Hub();
