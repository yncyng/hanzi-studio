/**
 * Study-day maths (SPEC §8.4). A study day starts at 04:00 local time.
 * `tzOffsetMin` is the local offset from UTC in minutes, east positive (UTC+8 → 480), i.e. -Date#getTimezoneOffset().
 */
export const DAY_START_HOUR = 4;
const DAY_MS = 86_400_000;

export function studyDay(ts: number, tzOffsetMin: number): string {
  return new Date(ts + tzOffsetMin * 60_000 - DAY_START_HOUR * 3_600_000).toISOString().slice(0, 10);
}

/** 'YYYY-MM-DD' ± n days. */
export function addDays(day: string, n: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS);
}

/** UTC ms at which the study day containing `ts` ends (next local 04:00). */
export function studyDayEnd(ts: number, tzOffsetMin: number): number {
  const day = studyDay(ts, tzOffsetMin);
  return Date.parse(`${addDays(day, 1)}T00:00:00Z`) + DAY_START_HOUR * 3_600_000 - tzOffsetMin * 60_000;
}
