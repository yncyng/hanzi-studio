import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

// SPEC §17.1: every allowed text/background pair reaches WCAG AA (4.5:1). Gold is never text.
const css = readFileSync(new URL('../src/design/tokens.css', import.meta.url), 'utf8');
const tok = (name: string) => {
  const m = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`).exec(css);
  if (!m) throw new Error(`token --${name} missing`);
  return m[1]!;
};

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const ratio = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
};

const TEXT = [
  'ink-900',
  'ink-700',
  'ink-500',
  'jade-600',
  'umber-600',
  'lacquer-700',
  'tone-1',
  'tone-2',
  'tone-3',
  'tone-4',
  'tone-5',
];
const SURFACES = ['paper-50', 'paper-100', 'lacquer-50'];
const pairs: [string, string][] = [
  ...TEXT.flatMap((t) => SURFACES.map((s) => [t, s] as [string, string])),
  ['paper-50', 'lacquer-700'], // primary button and seal
  ['paper-50', 'lacquer-800'], // primary button hover
  ['paper-50', 'jade-600'], // feedback icon
  ['paper-50', 'umber-600'],
];

test.each(pairs)('%s on %s meets AA', (fg, bg) => {
  expect(ratio(tok(fg), tok(bg))).toBeGreaterThanOrEqual(4.5);
});

test('gold fails AA as text, so it stays a line colour', () => {
  expect(ratio(tok('gold-500'), tok('paper-50'))).toBeLessThan(4.5);
});
