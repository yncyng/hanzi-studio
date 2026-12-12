/** Library search (SPEC §18.6): hanzi, pinyin with or without tones, English, or zhuyin. Pure. */
type W = {
  id: string;
  simp: string;
  trad: string;
  pinyin: string;
  pinyinTW?: string;
  zhuyin: string;
  meanings: string[];
  freqRank?: number | null;
  hsk3: number;
};

const HAN = /[\u3400-\u9fff]/;
const ZHUYIN = /[\u3105-\u312f]/;
const TONE_MARKS = /[ˊˇˋ˙]/g;

const pyNoTone = (p: string) => p.replace(/[0-5]/g, '').replace(/ /g, '').replace(/ü/g, 'v');
const pyTone = (p: string) => p.replace(/5/g, '').replace(/ /g, '').replace(/ü/g, 'v');

/** Score a word against a query: 0 = no match; higher = better. */
export function score(w: W, raw: string): number {
  const q = raw.trim().toLowerCase();
  if (!q) return 0;
  if (HAN.test(q)) {
    if (w.simp === q || w.trad === q) return 100;
    return w.simp.includes(q) || w.trad.includes(q) ? 60 : 0;
  }
  if (ZHUYIN.test(q)) {
    const zq = q.replace(/\s+/g, '');
    const plain = q.replace(TONE_MARKS, '').replace(/\s+/g, '');
    const zy = w.zhuyin.replace(/\s+/g, '');
    const zyPlain = zy.replace(TONE_MARKS, '');
    if (zy === zq) return 100;
    if (zyPlain === plain) return 80;
    return zyPlain.startsWith(plain) ? 40 : 0;
  }
  const latin = q.replace(/u:/g, 'v').replace(/ü/g, 'v').replace(/['\s]/g, '');
  if (/^[a-zv]+[0-5]?([a-zv]+[0-5]?)*$/.test(latin)) {
    const readings = [w.pinyin, w.pinyinTW].filter(Boolean) as string[];
    if (/[0-5]/.test(latin)) {
      const lq = latin.replace(/[05]/g, '');
      if (readings.some((r) => pyTone(r) === lq)) return 100;
      if (readings.some((r) => pyTone(r).startsWith(lq))) return 50;
    } else {
      if (readings.some((r) => pyNoTone(r) === latin)) return 90;
      if (readings.some((r) => pyNoTone(r).startsWith(latin)) && latin.length >= 2) return 30;
    }
  }
  // English: whole-word match in a meaning beats a prefix match.
  const re = new RegExp(`\\b${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
  if (w.meanings.some((m) => m.toLowerCase() === q)) return 95;
  if (w.meanings.some((m) => re.test(m))) return 70;
  return q.length >= 3 && w.meanings.some((m) => m.toLowerCase().includes(q)) ? 20 : 0;
}

export function search<T extends W>(words: T[], q: string, limit = 60): T[] {
  return words
    .map((w) => ({ w, s: score(w, q) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.w.hsk3 - b.w.hsk3 || (a.w.freqRank ?? 1e9) - (b.w.freqRank ?? 1e9))
    .slice(0, limit)
    .map((x) => x.w);
}
