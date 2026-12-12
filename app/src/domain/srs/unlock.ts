/** Facet unlock rules (SPEC §7.2). */
import type { Content } from '../content/types';
import type { CardRow, Facet } from '../events/types';

export const LISTENING_UNLOCK_DAYS = 3;
export const TRAD_UNLOCK_DAYS = 21;

export const cardId = (facet: Facet, itemId: string) => `${facet}:${itemId}`;

export type UnlockSettings = { tradReading: boolean; writingAllChars: boolean };

/** Cards a completed lesson unlocks: meaning + reading per word; writing per new handwriting-list character. */
export function lessonCards(
  content: Content,
  lessonId: string,
  settings: UnlockSettings,
): { facet: Facet; itemId: string }[] {
  const lesson = content.lessonById.get(lessonId);
  if (!lesson) return [];
  const out: { facet: Facet; itemId: string }[] = [];
  for (const w of lesson.wordIds) out.push({ facet: 'meaning', itemId: w }, { facet: 'reading', itemId: w });
  for (const c of lesson.newCharIds) {
    const ch = content.chars.get(c);
    if (ch && (ch.handwriting || settings.writingAllChars)) out.push({ facet: 'writing', itemId: c });
  }
  return out;
}

/** Cards that a meaning card's new stability unlocks (listening at ≥ 3 d; trad-reading at ≥ 21 d when on). */
export function stabilityUnlocks(
  content: Content,
  meaning: CardRow,
  settings: UnlockSettings,
): { facet: Facet; itemId: string }[] {
  const out: { facet: Facet; itemId: string }[] = [];
  const s = meaning.fsrs.stability;
  if (s >= LISTENING_UNLOCK_DAYS) out.push({ facet: 'listening', itemId: meaning.itemId });
  if (settings.tradReading && s >= TRAD_UNLOCK_DAYS && content.words.get(meaning.itemId)?.tradDiffers)
    out.push({ facet: 'tradReading', itemId: meaning.itemId });
  return out;
}
