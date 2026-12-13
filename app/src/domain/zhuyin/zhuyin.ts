/** The zhuyin module (SPEC §12.4): symbols, the 大千 keyboard, mastery, and drill planning. Pure. */
import type { ToneStat } from '../events/types';

/** Each symbol and the syllable whose recording stands for its sound (its usual recited name). */
export const SYMBOL_SOUND: Record<string, string> = {
  ...{ ㄅ: 'bo1', ㄆ: 'po1', ㄇ: 'mo1', ㄈ: 'fo1', ㄉ: 'de1', ㄊ: 'te1', ㄋ: 'ne1', ㄌ: 'le1' },
  ...{ ㄍ: 'ge1', ㄎ: 'ke1', ㄏ: 'he1', ㄐ: 'ji1', ㄑ: 'qi1', ㄒ: 'xi1' },
  ...{ ㄓ: 'zhi1', ㄔ: 'chi1', ㄕ: 'shi1', ㄖ: 'ri1', ㄗ: 'zi1', ㄘ: 'ci1', ㄙ: 'si1' },
  ...{ ㄧ: 'yi1', ㄨ: 'wu1', ㄩ: 'yu1', ㄚ: 'a1', ㄛ: 'o1', ㄜ: 'e1', ㄝ: 'ye1' },
  ...{ ㄞ: 'ai1', ㄟ: 'ei1', ㄠ: 'ao1', ㄡ: 'ou1', ㄢ: 'an1', ㄣ: 'en1', ㄤ: 'ang1', ㄥ: 'eng1', ㄦ: 'er2' },
};
export const SYMBOLS = Object.keys(SYMBOL_SOUND);

/** Tone marks, heard on one syllable. The first tone has no mark. */
export const MARK_SOUND: Record<string, string> = { ˊ: 'a2', ˇ: 'a3', ˋ: 'a4', '˙': 'a5' };
export const TONE_MARKS = Object.keys(MARK_SOUND);

/** The first tone is typed with the space bar. */
export const FIRST_TONE = ' ';

/** The standard 大千 layout by physical key (`KeyboardEvent.code`), in keyboard rows. */
export const ROWS: [code: string, glyph: string][][] = [
  [
    ['Digit1', 'ㄅ'],
    ['Digit2', 'ㄉ'],
    ['Digit3', 'ˇ'],
    ['Digit4', 'ˋ'],
    ['Digit5', 'ㄓ'],
    ['Digit6', 'ˊ'],
    ['Digit7', '˙'],
    ['Digit8', 'ㄚ'],
    ['Digit9', 'ㄞ'],
    ['Digit0', 'ㄢ'],
    ['Minus', 'ㄦ'],
  ],
  [
    ['KeyQ', 'ㄆ'],
    ['KeyW', 'ㄊ'],
    ['KeyE', 'ㄍ'],
    ['KeyR', 'ㄐ'],
    ['KeyT', 'ㄔ'],
    ['KeyY', 'ㄗ'],
    ['KeyU', 'ㄧ'],
    ['KeyI', 'ㄛ'],
    ['KeyO', 'ㄟ'],
    ['KeyP', 'ㄣ'],
  ],
  [
    ['KeyA', 'ㄇ'],
    ['KeyS', 'ㄋ'],
    ['KeyD', 'ㄎ'],
    ['KeyF', 'ㄑ'],
    ['KeyG', 'ㄕ'],
    ['KeyH', 'ㄘ'],
    ['KeyJ', 'ㄨ'],
    ['KeyK', 'ㄜ'],
    ['KeyL', 'ㄠ'],
    ['Semicolon', 'ㄤ'],
  ],
  [
    ['KeyZ', 'ㄈ'],
    ['KeyX', 'ㄌ'],
    ['KeyC', 'ㄏ'],
    ['KeyV', 'ㄒ'],
    ['KeyB', 'ㄖ'],
    ['KeyN', 'ㄙ'],
    ['KeyM', 'ㄩ'],
    ['Comma', 'ㄝ'],
    ['Period', 'ㄡ'],
    ['Slash', 'ㄥ'],
  ],
  [['Space', FIRST_TONE]],
];
export const KEY_GLYPH = new Map(ROWS.flat());

const isTone = (g: string) => g === FIRST_TONE || TONE_MARKS.includes(g);

/** A written syllable as typed: symbols first, then the tone key ("˙ㄇㄣ" → "ㄇㄣ˙", "ㄇㄚ" → "ㄇㄚ␣"). */
export function typedForm(zhuyin: string): string[] {
  return zhuyin.split(' ').map((syl) => {
    const tone = [...syl].find(isTone) ?? FIRST_TONE;
    return [...syl].filter((g) => !isTone(g)).join('') + tone;
  });
}

/** Typed glyphs cut into syllables: each tone key ends one. */
export function typedSyllables(glyphs: string[]): string[] {
  const out = [''];
  for (const g of glyphs) {
    out[out.length - 1] += g;
    if (isTone(g)) out.push('');
  }
  return out.filter(Boolean);
}

/** One observation per symbol and tone mark: right if the same syllable of the answer has it. */
export function symbolResults(expected: string[], given: string[]): [string, boolean][] {
  return expected.flatMap((syl, i) =>
    [...syl].filter((g) => g !== FIRST_TONE).map((g): [string, boolean] => [g, !!given[i]?.includes(g)]),
  );
}

export const SYMBOL_WINDOW = 10;
/** Symbol scores share the toneStats table; the Z keeps them apart from T… and P… patterns. */
export const symbolKey = (symbol: string) => `Z${symbol}`;

type Stats = Record<string, ToneStat>;

/** Above 90% over the last 10 attempts (§12.4), so all 10 must be right. */
export function isMastered(stats: Stats, symbol: string): boolean {
  const recent = stats[symbolKey(symbol)]?.recent ?? [];
  return recent.length >= SYMBOL_WINDOW && recent.filter(Boolean).length / recent.length > 0.9;
}

/** `n` glyphs to drill, those with the fewest recent right answers first. */
export function weakestSymbols(stats: Stats, glyphs: string[], n: number, rand: () => number): string[] {
  const score = (g: string) => (stats[symbolKey(g)]?.recent ?? []).filter(Boolean).length;
  return glyphs
    .map((g) => ({ g, s: score(g), r: rand() }))
    .sort((a, b) => a.s - b.s || a.r - b.r)
    .slice(0, n)
    .map((x) => x.g);
}

/** One item per target symbol: a random item whose zhuyin uses it (any item if none does). */
export function itemsWith<T extends { zhuyin: string }>(targets: string[], items: T[], rand: () => number): T[] {
  const pick = (xs: T[]) => xs[Math.floor(rand() * xs.length)];
  return targets.flatMap((g) => pick(items.filter((x) => x.zhuyin.includes(g))) ?? pick(items) ?? []);
}
