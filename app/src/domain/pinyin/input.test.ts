import { expect, test } from 'vitest';
import { displayFromRaw } from './input';

test.each([
  ['ni3hao3', 'nǐhǎo'],
  ['ni3 hao', 'nǐ hao'],
  ['lv4', 'lǜ'],
  ['nu:', 'nü'],
  ['xie4xie5', 'xièxie'],
  ["xi1'an1", "xī'ān"],
])('%s displays as %s', (raw, shown) => expect(displayFromRaw(raw)).toBe(shown));
