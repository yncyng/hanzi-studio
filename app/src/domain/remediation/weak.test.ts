import { describe, expect, test } from 'vitest';
import { applyEvent } from '../events/project';
import { type AppEvent, type EventDraft, emptyState } from '../events/types';
import { isWeakItem, isWeakTone, weakTones, WEAK_QUIET_MS } from './weak';

let n = 0;
const ev = (d: EventDraft, ts: number): AppEvent =>
  ({ id: `e${String(n++).padStart(6, '0')}`, ts, tzOffsetMin: 0, deviceId: 'd', contentVersion: 1, ...d }) as AppEvent;
const drill = (heard: number, answered: number) => ({
  type: 'practice.attempt' as const,
  payload: {
    kind: 'tone-single' as const,
    itemId: 'y',
    correct: heard === answered,
    errorTags: [],
    responseMs: 900,
    toneKey: `T${heard}>T${answered}`,
  },
});

describe('§13.2 weak tones', () => {
  test('a pattern is weak above 25% errors over its last 40 attempts, with at least 10 attempts', () => {
    const s = emptyState();
    let t = 1;
    // 9 attempts, all wrong: not enough data yet.
    for (let i = 0; i < 9; i++) applyEvent(s, ev(drill(3, 2), t++));
    expect(isWeakTone(s.toneStats.T3)).toBe(false);
    applyEvent(s, ev(drill(3, 2), t++));
    expect(isWeakTone(s.toneStats.T3)).toBe(true);
    // 30 right then 10 wrong: exactly 25% of 40 → not weak; one more wrong pushes out a right one → weak.
    const s2 = emptyState();
    for (let i = 0; i < 30; i++) applyEvent(s2, ev(drill(3, 3), t++));
    for (let i = 0; i < 10; i++) applyEvent(s2, ev(drill(3, 2), t++));
    expect(s2.toneStats.T3!.recent).toHaveLength(40);
    expect(isWeakTone(s2.toneStats.T3)).toBe(false);
    applyEvent(s2, ev(drill(3, 1), t));
    expect(isWeakTone(s2.toneStats.T3)).toBe(true);
    expect(s2.toneStats['T3>T2']!.recent.length).toBe(10);
    expect(weakTones(s2.toneStats).map((w) => w.key)).toEqual(['T3']);
  });

  test('pair patterns use their own key', () => {
    const s = emptyState();
    for (let i = 0; i < 12; i++)
      applyEvent(
        s,
        ev(
          {
            type: 'practice.attempt',
            payload: {
              kind: 'tone-pair',
              itemId: 'w',
              correct: i % 2 === 0,
              errorTags: [],
              responseMs: 1,
              toneKey: 'P3-3',
            },
          },
          i + 1,
        ),
      );
    expect(isWeakTone(s.toneStats['P3-3'])).toBe(true);
  });
});

describe('§13.1 weak items', () => {
  test('quiet for 14 days → no longer weak', () => {
    const w = { itemId: 'w1', reasons: ['sentence' as const], since: 0, lastTrigger: 0 };
    expect(isWeakItem(w, WEAK_QUIET_MS - 1)).toBe(true);
    expect(isWeakItem(w, WEAK_QUIET_MS)).toBe(false);
  });
});
