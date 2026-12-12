/** Sentence exercises (SPEC §9.4): tile banks, accepted orders, fill-the-blank options. Pure; randomness is an input. */

export type SentenceLike = { tokens: string[]; acceptedOrders?: string[][]; wordIds: string[] };
type W = { id: string; simp: string; pos: string[] };

export function shuffle<T>(xs: T[], rand: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** The sentence's tiles plus `extra` distractor tiles from known words not already in it, shuffled. */
export function bankTiles(s: SentenceLike, known: W[], rand: () => number, extra = 2): string[] {
  const inSentence = new Set(s.tokens);
  const pool = shuffle(
    [...new Set(known.map((w) => w.simp))].filter((t) => !inSentence.has(t)),
    rand,
  );
  return shuffle([...s.tokens, ...pool.slice(0, extra)], rand);
}

/** What a tile shows in Taiwan mode: the form used in this sentence, or the word's own for a distractor. */
export function tradTile(
  tile: string,
  s: SentenceLike & { tokensTrad?: string[] },
  known: { simp: string; trad: string }[],
) {
  const i = s.tokens.indexOf(tile);
  if (i >= 0) return s.tokensTrad?.[i] ?? tile;
  return known.find((w) => w.simp === tile)?.trad ?? tile;
}

/** Correct if the placed tiles equal the sentence order or any accepted alternative. */
export function orderCorrect(placed: string[], s: SentenceLike): boolean {
  const eq = (a: string[]) => a.length === placed.length && a.every((t, i) => t === placed[i]);
  return eq(s.tokens) || (s.acceptedOrders ?? []).some(eq);
}

const CONTENT_POS = ['n', 'v', 'a', 'vn', 'an', 'd', 'r', 't', 'q', 'm', 'f', 's', 'nr', 'ns'];

/**
 * Pick the blank for EX-SENT-FILL (a tile whose word has a content part of speech, preferring `prefer`
 * words), and 3 distractors that share a part of speech with it, drawn from `pool` (recent lessons' words).
 */
export function fillQuestion(
  s: SentenceLike,
  words: Map<string, W>,
  pool: W[],
  rand: () => number,
  prefer: Set<string> = new Set(),
): { blank: number; answer: W; options: W[] } | null {
  const slots = s.tokens
    .map((t, i) => ({ i, w: s.wordIds.map((id) => words.get(id)!).find((w) => w?.simp === t) }))
    .filter((x): x is { i: number; w: W } => !!x.w && x.w.pos.some((p) => CONTENT_POS.includes(p)));
  if (!slots.length) return null;
  const ranked = shuffle(slots, rand).sort((a, b) => Number(prefer.has(b.w.id)) - Number(prefer.has(a.w.id)));
  const { i, w } = ranked[0]!;
  const used = new Set(s.tokens);
  const samePos = pool.filter((x) => x.id !== w.id && !used.has(x.simp) && x.pos.some((p) => w.pos.includes(p)));
  const others = pool.filter((x) => x.id !== w.id && !used.has(x.simp));
  const picked: W[] = [];
  for (const x of [...shuffle(samePos, rand), ...shuffle(others, rand)]) {
    if (picked.length === 3) break;
    if (!picked.some((p) => p.simp === x.simp) && x.simp !== w.simp) picked.push(x);
  }
  if (picked.length < 3) return null;
  return { blank: i, answer: w, options: shuffle([w, ...picked], rand) };
}
