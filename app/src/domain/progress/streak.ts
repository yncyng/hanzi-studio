/** Streak (SPEC §14): consecutive credited study days, ending today (or yesterday while today is still open). */
import type { DailyStat } from '../events/types';
import { addDays } from '../studyDay';

export function currentStreak(stats: Record<string, DailyStat>, today: string): number {
  let day = stats[today]?.streakCredit ? today : addDays(today, -1);
  let n = 0;
  while (stats[day]?.streakCredit) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

/** Milestones that earn the seal stamp (§17.3). */
export const STREAK_MILESTONES = [7, 30, 60, 100, 180, 365];
