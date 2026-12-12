/**
 * Session ordering (SPEC §7.4): most at-risk first (retrievability ascending), facets of the same item at
 * least 15 cards apart, at most 5 of one facet in a row. Nothing is buried: if no card satisfies the
 * spacing rules, the rules relax rather than dropping the card.
 */
import type { CardRow } from '../events/types';

export const SIBLING_GAP = 15;
export const MAX_FACET_RUN = 5;

export type Retrievability = (card: CardRow) => number;

export function isDue(card: CardRow, now: number) {
  return !card.suspended && card.fsrs.due <= now;
}

/** Sort key: reviewed cards by retrievability; never-reviewed cards after them. */
function riskKey(card: CardRow, r: Retrievability) {
  return card.fsrs.state === 0 ? 2 + card.unlockedAt / 1e15 : r(card);
}

function facetRun(history: CardRow[]): { facet?: string; n: number } {
  const last = history.at(-1);
  if (!last) return { n: 0 };
  let n = 0;
  for (let i = history.length - 1; i >= 0 && history[i]!.facet === last.facet; i--) n++;
  return { facet: last.facet, n };
}

/** The next card to show from `pool`, given the cards already shown this session (`history`). */
export function pickNext(pool: CardRow[], history: CardRow[], now: number, r: Retrievability): CardRow | null {
  const due = pool.filter((c) => isDue(c, now)).sort((a, b) => riskKey(a, r) - riskKey(b, r) || (a.id < b.id ? -1 : 1));
  if (!due.length) return null;
  const recent = new Set(history.slice(-SIBLING_GAP).map((c) => c.itemId));
  const run = facetRun(history);
  const facetOk = (c: CardRow) => !(run.n >= MAX_FACET_RUN && c.facet === run.facet);
  const siblingOk = (c: CardRow) => !recent.has(c.itemId) || history.at(-1)?.id === c.id;
  return due.find((c) => facetOk(c) && siblingOk(c)) ?? due.find(siblingOk) ?? due.find(facetOk) ?? due[0]!;
}

/** A whole queue for the cards due at `now` (a preview; the session uses pickNext live). */
export function buildQueue(cards: CardRow[], now: number, r: Retrievability): CardRow[] {
  const pool = cards.filter((c) => isDue(c, now));
  const out: CardRow[] = [];
  while (pool.length) {
    const c = pickNext(pool, out, now, r)!;
    out.push(c);
    pool.splice(pool.indexOf(c), 1);
  }
  return out;
}
