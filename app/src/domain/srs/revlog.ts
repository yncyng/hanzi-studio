/**
 * The review log as the CSV the open-source FSRS optimiser reads (ROADMAP M16, v2-M2):
 * card_id, review_time (epoch ms), review_rating (1–4), review_duration (ms). Pure.
 */
import { compareEvents } from '../events/project';
import type { AppEvent, Rating } from '../events/types';
import { cardId } from './unlock';

export function fsrsRevlog(events: AppEvent[], charIdsOf: (wordId: string) => string[] | undefined): string {
  const rows = new Map<string, { card: string; ts: number; rating: Rating; ms: number }>();
  const seen = new Set<string>();
  const add = (key: string, card: string, ts: number, rating: Rating, ms: number) => {
    seen.add(card);
    rows.set(key, { card, ts, rating, ms });
  };
  for (const e of [...events].sort(compareEvents)) {
    if (e.type === 'review') add(e.id, e.payload.cardId, e.ts, e.payload.rating, e.payload.responseMs);
    else if (e.type === 'review.override') {
      const r = rows.get(e.payload.reviewEventId);
      if (r) r.rating = e.payload.newRating;
    } else if (e.type === 'items.markKnown')
      // "Mark as known" starts a card with an Easy review; without it, its next review would look like the first.
      for (const id of e.payload.itemIds)
        for (const card of [
          cardId('meaning', id),
          cardId('reading', id),
          ...(charIdsOf(id) ?? []).map((c) => cardId('writing', c)),
        ])
          if (!seen.has(card)) add(`${e.id}|${card}`, card, e.ts, 4, 0);
  }
  return [
    'card_id,review_time,review_rating,review_duration',
    ...[...rows.values()].map((r) => `${r.card},${r.ts},${r.rating},${r.ms}`),
    '',
  ].join('\n');
}
