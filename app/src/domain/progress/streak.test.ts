import { describe, expect, test } from 'vitest';
import { applyEvent } from '../events/project';
import { type AppEvent, type EventDraft, emptyState, type ProjectionState } from '../events/types';
import { currentStreak } from './streak';

let n = 0;
const ev = (d: EventDraft, iso: string, tz = 480): AppEvent =>
  ({
    id: `e${String(n++).padStart(6, '0')}`,
    ts: Date.parse(iso),
    tzOffsetMin: tz,
    deviceId: 'd',
    contentVersion: 1,
    ...d,
  }) as AppEvent;
const tick = (ms: number) => ({ type: 'activity.tick' as const, payload: { activeMs: ms } });

function withDueCard(s: ProjectionState, due: number) {
  s.cards['reading:w1'] = {
    id: 'reading:w1',
    facet: 'reading',
    itemId: 'w1',
    unlockedAt: 0,
    suspended: false,
    fsrs: {
      stability: 2,
      stabilityFast: 2,
      difficulty: 5,
      state: 2,
      due,
      lastReview: due - 1e8,
      reps: 2,
      lapses: 0,
      scheduledDays: 1,
      learningStep: 0,
    },
  };
}

describe('streak credit (§14)', () => {
  test('30 active minutes earns credit', () => {
    const s = emptyState();
    applyEvent(s, ev(tick(29 * 60_000), '2026-03-02T02:00:00Z'));
    expect(s.dailyStats['2026-03-02']!.streakCredit).toBe(false);
    applyEvent(s, ev(tick(60_000), '2026-03-02T03:00:00Z'));
    expect(s.dailyStats['2026-03-02']!.streakCredit).toBe(true);
  });

  test('reviewing every card due at the start of the day earns credit (due cleared)', () => {
    const s = emptyState();
    withDueCard(s, Date.parse('2026-03-01T00:00:00Z'));
    applyEvent(s, ev(tick(1000), '2026-03-02T02:00:00Z'));
    const d = s.dailyStats['2026-03-02']!;
    expect(d.dueAtStart).toBe(1);
    expect(d.streakCredit).toBe(false);
    // A review event without an SRS handler still runs the day bookkeeping.
    applyEvent(
      s,
      ev(
        { type: 'review', payload: { cardId: 'reading:w1', rating: 3, grader: 'auto', responseMs: 1, errorTags: [] } },
        '2026-03-02T02:05:00Z',
      ),
    );
    expect(d.dueCleared).toBe(true);
    expect(d.streakCredit).toBe(true);
  });

  test('04:00 local boundary: 03:59 counts for the previous study day', () => {
    const s = emptyState();
    applyEvent(s, ev(tick(31 * 60_000), '2026-03-02T19:59:00Z')); // 03:59 on the 3rd in UTC+8
    expect(s.dailyStats['2026-03-02']?.activeMs).toBe(31 * 60_000);
    expect(s.dailyStats['2026-03-03']).toBeUndefined();
  });

  test('consecutive credited days make the streak; an uncredited day breaks it; today may still be open', () => {
    const s = emptyState();
    for (const d of ['2026-03-01', '2026-03-02', '2026-03-04', '2026-03-05'])
      applyEvent(s, ev(tick(31 * 60_000), `${d}T06:00:00Z`));
    expect(currentStreak(s.dailyStats, '2026-03-05')).toBe(2);
    expect(currentStreak(s.dailyStats, '2026-03-06')).toBe(2); // today open, yesterday credited
    expect(currentStreak(s.dailyStats, '2026-03-07')).toBe(0);
  });

  test('a time-zone change shortens or lengthens a day but never double-counts', () => {
    const s = emptyState();
    applyEvent(s, ev(tick(20 * 60_000), '2026-07-01T01:00:00Z', 480)); // Taipei: 09:00 on the 1st
    applyEvent(s, ev(tick(15 * 60_000), '2026-07-01T09:00:00Z', 60)); // London (BST): 10:00 on the 1st
    expect(Object.keys(s.dailyStats)).toEqual(['2026-07-01']);
    expect(s.dailyStats['2026-07-01']!.streakCredit).toBe(true);
  });
});
