import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { search } from './search';

const words = ['hsk1.json', 'hsk2.json'].flatMap(
  (f) => JSON.parse(readFileSync(new URL(`../../../public/content/v1/${f}`, import.meta.url), 'utf8')).words,
);

test.each(['ma1', 'ma', 'mother', 'ㄇㄚ', '妈'])('search %s finds 妈 (ROADMAP M12)', (q) => {
  expect(search(words, q).map((w) => w.simp)).toContain('妈');
});

test('tones narrow the result; exact matches rank first', () => {
  expect(search(words, 'hao3')[0]!.simp).toBe('好');
  expect(search(words, 'ma3').map((w) => w.simp)).not.toContain('妈');
  expect(search(words, 'lao3shi1')[0]!.simp).toBe('老师');
  expect(search(words, 'xuesheng')[0]!.simp).toBe('学生');
  expect(
    search(words, 'teacher')
      .slice(0, 3)
      .map((w) => w.simp),
  ).toContain('老师');
});
