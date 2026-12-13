import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import type { Syllable } from '../content/types';
import * as z from './zhuyin';

test('the key map is the standard 大千 layout', () => {
  // Row by row as printed on a Taiwanese keyboard, against the US key legends in the same order.
  const us = '1234567890-qwertyuiopasdfghjkl;zxcvbnm,./';
  const dachen = 'ㄅㄉˇˋㄓˊ˙ㄚㄞㄢㄦㄆㄊㄍㄐㄔㄗㄧㄛㄟㄣㄇㄋㄎㄑㄕㄘㄨㄜㄠㄤㄈㄌㄏㄒㄖㄙㄩㄝㄡㄥ';
  const named: Record<string, string> = {
    '-': 'Minus',
    ';': 'Semicolon',
    ',': 'Comma',
    '.': 'Period',
    '/': 'Slash',
  };
  const code = (c: string) => named[c] ?? (/\d/.test(c) ? `Digit${c}` : `Key${c.toUpperCase()}`);
  expect([...us].map((c) => z.KEY_GLYPH.get(code(c)))).toEqual([...dachen]);
  expect(z.KEY_GLYPH.get('Space')).toBe(z.FIRST_TONE);
  expect(z.KEY_GLYPH.size).toBe(42);
});

test('all 37 symbols and 4 tone marks have a key and a recording', () => {
  const syllables = JSON.parse(readFileSync('public/content/v1/syllables.json', 'utf8')) as Syllable[];
  const recorded = new Set(syllables.map((s) => s.pinyin));
  const keys = new Set(z.KEY_GLYPH.values());
  expect(z.SYMBOLS).toHaveLength(37);
  for (const [g, sound] of Object.entries({ ...z.SYMBOL_SOUND, ...z.MARK_SOUND })) {
    expect(keys).toContain(g);
    expect(recorded).toContain(sound);
  }
});

test('typed form: the tone key comes last, and the first tone is the space bar', () => {
  expect(z.typedForm('ㄋㄧˇ ㄏㄠˇ')).toEqual(['ㄋㄧˇ', 'ㄏㄠˇ']);
  expect(z.typedForm('ㄇㄚ ˙ㄇㄚ')).toEqual(['ㄇㄚ ', 'ㄇㄚ˙']);
  expect(z.typedSyllables([...'ㄇㄚ ㄇㄚ˙'])).toEqual(['ㄇㄚ ', 'ㄇㄚ˙']);
  expect(z.typedSyllables([...'ㄇㄚ'])).toEqual(['ㄇㄚ']);
});

test('each symbol is scored on its own syllable', () => {
  expect(z.symbolResults(['ㄋㄧˇ', 'ㄏㄠˇ'], ['ㄋㄧˋ', 'ㄏㄠˇ'])).toEqual([
    ['ㄋ', true],
    ['ㄧ', true],
    ['ˇ', false],
    ['ㄏ', true],
    ['ㄠ', true],
    ['ˇ', true],
  ]);
  expect(z.symbolResults(['ㄇㄚ '], [])).toEqual([
    ['ㄇ', false],
    ['ㄚ', false],
  ]);
});

const stat = (g: string, recent: boolean[]) => ({ [z.symbolKey(g)]: { key: z.symbolKey(g), recent } });

test('mastery needs more than 90% of a full window of 10', () => {
  expect(z.isMastered(stat('ㄅ', Array(9).fill(true)), 'ㄅ')).toBe(false);
  expect(z.isMastered(stat('ㄅ', [false, ...Array(9).fill(true)]), 'ㄅ')).toBe(false);
  expect(z.isMastered(stat('ㄅ', Array(10).fill(true)), 'ㄅ')).toBe(true);
});

test('drills aim at the symbols with the fewest right answers', () => {
  const stats = { ...stat('ㄅ', [true, true]), ...stat('ㄆ', [true, false]) };
  expect(z.weakestSymbols(stats, ['ㄅ', 'ㄆ', 'ㄇ'], 2, () => 0.5)).toEqual(['ㄇ', 'ㄆ']);
  const items = [{ zhuyin: 'ㄅㄚ' }, { zhuyin: 'ㄇㄚ' }];
  expect(z.itemsWith(['ㄇ', 'ㄆ'], items, () => 0)).toEqual([items[1], items[0]]);
  expect(z.itemsWith(['ㄇ'], [], () => 0)).toEqual([]);
});
