/**
 * EX-LISTEN distractors (SPEC §9.2): same syllables with different tones first, then the same initials and
 * finals, then the same finals; the rest are filled from other known words. Pure: randomness is an input.
 */
import { parseSyllable } from '../pinyin/marks';
import { splitInitial } from './pinyin';

type W = { id: string; simp: string; pinyin: string };

function tier(target: W, other: W): number {
  if (other.simp === target.simp) return 9; // a homograph can't be told apart by hanzi
  const a = target.pinyin.split(' ').map(parseSyllable);
  const b = other.pinyin.split(' ').map(parseSyllable);
  if (a.length !== b.length) return 4;
  if (a.every((s, i) => s.base === b[i]!.base)) return a.every((s, i) => s.tone === b[i]!.tone) ? 9 : 0;
  const parts = (s: { base: string }) => splitInitial(s.base);
  if (a.every((s, i) => parts(s)[0] === parts(b[i]!)[0] || parts(s)[1] === parts(b[i]!)[1])) return 1;
  if (a.every((s, i) => parts(s)[1] === parts(b[i]!)[1])) return 2;
  return 3;
}

export function listeningOptions<T extends W>(target: T, known: T[], rand: () => number, n = 6): T[] {
  const pool = known
    .filter((w) => w.id !== target.id)
    .map((w) => ({ w, t: tier(target, w), r: rand() }))
    .filter((x) => x.t < 9)
    .sort((x, y) => x.t - y.t || x.r - y.r);
  const seen = new Set([target.simp]);
  const picked: T[] = [];
  for (const { w } of pool) {
    if (picked.length >= n - 1) break;
    if (seen.has(w.simp)) continue;
    seen.add(w.simp);
    picked.push(w);
  }
  const opts = [target, ...picked];
  for (let i = opts.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [opts[i], opts[j]] = [opts[j]!, opts[i]!];
  }
  return opts;
}
