/** Daily plan presets (SPEC §8.2) and the backlog throttle (§8.3). Pure. */
import type { DailyStat } from '../events/types';
import { addDays } from '../studyDay';

export type BlockId = 'reviews' | 'lesson' | 'writing' | 'sentences' | 'weak';
export const BLOCKS: { id: BlockId; title: string }[] = [
  { id: 'reviews', title: 'Reviews' },
  { id: 'lesson', title: 'New lesson' },
  { id: 'writing', title: 'Writing' },
  { id: 'sentences', title: 'Sentences' },
  { id: 'weak', title: 'Weak spots' },
];

export type Preset = 60 | 90 | 120;
export const PRESETS: Record<Preset, Record<BlockId, number>> = {
  60: { reviews: 25, lesson: 15, writing: 8, sentences: 7, weak: 5 },
  90: { reviews: 35, lesson: 17, writing: 15, sentences: 13, weak: 10 },
  120: { reviews: 45, lesson: 20, writing: 20, sentences: 20, weak: 15 },
};

export const THROTTLE_FLOOR = 100;
export const THROTTLE_FACTOR = 1.5;

/** Mean reviews over the 7 study days before `today` (days with no study count as 0). */
export function meanRecentReviews(stats: Record<string, DailyStat>, today: string): number {
  let sum = 0;
  for (let i = 1; i <= 7; i++) sum += stats[addDays(today, -i)]?.reviews ?? 0;
  return sum / 7;
}

/** New lessons are blocked while dueNow > max(100, 1.5 × mean of the last 7 study days). */
export function backlogThrottle(dueNow: number, stats: Record<string, DailyStat>, today: string) {
  const threshold = Math.max(THROTTLE_FLOOR, THROTTLE_FACTOR * meanRecentReviews(stats, today));
  return {
    blocked: dueNow > threshold,
    threshold: Math.floor(threshold),
    reviewsToUnlock: Math.max(0, Math.ceil(dueNow - threshold)),
  };
}
