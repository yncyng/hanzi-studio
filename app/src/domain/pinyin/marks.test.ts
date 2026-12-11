import { describe, expect, test } from 'vitest';
import { markSyllable, numberedToMarked, parseSyllable } from './marks';

describe('tone marks', () => {
  test.each([
    ['ni3 hao3', 'nǐ hǎo'],
    ['ai4 xin1', 'ài xīn'],
    ['lv4', 'lǜ'],
    ['nu:3', 'nǚ'],
    ['gou3', 'gǒu'],
    ['dui4', 'duì'],
    ['liu2', 'liú'],
    ['xue2', 'xué'],
    ['ma5', 'ma'],
    ['ma', 'ma'],
    ['er2', 'ér'],
    ['Bei3 jing1', 'Běi jīng'],
  ])('%s → %s', (a, b) => expect(numberedToMarked(a)).toBe(b));

  test('0 and missing digit are neutral', () => {
    expect(parseSyllable('de0').tone).toBe(5);
    expect(parseSyllable('de').tone).toBe(5);
    expect(markSyllable({ base: 'm', tone: 2 })).toBe('m');
  });
});
