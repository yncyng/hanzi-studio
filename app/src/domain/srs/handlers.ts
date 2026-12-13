/** Projection handlers for scheduling events (SPEC §7). Pure: content and the scheduler come in, time comes from events. */
import type { Content } from '../content/types';
import { applyBase, dailyStat, eventDay, type ProjectCtx, TONE_WINDOW, type Touched } from '../events/project';
import { confusionKey, pairKey, recordTone, singleKey, WEAK_CLEAR_STREAK, weakTriggers } from '../remediation/weak';
import type { AppEvent, Facet, ProjectionState } from '../events/types';
import type { Srs } from './scheduler';
import { cardId, lessonCards, stabilityUnlocks, type UnlockSettings } from './unlock';

const FACETS: Facet[] = ['meaning', 'reading', 'listening', 'writing', 'tradReading'];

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

/** The ToneStat entries a reading card's tones add, like drills do (§13.2). */
function toneObservations(tones: [number, number][] = []): [key: string, ok: boolean][] {
  const out = tones.flatMap(([exp, got]): [string, boolean][] => [
    [singleKey(exp), exp === got],
    [confusionKey(exp, got), true],
  ]);
  if (tones.length === 2) out.push([pairKey(tones[0]![0], tones[1]![0]), tones.every(([a, b]) => a === b)]);
  return out;
}

/**
 * §13.1: a failing review can mark its item weak (difficulty ≥ 7, or ≥ 2 lapses in 30 days);
 * 3 successful reviews in a row clear it. The 14-day quiet exit is applied at read time (isWeakItem).
 */
function updateWeak(s: ProjectionState, itemId: string, rating: number, ts: number, t: Touched) {
  const existing = s.weakItems[itemId];
  if (rating <= 2) {
    // By id, not a scan of the deck: a rebuild does this for every failed review.
    const cards = FACETS.map((f) => s.cards[cardId(f, itemId)]).filter((c) => !!c);
    const reasons = weakTriggers(cards, ts);
    if (reasons.length) {
      const w = (s.weakItems[itemId] ??= { itemId, reasons: [], since: ts });
      w.reasons = [...new Set([...w.reasons, ...reasons])];
      w.lastTrigger = ts;
      w.streak = 0;
      t.add('weakItems', itemId);
    } else if (existing) {
      existing.streak = 0;
      t.add('weakItems', itemId);
    }
  } else if (existing) {
    existing.streak = (existing.streak ?? 0) + 1;
    if (existing.streak >= WEAK_CLEAR_STREAK) delete s.weakItems[itemId];
    t.add('weakItems', itemId);
  }
}

export function srsHandlers(content: Content, srs: Srs): NonNullable<ProjectCtx['handlers']> {
  const review = (s: ProjectionState, e: Extract<AppEvent, { type: 'review' }>, t: Touched) => {
    const card = s.cards[e.payload.cardId];
    if (!card || card.suspended) return;
    const before = card.fsrs;
    card.fsrs = srs.review(card.id, before, e.payload.rating, e.ts);
    t.add('cards', card.id);
    const inRetention = before.state === 2;
    s.lastReviews[card.id] = {
      cardId: card.id,
      eventId: e.id,
      before,
      rating: e.payload.rating,
      ts: e.ts,
      overridden: false,
      day: eventDay(e),
      inRetention,
      weakBefore: s.weakItems[card.itemId] && { ...s.weakItems[card.itemId]! },
      tones: e.payload.tones,
    };
    t.add('lastReviews', card.id);
    const day = dailyStat(s, eventDay(e), t);
    day.reviews += 1;
    if (before.state === 0) day.newCards += 1;
    if (inRetention) {
      const [good, total] = day.retention?.[card.facet] ?? [0, 0];
      day.retention = { ...day.retention, [card.facet]: [good + (e.payload.rating >= 3 ? 1 : 0), total + 1] };
    }
    if (before.state === 2 && e.payload.rating === 1) card.lapseTimes = [...(card.lapseTimes ?? []), e.ts].slice(-5);
    if (card.facet === 'meaning') unlockFromMeaning(s, content, srs, card.itemId, e.ts, t);
    for (const [key, ok] of toneObservations(e.payload.tones))
      recordTone(s, key, ok, (k) => t.add('toneStats', k), TONE_WINDOW);
    updateWeak(s, card.itemId, e.payload.rating, e.ts, t);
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
      // The slip never happened: drop its tone entries and its lapse, and put the weak state back.
      for (const [key] of toneObservations(lr.tones)) {
        const st = s.toneStats[key];
        if (st) st.recent = st.recent.slice(0, -1);
        t.add('toneStats', key);
      }
      card.lapseTimes = card.lapseTimes?.filter((ts) => ts !== lr.ts);
      if (lr.weakBefore) s.weakItems[card.itemId] = { ...lr.weakBefore };
      else delete s.weakItems[card.itemId];
      t.add('weakItems', card.itemId);
      const d = lr.day ? s.dailyStats[lr.day] : undefined;
      const r = d?.retention?.[card.facet];
      if (lr.inRetention && d && r) {
        d.retention = { ...d.retention, [card.facet]: [r[0] + 1, r[1]] };
        t.add('dailyStats', lr.day!);
      }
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
      applyBase(s, e, t);
      const day = dailyStat(s, eventDay(e), t);
      for (const c of lessonCards(content, e.payload.lessonId, settingsOf(s))) {
        if (c.facet === 'meaning' && !s.cards[cardId('meaning', c.itemId)]) day.newWords = (day.newWords ?? 0) + 1;
        ensureCard(s, srs, c.facet, c.itemId, e.ts, t);
      }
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
      applyBase(s, e, t);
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
