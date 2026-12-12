import { beforeAll, describe, expect, test } from 'vitest';
import { indexContent, type Character, type Lesson, type Word } from '../content/types';
import { applyEvent } from '../events/project';
import { type AppEvent, type CardRow, type EventDraft, emptyState, type ProjectionState } from '../events/types';
import { backlogThrottle, PRESETS } from '../planner/plan';
import { srsHandlers } from './handlers';
import { buildQueue, MAX_FACET_RUN, pickNext, SIBLING_GAP } from './queue';
import { listeningRating, readingRating, selfRating, writingRating } from './ratings';
import { createSrs, type Srs } from './scheduler';

const word = (id: string, simp: string, tradDiffers = false): Word => ({
  id,
  simp,
  trad: simp,
  pinyin: 'a1',
  zhuyin: 'ㄚ',
  meanings: ['x'],
  pos: [],
  classifiers: [],
  hsk3: 1,
  charIds: ['c_1'],
  tradDiffers,
});
const char = (id: string, handwriting: boolean): Character => ({
  id,
  char: id,
  trad: id,
  strokeCount: 3,
  radical: '',
  decomposition: '',
  handwriting,
  hsk3: 1,
});
const lesson: Lesson = {
  id: 'l_1',
  stage: 1,
  index: 1,
  title: 'T',
  theme: 't',
  wordIds: ['w_1', 'w_2'],
  newCharIds: ['c_1', 'c_2'],
  sentenceIds: [],
};
const content = indexContent({ version: 1, generatedAt: '', counts: {}, stages: [1], sources: [], packs: [] }, [
  {
    stage: 1,
    words: [word('w_1', '爱', true), word('w_2', '你')],
    characters: [char('c_1', true), char('c_2', false)],
    lessons: [lesson],
    sentences: [],
    grammar: [],
  },
]);

let srs: Srs;
let seq = 0;
const T0 = Date.parse('2026-03-01T10:00:00Z');
const ev = (d: EventDraft, ts: number): AppEvent =>
  ({
    id: `e${String(seq++).padStart(6, '0')}`,
    ts,
    tzOffsetMin: 480,
    deviceId: 'd',
    contentVersion: 1,
    ...d,
  }) as AppEvent;

function run(s: ProjectionState, d: EventDraft, ts: number) {
  const e = ev(d, ts);
  applyEvent(s, e, { handlers: srsHandlers(content, srs) });
  return e;
}

beforeAll(async () => {
  srs = await createSrs();
});

describe('§7.2 unlock rules', () => {
  test('lesson.complete unlocks meaning + reading per word and writing only for handwriting-list characters', () => {
    const s = emptyState();
    run(s, { type: 'lesson.complete', payload: { lessonId: 'l_1' } }, T0);
    expect(Object.keys(s.cards).sort()).toEqual([
      'meaning:w_1',
      'meaning:w_2',
      'reading:w_1',
      'reading:w_2',
      'writing:c_1',
    ]);
    expect(s.lessonProgress.l_1?.completedAt).toBe(T0);
  });

  test('writingAllChars gives every character a writing card', () => {
    const s = emptyState();
    run(s, { type: 'settings.change', payload: { key: 'writingAllChars', value: true } }, T0);
    run(s, { type: 'lesson.complete', payload: { lessonId: 'l_1' } }, T0 + 1);
    expect(s.cards['writing:c_2']).toBeDefined();
  });

  test('listening unlocks once meaning stability ≥ 3 days; trad-reading needs the setting and ≥ 21 days', () => {
    const s = emptyState();
    run(s, { type: 'lesson.complete', payload: { lessonId: 'l_1' } }, T0);
    let t = T0;
    const good = () => {
      t = Math.max(t + 60_000, s.cards['meaning:w_1']!.fsrs.due);
      run(
        s,
        {
          type: 'review',
          payload: { cardId: 'meaning:w_1', rating: 3, grader: 'self', responseMs: 2000, errorTags: [] },
        },
        t,
      );
    };
    while (s.cards['meaning:w_1']!.fsrs.stability < 3) {
      expect(s.cards['listening:w_1']).toBeUndefined();
      good();
    }
    expect(s.cards['listening:w_1']).toBeDefined();
    while (s.cards['meaning:w_1']!.fsrs.stability < 21) good();
    expect(s.cards['tradReading:w_1']).toBeUndefined(); // setting off
    run(s, { type: 'settings.change', payload: { key: 'tradReading', value: true } }, t + 1);
    expect(s.cards['tradReading:w_1']).toBeDefined();
    expect(s.cards['tradReading:w_2']).toBeUndefined(); // not tradDiffers, never reviewed
  });

  test('mark as known creates cards with an initial Easy review', () => {
    const s = emptyState();
    run(s, { type: 'items.markKnown', payload: { itemIds: ['w_1'] } }, T0);
    const m = s.cards['meaning:w_1']!;
    expect(m.fsrs.reps).toBe(1);
    expect(m.fsrs.state).toBe(2);
    expect(s.cards['writing:c_1']?.fsrs.reps).toBe(1);
  });
});

