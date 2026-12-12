import { expect, test } from 'vitest';
import { bankTiles, fillQuestion, orderCorrect } from './sentences';

const rand = (() => {
  let s = 7;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
})();
const w = (id: string, simp: string, pos: string[]) => ({ id, simp, pos });
const words = new Map(
  [
    w('1', '我', ['r']),
    w('2', '是', ['v']),
    w('3', '学生', ['n']),
    w('4', '老师', ['n']),
    w('5', '朋友', ['n']),
    w('6', '医生', ['n']),
    w('7', '吃', ['v']),
    w('8', '今天', ['t']),
  ].map((x) => [x.id, x]),
);
const s = {
  tokens: ['今天', '我', '是', '学生'],
  wordIds: ['8', '1', '2', '3'],
  acceptedOrders: [['我', '今天', '是', '学生']],
};

test('order acceptance: the main order and accepted alternatives only', () => {
  expect(orderCorrect(['今天', '我', '是', '学生'], s)).toBe(true);
  expect(orderCorrect(['我', '今天', '是', '学生'], s)).toBe(true);
  expect(orderCorrect(['我', '是', '今天', '学生'], s)).toBe(false);
  expect(orderCorrect(['今天', '我', '是'], s)).toBe(false);
});

test('the bank holds every tile plus two distractors not in the sentence', () => {
  const tiles = bankTiles(s, [...words.values()], rand);
  expect(tiles).toHaveLength(6);
  for (const t of s.tokens) expect(tiles).toContain(t);
  expect(tiles.filter((t) => !s.tokens.includes(t))).toHaveLength(2);
});

test('fill-the-blank distractors share the blank word’s part of speech', () => {
  const q = fillQuestion(s, words, [...words.values()], rand, new Set(['3']))!;
  expect(q.answer.id).toBe('3');
  expect(q.options).toHaveLength(4);
  expect(q.options.filter((o) => o.id !== '3').every((o) => o.pos.includes('n'))).toBe(true);
});
