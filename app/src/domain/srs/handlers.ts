/** Projection handlers for scheduling events (SPEC §7). Pure: content and the scheduler come in, time comes from events. */
import type { Content } from '../content/types';
import { applyEvent, dailyStat, eventDay, type ProjectCtx, type Touched } from '../events/project';
import type { AppEvent, Facet, ProjectionState } from '../events/types';
import type { Srs } from './scheduler';
import { cardId, lessonCards, stabilityUnlocks, type UnlockSettings } from './unlock';

function settingsOf(s: ProjectionState): UnlockSettings {
  return {
    tradReading: s.settings.tradReading?.value === true,
    writingAllChars: s.settings.writingAllChars?.value === true,
  };
}

function ensureCard(s: ProjectionState, srs: Srs, facet: Facet, itemId: string, ts: number, t: Touched) {
  const id = cardId(facet, itemId);
  if (s.cards[id]) return s.cards[id]!;
  t.add('cards', id);
  return (s.cards[id] = { id, facet, itemId, fsrs: srs.newCard(id, ts), unlockedAt: ts, suspended: false });
}

function unlockFromMeaning(s: ProjectionState, content: Content, srs: Srs, itemId: string, ts: number, t: Touched) {
  const meaning = s.cards[cardId('meaning', itemId)];
  if (!meaning) return;
  for (const u of stabilityUnlocks(content, meaning, settingsOf(s))) ensureCard(s, srs, u.facet, u.itemId, ts, t);
}

export function srsHandlers(content: Content, srs: Srs): NonNullable<ProjectCtx['handlers']> {
  const review = (s: ProjectionState, e: Extract<AppEvent, { type: 'review' }>, t: Touched) => {
    const card = s.cards[e.payload.cardId];
    if (!card || card.suspended) return;
    const before = card.fsrs;
    card.fsrs = srs.review(card.id, before, e.payload.rating, e.ts);
    t.add('cards', card.id);
    s.lastReviews[card.id] = {
      cardId: card.id,
      eventId: e.id,
      before,
      rating: e.payload.rating,
      ts: e.ts,
      overridden: false,
    };
    t.add('lastReviews', card.id);
    const day = dailyStat(s, eventDay(e), t);
    day.reviews += 1;
    if (before.state === 0) day.newCards += 1;
    if (card.facet === 'meaning') unlockFromMeaning(s, content, srs, card.itemId, e.ts, t);
  };

  return {
    review: (s, e, t) => review(s, e as Extract<AppEvent, { type: 'review' }>, t),

    'review.override': (s, e, t) => {
      if (e.type !== 'review.override') return;
      const lr = Object.values(s.lastReviews).find((r) => r.eventId === e.payload.reviewEventId);
      // One override per review, only for the card's latest review, only to lift an automatic Again.
      if (!lr || lr.overridden || lr.rating !== 1) return;
      const card = s.cards[lr.cardId];
      if (!card) return;
      card.fsrs = srs.review(card.id, lr.before, e.payload.newRating, lr.ts);
      lr.overridden = true;
      lr.rating = e.payload.newRating;
      t.add('cards', card.id);
      t.add('lastReviews', card.id);
      if (card.facet === 'meaning') unlockFromMeaning(s, content, srs, card.itemId, e.ts, t);
    },

    'card.unlock': (s, e, t) => {
      if (e.type !== 'card.unlock') return;
      const [facet, ...rest] = e.payload.cardId.split(':');
      ensureCard(s, srs, facet as Facet, rest.join(':'), e.ts, t);
    },

    'lesson.complete': (s, e, t) => {
      if (e.type !== 'lesson.complete') return;
      applyEvent(s, e, {}, t);
      for (const c of lessonCards(content, e.payload.lessonId, settingsOf(s)))
        ensureCard(s, srs, c.facet, c.itemId, e.ts, t);
    },

    'items.markKnown': (s, e, t) => {
      if (e.type !== 'items.markKnown') return;
      const easy = (facet: Facet, itemId: string) => {
        const card = ensureCard(s, srs, facet, itemId, e.ts, t);
        if (card.fsrs.state === 0) card.fsrs = srs.review(card.id, card.fsrs, 4, e.ts);
      };
      for (const id of e.payload.itemIds) {
        const w = content.words.get(id);
        if (!w) continue;
        easy('meaning', id);
        easy('reading', id);
        for (const c of w.charIds) {
          const ch = content.chars.get(c);
          if (ch && (ch.handwriting || settingsOf(s).writingAllChars)) easy('writing', c);
        }
        unlockFromMeaning(s, content, srs, id, e.ts, t);
      }
    },

    'settings.change': (s, e, t) => {
      if (e.type !== 'settings.change') return;
      applyEvent(s, e, {}, t);
      if (e.payload.key === 'tradReading' && e.payload.value === true)
        for (const c of Object.values(s.cards))
          if (c.facet === 'meaning') unlockFromMeaning(s, content, srs, c.itemId, e.ts, t);
    },

    'content.migrate': (s, e, t) => {
      if (e.type !== 'content.migrate') return;
      // §16.3: cards of removed items are suspended, never deleted; renamed IDs come through `remap`.
      for (const c of Object.values(s.cards)) {
        const gone = c.facet === 'writing' ? !content.chars.has(c.itemId) : !content.words.has(c.itemId);
        if (gone && !c.suspended) {
          c.suspended = true;
          t.add('cards', c.id);
        }
      }
    },
  };
}
