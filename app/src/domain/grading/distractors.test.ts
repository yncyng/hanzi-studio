import { expect, test } from 'vitest';
import { listeningOptions } from './distractors';

const w = (id: string, simp: string, pinyin: string) => ({ id, simp, pinyin });
const rand = (() => {
  let s = 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
})();

test('same syllables with other tones come first, then shared initials/finals, never the target twice', () => {
  const target = w('t', '妈', 'ma1');
  const known = [
    w('1', '马', 'ma3'),
    w('2', '骂', 'ma4'),
    w('3', '吗', 'ma5'),
    w('4', '他', 'ta1'),
    w('5', '八', 'ba1'),
    w('6', '你好', 'ni3 hao3'),
    w('7', '没', 'mei2'),
    w('8', '妈', 'ma1'),
  ];
  const opts = listeningOptions(target, known, rand);
  expect(opts).toHaveLength(6);
  expect(opts.filter((o) => o.simp === '妈')).toHaveLength(1);
  const ids = opts.map((o) => o.id);
  for (const id of ['1', '2', '3']) expect(ids).toContain(id);
  expect(ids).not.toContain('6'); // different length comes last; not needed here
});
