// Sliding-window rate limiter (M5: 5 messages per rolling 10 seconds per user). Pure: time is a parameter.
// Only attempts that are allowed are recorded, so Retry-After is exact and a fan who keeps tapping is
// let back in as soon as the oldest message leaves the window, instead of being locked out for good.
export class SlidingWindowLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
  ) {}

  hit(key: string, now: number = Date.now()): { allowed: boolean; retryAfterMs: number } {
    const recent = (this.hits.get(key) ?? []).filter((t) => t > now - this.windowMs);
    if (recent.length >= this.limit) {
      this.hits.set(key, recent);
      return { allowed: false, retryAfterMs: (recent[0] as number) + this.windowMs - now };
    }
    recent.push(now);
    this.hits.set(key, recent);
    return { allowed: true, retryAfterMs: 0 };
  }

  /** Forgets fans who have been quiet longer than the window, so memory does not grow with every user ever seen */
  sweep(now: number = Date.now()): void {
    for (const [key, times] of this.hits) {
      const recent = times.filter((t) => t > now - this.windowMs);
      if (recent.length === 0) this.hits.delete(key);
      else this.hits.set(key, recent);
    }
  }

  get trackedUsers(): number {
    return this.hits.size;
  }
}
