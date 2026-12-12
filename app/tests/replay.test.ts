import 'fake-indexeddb/auto';
import fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { HanziDb } from '../src/data/db';
import { EventStore } from '../src/data/events';
import { exportBackup, importBackup } from '../src/data/backup';
import type { EventDraft } from '../src/domain/events/types';

// Random drafts over the event types the M4 projection handles (M5 adds SRS events to this generator).
const draft: fc.Arbitrary<EventDraft> = fc.oneof(
  fc.record({
    type: fc.constant('settings.change' as const),
    payload: fc.record({
      key: fc.constantFrom('newPerDay', 'region', 'toneColors'),
      value: fc.oneof(fc.integer({ min: 0, max: 20 }), fc.boolean(), fc.constantFrom('global', 'taiwan')),
    }),
  }),
  fc.record({
    type: fc.constant('lesson.start' as const),
    payload: fc.record({ lessonId: fc.constantFrom('l_000001', 'l_000002', 'l_000003') }),
  }),
  fc.record({
    type: fc.constant('lesson.complete' as const),
    payload: fc.record({ lessonId: fc.constantFrom('l_000001', 'l_000002', 'l_000003') }),
  }),
  fc.record({
    type: fc.constant('activity.tick' as const),
    payload: fc.record({ activeMs: fc.integer({ min: 0, max: 15_000 }) }),
  }),
  fc.record({
    type: fc.constant('practice.attempt' as const),
    payload: fc.record({
      kind: fc.constant('tone-single' as const),
      itemId: fc.constant('y_000001'),
      correct: fc.boolean(),
      errorTags: fc.constant<string[]>([]),
      responseMs: fc.nat(9000),
      toneKey: fc.constantFrom('T1>T1', 'T3>T2', 'P3-3'),
      symbols: fc.array(fc.tuple(fc.constantFrom('ㄅ', 'ˇ'), fc.boolean()), { maxLength: 3 }),
    }),
  }),
);

/** The store shares row contents between states, so a handler that changes one in place must throw here. */
function deepFreeze(o: unknown) {
  if (typeof o !== 'object' || o === null || Object.isFrozen(o)) return;
  Object.freeze(o);
  Object.values(o).forEach(deepFreeze);
}

let n = 0;
async function freshStore(clock: { t: number }) {
  const db = new HanziDb(`test-${n++}`);
  const store = new EventStore(db, 'dev-test', 1, {}, () => clock.t);
  await store.load();
  return store;
}

async function tables(store: EventStore) {
  const out: Record<string, unknown[]> = {};
  for (const t of ['cards', 'dailyStats', 'toneStats', 'weakItems', 'lessonProgress', 'settings', 'lastReviews'])
    out[t] = await store.db.table(t).toArray();
  return out;
}

test('a failed save is reported, changes nothing, and does not block later saves', async () => {
  const store = await freshStore({ t: Date.parse('2026-03-01T06:00:00Z') });
  const tick = { type: 'activity.tick', payload: { activeMs: 1000 } } as const;
  const bulkAdd = store.db.events.bulkAdd;
  store.db.events.bulkAdd = (() => Promise.reject(new Error('disk full'))) as never;
  await expect(store.append(tick)).rejects.toThrow('disk full');
  expect(store.saveError).toBe('disk full');
  expect(store.state.dailyStats).toEqual({});
  store.db.events.bulkAdd = bulkAdd;
  await store.append(tick);
  expect(Object.values(store.state.dailyStats)).toMatchObject([{ activeMs: 1000 }]);
  expect(store.saveError).toBe('disk full'); // stays visible: the lost answer is still lost
});

describe('replay determinism (SPEC §6.3, §19)', () => {
  test('incremental projections equal a full rebuild', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.tuple(draft, fc.integer({ min: 0, max: 6 * 3_600_000 })), { maxLength: 40 }),
        async (steps) => {
          const clock = { t: Date.parse('2026-03-01T00:00:00Z') };
          const store = await freshStore(clock);
          for (const [d, dt] of steps) {
            clock.t += dt;
            deepFreeze(store.state);
            await store.append(d);
          }
          const incState = structuredClone(store.state);
          const incTables = await tables(store);
          await store.rebuild();
          expect(store.state).toEqual(incState);
          expect(await tables(store)).toEqual(incTables);
        },
      ),
      { numRuns: 40 },
    );
  });

  test('export → import into an empty database gives identical state, and re-import adds nothing', async () => {
    const clock = { t: Date.parse('2026-03-01T00:00:00Z') };
    const a = await freshStore(clock);
    const sample = fc.sample(draft, { numRuns: 60, seed: 7 });
    for (const d of sample) {
      clock.t += 60_000;
      await a.append(d);
    }
    const blob = await exportBackup(a);
    const b = await freshStore(clock);
    expect(await importBackup(b, blob)).toBe(sample.length);
    expect(b.state).toEqual(a.state);
    expect(await importBackup(b, blob)).toBe(0);
    expect(b.state).toEqual(a.state);
  });

  test('import merges any interleaving of duplicate events', async () => {
    const clock = { t: Date.parse('2026-03-01T00:00:00Z') };
    const a = await freshStore(clock);
    for (const d of fc.sample(draft, { numRuns: 30, seed: 3 })) {
      clock.t += 30_000;
      await a.append(d);
    }
    const all = await a.db.events.toArray();
    const half = all.filter((_, i) => i % 2 === 0);
    const b = await freshStore(clock);
    await b.db.events.bulkAdd(half);
    await b.rebuild();
    await importBackup(b, await exportBackup(a));
    expect(b.state).toEqual(a.state);
  });
});

