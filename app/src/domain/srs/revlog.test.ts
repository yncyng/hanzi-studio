import { expect, test } from 'vitest';
import type { AppEvent, Rating } from '../events/types';
import { fsrsRevlog } from './revlog';

const ev = (id: string, ts: number, type: string, payload: object) =>
  ({ id, ts, tzOffsetMin: 480, deviceId: 'd', contentVersion: 1, type, payload }) as AppEvent;
const review = (id: string, ts: number, cardId: string, rating: Rating) =>
  ev(id, ts, 'review', { cardId, rating, grader: 'auto', responseMs: 900, errorTags: [] });

test('one row per review in time order, overrides applied, mark-as-known as a first Easy review', () => {
  const csv = fsrsRevlog(
    [
      review('e3', 30, 'reading:w_1', 1),
      ev('e1', 10, 'items.markKnown', { itemIds: ['w_1'] }),
      ev('e4', 40, 'review.override', { reviewEventId: 'e3', newRating: 3 }),
      review('e2', 20, 'meaning:w_2', 1),
      ev('e5', 50, 'items.markKnown', { itemIds: ['w_2'] }), // already reviewed: only its new cards get a row
      ev('e6', 60, 'activity.tick', { activeMs: 1 }),
    ],
    (id) => (id === 'w_1' ? ['c_1'] : undefined),
  );
  expect(csv).toBe(
    [
      'card_id,review_time,review_rating,review_duration',
      'meaning:w_1,10,4,0',
      'reading:w_1,10,4,0',
      'writing:c_1,10,4,0',
      'meaning:w_2,20,1,900',
      'reading:w_1,30,3,900',
      'reading:w_2,50,4,0',
      '',
    ].join('\n'),
  );
});
