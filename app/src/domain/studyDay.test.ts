import { describe, expect, test } from 'vitest';
import { addDays, daysBetween, studyDay, studyDayEnd } from './studyDay';

const utc = (s: string) => Date.parse(s);

describe('study day (04:00 boundary)', () => {
  test('03:59 local belongs to the previous day, 04:00 to the new one', () => {
    // UTC+8: local 2026-03-10 03:59 = 2026-03-09T19:59Z
    expect(studyDay(utc('2026-03-09T19:59:00Z'), 480)).toBe('2026-03-09');
    expect(studyDay(utc('2026-03-09T20:00:00Z'), 480)).toBe('2026-03-10');
  });

  test('negative offsets', () => {
    // UTC-5: local 2026-03-10 02:00 = 07:00Z → still the 9th
    expect(studyDay(utc('2026-03-10T07:00:00Z'), -300)).toBe('2026-03-09');
    expect(studyDay(utc('2026-03-10T09:00:00Z'), -300)).toBe('2026-03-10');
  });

  test('a time-zone change never double-counts: days are keyed by string', () => {
    // Fly Taipei (UTC+8) → London (UTC+0) on the same instant: day labels differ only by the local clock.
    const t = utc('2026-07-01T02:00:00Z');
    expect(studyDay(t, 480)).toBe('2026-07-01');
    expect(studyDay(t, 0)).toBe('2026-06-30');
  });

  test('day arithmetic and day end', () => {
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(daysBetween('2026-01-01', '2026-03-01')).toBe(59);
    expect(new Date(studyDayEnd(utc('2026-03-09T20:00:00Z'), 480)).toISOString()).toBe('2026-03-10T20:00:00.000Z');
  });
});