describe('§7.3 rating maps', () => {
  test('reading', () => {
    expect(readingRating(false, 1000)).toBe(1);
    expect(readingRating(true, 16_000)).toBe(2);
    expect(readingRating(true, 4000)).toBe(3);
  });
  test('listening', () => {
    expect(listeningRating(false, 1000)).toBe(1);
    expect(listeningRating(true, 11_000)).toBe(2);
    expect(listeningRating(true, 3000)).toBe(3);
  });
  test('writing', () => {
    expect(writingRating(3, false)).toBe(1);
    expect(writingRating(0, true)).toBe(1);
    expect(writingRating(2, false)).toBe(2);
    expect(writingRating(1, false)).toBe(2);
    expect(writingRating(0, false)).toBe(3);
  });
  test('meaning (self)', () => {
    expect([selfRating('forgot'), selfRating('got'), selfRating('easy')]).toEqual([1, 3, 4]);
  });

  test('override turns an automatic Again into Good, once, for the latest review only', () => {
    const s = emptyState();
    run(s, { type: 'lesson.complete', payload: { lessonId: 'l_1' } }, T0);
    const again = run(
      s,
      {
        type: 'review',
        payload: { cardId: 'reading:w_1', rating: 1, grader: 'auto', responseMs: 3000, errorTags: ['tone'] },
      },
      T0 + 1000,
    );
    const afterAgain = s.cards['reading:w_1']!.fsrs;
    run(s, { type: 'review.override', payload: { reviewEventId: again.id, newRating: 3 } }, T0 + 2000);
    const afterOverride = s.cards['reading:w_1']!.fsrs;
    // Same as reviewing Good at the original time:
    const expected = srs.review('reading:w_1', srs.newCard('reading:w_1', T0), 3, T0 + 1000);
    expect(afterOverride).toEqual(expected);
    expect(afterOverride.due).toBeGreaterThan(afterAgain.due);
    // A second override of the same review is ignored.
    run(s, { type: 'review.override', payload: { reviewEventId: again.id, newRating: 3 } }, T0 + 3000);
    expect(s.cards['reading:w_1']!.fsrs).toEqual(afterOverride);
    expect(s.dailyStats['2026-03-01']!.reviews).toBe(1);
  });

  test('override undoes the slip for weak items: its lapse goes, the earlier weak state comes back', () => {
    const s = emptyState();
    run(s, { type: 'items.markKnown', payload: { itemIds: ['w_1'] } }, T0);
    const DAY = 86_400_000;
    const tones: [number, number][] = [
      [3, 2],
      [3, 3],
    ];
    const slip = (ts: number) => {
      const payload = {
        cardId: 'reading:w_1',
        rating: 1 as const,
        grader: 'auto' as const,
        responseMs: 1,
        errorTags: [],
        tones,
      };
      const e = run(s, { type: 'review', payload }, ts);
      return () => run(s, { type: 'review.override', payload: { reviewEventId: e.id, newRating: 3 } }, ts + 1);
    };
    for (const day of [3, 6]) slip(T0 + day * DAY)();
    expect(s.weakItems['w_1']).toBeUndefined();
    expect(s.cards['reading:w_1']!.lapseTimes).toEqual([]);
    // Its tone mistakes go too (T3 was added twice, the pair once).
    expect(Object.values(s.toneStats).map((x) => [x.key, x.recent])).toEqual([
      ['T3', []],
      ['T3>T2', []],
      ['T3>T3', []],
      ['P3-3', []],
    ]);
    expect(s.lastReviews['reading:w_1']!.overridden).toBe(true);

    const earlier = { itemId: 'w_1', reasons: ['sentence' as const], since: T0, streak: 2, lastTrigger: T0 };
    s.weakItems['w_1'] = { ...earlier };
    slip(T0 + 9 * DAY)();
    expect(s.weakItems['w_1']).toEqual(earlier);
  });

  test('a lesson counts its words toward the daily limit, except words marked as known', () => {
    const s = emptyState();
    run(s, { type: 'items.markKnown', payload: { itemIds: ['w_1'] } }, T0);
    run(s, { type: 'lesson.complete', payload: { lessonId: 'l_1' } }, T0 + 1);
    run(s, { type: 'lesson.complete', payload: { lessonId: 'l_1' } }, T0 + 2); // repeating adds nothing
    expect(s.dailyStats['2026-03-01']!.newWords).toBe(1);
  });

  test('learning steps are 1m (Again) and 10m (Good) on a new card', () => {
    const c = srs.newCard('x', T0);
    expect(srs.review('x', c, 1, T0).due - T0).toBe(60_000);
    expect(srs.review('x', c, 3, T0).due - T0).toBe(600_000);
  });
});

