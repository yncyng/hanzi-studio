import { expect, test } from 'vitest';
import { planToneDrills, planWeakWords } from './plan';

const rand = (() => {
  let s = 3;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
})();
const syl = (p: string) => ({ id: p, pinyin: p, tone: Number(p.slice(-1)) });
const syllables = ['ma1', 'ma2', 'ma3', 'ma4', 'ba3', 'ni3'].map(syl);
const words = [
  { id: 'a', simp: '你好', pinyin: 'ni3 hao3' },
  { id: 'b', simp: '老师', pinyin: 'lao3 shi1' },
  { id: 'c', simp: '学生', pinyin: 'xue2 sheng5' },
];

test('weak patterns get at least half of the tone drills', () => {
  const items = planToneDrills(['T3', 'P3-3'], syllables, words, 10, rand);
  expect(items).toHaveLength(10);
  const targeted = items.slice(0, 5);
  for (const it of targeted)
    expect(it.kind === 'single' ? it.syl.tone === 3 : it.kind === 'pair' && it.word.id === 'a').toBe(true);
});

test('with no weak patterns, drills are a mix; weak words alternate reading and listening', () => {
  const items = planToneDrills([], syllables, words, 6, rand);
  expect(new Set(items.map((i) => i.kind))).toEqual(new Set(['single', 'pair']));
  expect(planWeakWords(words, 3).map((i) => i.kind)).toEqual(['word-reading', 'word-listen', 'word-reading']);
});
