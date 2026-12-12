/** Remediation rules (SPEC §13). Pure. */
import type { CardRow, ProjectionState, ToneStat, WeakItem, WeakReason } from '../events/types';

export const TONE_MIN_ATTEMPTS = 10;
export const TONE_WEAK_ERROR = 0.25;
export const WEAK_DIFFICULTY = 7;
export const WEAK_LAPSES = 2;
export const LAPSE_WINDOW_MS = 30 * 86_400_000;
export const WEAK_QUIET_MS = 14 * 86_400_000;
export const WEAK_CLEAR_STREAK = 3;

/** Tone pattern keys: single tones as heard ("T3"), confusions heard>answered ("T3>T2"), pairs ("P3-3"). */
export const singleKey = (heard: number) => `T${heard}`;
export const confusionKey = (heard: number, answered: number) => `T${heard}>T${answered}`;
export const pairKey = (a: number, b: number) => `P${a}-${b}`;

export function toneErrorRate(st: ToneStat | undefined): number | null {
  if (!st || st.recent.length < TONE_MIN_ATTEMPTS) return null;
  return st.recent.filter((ok) => !ok).length / st.recent.length;
}

/** A pattern is weak above a 25% error rate over its last 40 attempts, with at least 10 attempts. */
export function isWeakTone(st: ToneStat | undefined): boolean {
  const r = toneErrorRate(st);
  return r !== null && r > TONE_WEAK_ERROR;
}

/** Weak tone patterns (singles and pairs), weakest first. */
export function weakTones(stats: Record<string, ToneStat>): { key: string; rate: number }[] {
  return Object.values(stats)
    .filter((st) => /^(T\d|P\d-\d)$/.test(st.key) && isWeakTone(st))
    .map((st) => ({ key: st.key, rate: toneErrorRate(st)! }))
    .sort((a, b) => b.rate - a.rate);
}

/** Record one tone observation (from a drill or a reading card). */
export function recordTone(s: ProjectionState, key: string, ok: boolean, touch: (k: string) => void, window = 40) {
  const st = (s.toneStats[key] ??= { key, recent: [] });
  st.recent = [...st.recent, ok].slice(-window);
  touch(key);
}

/** §13.1 triggers after a review of `card`: difficulty ≥ 7 on any card, or ≥ 2 lapses in 30 days. */
export function weakTriggers(cards: CardRow[], now: number): WeakReason[] {
  const out: WeakReason[] = [];
  if (cards.some((c) => c.fsrs.difficulty >= WEAK_DIFFICULTY)) out.push('difficulty');
  const lapses = cards.flatMap((c) => c.lapseTimes ?? []).filter((t) => now - t <= LAPSE_WINDOW_MS).length;
  if (lapses >= WEAK_LAPSES) out.push('lapses');
  return out;
}

/** Weak at `now`: has reasons and a trigger within the last 14 days (§13.1 exit rule, applied at read time). */
export function isWeakItem(w: WeakItem | undefined, now: number): boolean {
  return !!w && w.reasons.length > 0 && now - (w.lastTrigger ?? w.since) < WEAK_QUIET_MS;
}