describe('§7.4 queue ordering', () => {
  const mk = (facet: CardRow['facet'], itemId: string, due: number, lastReview = due - 86_400_000 * 3): CardRow => ({
    id: `${facet}:${itemId}`,
    facet,
    itemId,
    unlockedAt: 0,
    suspended: false,
    fsrs: {
      stability: 1,
      stabilityFast: 1,
      difficulty: 5,
      state: 2,
      due,
      lastReview,
      reps: 3,
      lapses: 0,
      scheduledDays: 1,
      learningStep: 0,
    },
  });

  test('most at-risk first; siblings ≥ 15 apart when possible; ≤ 5 of a facet in a row', () => {
    const cards: CardRow[] = [];
    for (let i = 0; i < 30; i++)
      cards.push(mk('meaning', `w${i}`, T0 - i * 1000), mk('reading', `w${i}`, T0 - i * 1000));
    const r = (c: CardRow) => 1 - Number(c.itemId.slice(1)) / 100; // higher index = more at risk
    const q = buildQueue(cards, T0, r);
    expect(q).toHaveLength(60);
    expect(q[0]!.itemId).toBe('w29');
    for (let i = 0; i < q.length; i++) {
      const window = q.slice(Math.max(0, i - SIBLING_GAP), i);
      if (i < 45) expect(window.some((c) => c.itemId === q[i]!.itemId)).toBe(false);
      if (i >= MAX_FACET_RUN)
        expect(q.slice(i - MAX_FACET_RUN, i + 1).every((c) => c.facet === q[i]!.facet)).toBe(false);
    }
  });

  test('nothing is buried: a lone sibling pair still comes out', () => {
    const q = buildQueue([mk('meaning', 'w1', T0), mk('reading', 'w1', T0)], T0, () => 0.5);
    expect(q).toHaveLength(2);
  });

  test('learning cards are only picked once due', () => {
    const learning = mk('reading', 'w9', T0 + 600_000);
    expect(pickNext([learning], [], T0, () => 0.5)).toBeNull();
    expect(pickNext([learning], [], T0 + 600_000, () => 0.5)).toBe(learning);
  });
});

describe('§8 planner', () => {
  test('presets sum to their minutes', () => {
    for (const [m, p] of Object.entries(PRESETS)) expect(Object.values(p).reduce((a, b) => a + b)).toBe(Number(m));
  });
  test('backlog throttle: floor 100, else 1.5 × last-7-day mean', () => {
    expect(backlogThrottle(100, {}, '2026-03-10').blocked).toBe(false);
    expect(backlogThrottle(101, {}, '2026-03-10')).toMatchObject({ blocked: true, reviewsToUnlock: 1 });
    const stats = Object.fromEntries(
      Array.from({ length: 7 }, (_, i) => {
        const d = `2026-03-0${i + 3}`;
        return [
          d,
          { studyDay: d, activeMs: 0, reviews: 200, newCards: 0, dueAtStart: 0, dueCleared: true, streakCredit: true },
        ];
      }),
    );
    expect(backlogThrottle(300, stats, '2026-03-10').blocked).toBe(false);
    expect(backlogThrottle(301, stats, '2026-03-10').blocked).toBe(true);
  });
});
