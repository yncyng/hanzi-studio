/** Performance budgets that need no browser (SPEC §19). */
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { HanziDb } from '../src/data/db';
import { EventStore } from '../src/data/events';
import { indexContent } from '../src/domain/content/types';
import { replay } from '../src/domain/events/project';
import { type AppEvent, emptyState, type EventDraft } from '../src/domain/events/types';
import { srsHandlers } from '../src/domain/srs/handlers';
import { createSrs } from '../src/domain/srs/scheduler';

const read = (f: string) => JSON.parse(readFileSync(new URL(`../public/content/v1/${f}`, import.meta.url), 'utf8'));

async function setup() {
  const content = indexContent(read('manifest.json'), [read('hsk1.json'), read('hsk2.json')]);
  return { content, ctx: { handlers: srsHandlers(content, await createSrs()) } };
}

/**
 * Every lesson done at once, then study days as the app records them: ~650 events a day, of which 250 reviews
 * (1 in 8 failed) and the rest the 15 s study timer. Reviewing the whole deck in turn keeps the backlog at its worst.
 */
function history(content: Awaited<ReturnType<typeof setup>>['content'], total: number): AppEvent[] {
  const start = Date.parse('2026-01-01T02:00:00Z');
  const cards = [...content.words.keys()].flatMap((w) => [`meaning:${w}`, `reading:${w}`]);
  const drafts: EventDraft[] = content.lessons.map((l) => ({ type: 'lesson.complete', payload: { lessonId: l.id } }));
  for (let i = 0, r = 0; drafts.length < total; i++) {
    const failed = r % 8 === 0;
    drafts.push(
      i % 13 < 5
        ? {
            type: 'review',
            payload: {
              cardId: cards[r++ % cards.length]!,
              rating: failed ? 1 : 3,
              grader: 'auto',
              responseMs: 5000,
              errorTags: [],
              tones: [[3, failed ? 2 : 3]],
            },
          }
        : { type: 'activity.tick', payload: { activeMs: 15_000 } },
    );
  }
  return drafts.map((d, i) => {
    const ts = start + i * 133_000;
    return { id: String(ts), ts, tzOffsetMin: 480, deviceId: 'd', contentVersion: 1, ...d } as AppEvent;
  });
}

test('a full rebuild of 100k events takes under 5 s', async () => {
  const { content, ctx } = await setup();
  const events = history(content, 100_000);
  const t0 = performance.now();
  const s = replay(events, emptyState(), ctx);
  const ms = performance.now() - t0;
  console.log(`rebuild of 100k events: ${Math.round(ms)} ms, ${Object.keys(s.cards).length} cards`);
  expect(ms).toBeLessThan(process.env.CI ? 10_000 : 5000); // the budget is for the study PC; CI machines are slower
}, 60_000);

test('saving a review with the full v1 deck fits in the 50 ms card transition', async () => {
  const { content, ctx } = await setup();
  let clock = Date.parse('2026-06-01T02:00:00Z');
  const store = new EventStore(new HanziDb('perf'), 'd', 1, ctx, () => (clock += 8000));
  store.state = replay(history(content, 12_000), emptyState(), ctx);
  const ids = Object.keys(store.state.cards);
  const times: number[] = [];
  for (let i = 0; i < 40; i++) {
    const t0 = performance.now();
    await store.append({
      type: 'review',
      payload: { cardId: ids[i]!, rating: 3, grader: 'self', responseMs: 1, errorTags: [] },
    });
    times.push(performance.now() - t0);
  }
  const median = times.sort((a, b) => a - b)[20]!;
  console.log(`saving a review with ${ids.length} cards: median ${median.toFixed(1)} ms`);
  expect(median).toBeLessThan(50);
}, 60_000);
