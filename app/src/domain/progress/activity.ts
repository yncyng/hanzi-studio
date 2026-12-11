/**
 * Active time (SPEC §14): time counts while the app is visible and focused AND there was input (key, pointer
 * or audio play) in the last 60 s. The clock ticks every 5 s; the caller persists the total every 15 s.
 * Pure: every method takes the time.
 */
export const IDLE_MS = 60_000;
export const TICK_MS = 5_000;
export const FLUSH_MS = 15_000;

export class ActivityClock {
  private lastInput = -Infinity;
  private lastTick: number;
  private active = true;
  private pending = 0;

  constructor(now: number, visibleAndFocused = true) {
    this.lastTick = now;
    this.active = visibleAndFocused;
  }

  input(now: number) {
    this.lastInput = now;
  }

  /** Visibility or focus changed: close the running interval first so hidden time never counts. */
  setActive(now: number, visibleAndFocused: boolean) {
    this.tick(now);
    this.active = visibleAndFocused;
  }

  /** Advance to `now`; returns the active ms added. Only the part within 60 s of the last input counts. */
  tick(now: number): number {
    const from = this.lastTick;
    this.lastTick = now;
    if (!this.active || now <= from) return 0;
    // shortcut: an interval that starts idle and gets input counts from its start (≤ one 5 s tick extra).
    const add = Math.max(0, Math.min(now, this.lastInput + IDLE_MS) - from);
    this.pending += add;
    return add;
  }

  /** Take the accumulated active ms (for an activity.tick event). */
  take(): number {
    const p = this.pending;
    this.pending = 0;
    return p;
  }
}