describe('with SRS handlers', () => {
  async function setup() {
    const { readFileSync } = await import('node:fs');
    const { indexContent } = await import('../src/domain/content/types');
    const { srsHandlers } = await import('../src/domain/srs/handlers');
    const { createSrs } = await import('../src/domain/srs/scheduler');
    const read = (f: string) => JSON.parse(readFileSync(new URL(`../public/content/v1/${f}`, import.meta.url), 'utf8'));
    const content = indexContent(read('manifest.json'), [read('hsk1.json')]);
    const ctx = { handlers: srsHandlers(content, await createSrs()) };
    const l1 = content.lessons[0]!;
    const cardIds = l1.wordIds.flatMap((w) => [`meaning:${w}`, `reading:${w}`, `listening:${w}`]);
    return { content, ctx, l1, cardIds };
  }

  test('lesson completions, reviews and mark-known replay identically', async () => {
    const { content, ctx, l1, cardIds } = await setup();
    const srsDraft: fc.Arbitrary<EventDraft> = fc.oneof(
      {
        weight: 1,
        arbitrary: fc.record({
          type: fc.constant('lesson.complete' as const),
          payload: fc.record({ lessonId: fc.constantFrom(l1.id, content.lessons[1]!.id) }),
        }),
      },
      {
        weight: 1,
        arbitrary: fc.record({
          type: fc.constant('items.markKnown' as const),
          payload: fc.record({ itemIds: fc.subarray(content.lessons[2]!.wordIds, { minLength: 1 }) }),
        }),
      },
      {
        weight: 6,
        arbitrary: fc.record({
          type: fc.constant('review' as const),
          payload: fc.record({
            cardId: fc.constantFrom(...cardIds),
            rating: fc.constantFrom(1 as const, 2 as const, 3 as const, 4 as const),
            grader: fc.constant('auto' as const),
            responseMs: fc.nat(20000),
            errorTags: fc.constant<string[]>([]),
          }),
        }),
      },
      { weight: 1, arbitrary: draft },
    );
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.tuple(srsDraft, fc.integer({ min: 0, max: 3 * 86_400_000 })), { maxLength: 60 }),
        async (steps) => {
          const clock = { t: Date.parse('2026-03-01T00:00:00Z') };
          const db = new HanziDb(`test-srs-${n++}`);
          const store = new EventStore(db, 'dev', 1, ctx, () => clock.t);
          await store.load();
          for (const [d, dt] of steps) {
            clock.t += dt;
            deepFreeze(store.state);
            const [e] = await store.append(d);
            // Half the failed reviews are overridden ("I knew that").
            if (e?.type === 'review' && e.payload.rating === 1 && clock.t % 2)
              await store.append({ type: 'review.override', payload: { reviewEventId: e.id, newRating: 3 } });
          }
          const inc = structuredClone(store.state);
          await store.rebuild();
          expect(store.state).toEqual(inc);
        },
      ),
      { numRuns: 30 },
    );
  }, 120_000);

  // The 15 s study timer can fire while a review is being saved: both must land.
  test('concurrent saves (review + timer tick + rebuild) all persist', async () => {
    const { ctx, l1, cardIds } = await setup();
    const store = new EventStore(new HanziDb('test-concurrent'), 'dev', 1, ctx);
    await store.load();
    await store.append({ type: 'lesson.complete', payload: { lessonId: l1.id } });
    const review = { rating: 3, grader: 'self', responseMs: 1, errorTags: [] } as const;
    await Promise.all([
      store.append({ type: 'review', payload: { cardId: cardIds[0]!, ...review, errorTags: [] } }),
      store.append({ type: 'activity.tick', payload: { activeMs: 15_000 } }),
      store.rebuild(),
      store.append({ type: 'review', payload: { cardId: cardIds[1]!, ...review, errorTags: [] } }),
    ]);
    expect(Object.values(store.state.dailyStats)).toMatchObject([{ reviews: 2, activeMs: 15_000 }]);
    expect(store.state.cards[cardIds[0]!]!.fsrs.reps).toBe(1);
    expect(await tables(store)).toMatchObject({ dailyStats: [{ reviews: 2, activeMs: 15_000 }] });
  });
});
