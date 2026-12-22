// How many LLM calls we may spend (docs/12 section 2.1). Free tiers allow roughly 15-30 requests a minute, so
// the calls that matter (moderation, Ask) are always served and per-ball commentary only gets what is left.
// Pure apart from the clock, which is a parameter.
export type BudgetLimits = { maxRpm: number; reserveRpm: number; commentaryPerMin: number; maxPerDay: number };

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

export class LlmBudget {
  private readonly calls: { at: number; purpose: string }[] = [];
  private dayCount = 0;
  private dayStart: number;

  constructor(
    private readonly limits: BudgetLimits,
    start: number = Date.now(),
  ) {
    this.dayStart = start;
  }

  record(purpose: string, now: number = Date.now()): void {
    this.prune(now);
    this.calls.push({ at: now, purpose });
    this.dayCount += 1;
  }

  /** Commentary is the lowest priority: it runs only while fans are watching and the minute and day have room */
  allowCommentary(viewers: number, now: number = Date.now()): boolean {
    this.prune(now);
    if (viewers < 1) return false;
    if (this.dayCount >= this.limits.maxPerDay) return false;
    if (this.calls.length >= this.limits.maxRpm - this.limits.reserveRpm) return false;
    return this.calls.filter((c) => c.purpose === 'commentary').length < this.limits.commentaryPerMin;
  }

  get callsLastMinute(): number {
    this.prune(Date.now());
    return this.calls.length;
  }

  private prune(now: number): void {
    while (this.calls.length > 0 && (this.calls[0] as { at: number }).at <= now - MINUTE) this.calls.shift();
    if (now - this.dayStart >= DAY) {
      this.dayStart = now;
      this.dayCount = 0;
    }
  }
}
