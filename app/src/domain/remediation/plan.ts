/** The weak-spots block (SPEC §13.3): tone drills weighted toward weak patterns, then weak words. Pure. */
import { parseSyllable } from '../pinyin/marks';

type Syl = { id: string; pinyin: string; tone: number };
type W = { id: string; simp: string; pinyin: string };

export type DrillItem =
  | { kind: 'single'; syl: Syl }
  | { kind: 'pair'; word: W }
  | { kind: 'word-reading'; word: W }
  | { kind: 'word-listen'; word: W }
  | { kind: 'zhuyin-symbol'; glyph: string }
  | { kind: 'zhuyin-spell'; syl: Syl }
  | { kind: 'zhuyin-type'; word: W };

const pairOf = (w: W) => {
  const t = w.pinyin.split(' ').map((p) => parseSyllable(p).tone);
  return `P${t[0]}-${t[1]}`;
};

/** n tone items: half aimed at the weak patterns (weakest first), the rest a mix of singles and pairs. */
export function planToneDrills(
  weakKeys: string[],
  syllables: Syl[],
  words: W[],
  n: number,
  rand: () => number,
): DrillItem[] {
  const pairs = words.filter((w) => w.pinyin.split(' ').length === 2);
  const pick = <T>(xs: T[]) => xs[Math.floor(rand() * xs.length)];
  const out: DrillItem[] = [];
  for (let i = 0; out.length < Math.ceil(n / 2) && weakKeys.length && i < n * 4; i++) {
    const key = weakKeys[i % weakKeys.length]!;
    if (key.startsWith('P')) {
      const w = pick(pairs.filter((x) => pairOf(x) === key));
      if (w) out.push({ kind: 'pair', word: w });
    } else {
      const s = pick(syllables.filter((x) => `T${x.tone}` === key.slice(0, 2)));
      if (s) out.push({ kind: 'single', syl: s });
    }
  }
  while (out.length < n && (syllables.length || pairs.length)) {
    const s = pick(syllables);
    const w = pick(pairs);
    if (out.length % 2 === 0 && s) out.push({ kind: 'single', syl: s });
    else if (w) out.push({ kind: 'pair', word: w });
    else if (s) out.push({ kind: 'single', syl: s });
  }
  return out;
}

/** Weak words, alternating typed reading and listening (practice only, never FSRS). */
export function planWeakWords(weak: W[], n: number): DrillItem[] {
  return weak.slice(0, n).map((word, i) => ({ kind: i % 2 ? 'word-listen' : 'word-reading', word }));
}
