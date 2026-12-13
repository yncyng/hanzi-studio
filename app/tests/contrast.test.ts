import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

// SPEC §17.1: every allowed text/background pair reaches WCAG AA (4.5:1) in both themes (v2-M3). Gold is never text.
const css = readFileSync(new URL('../src/design/tokens.css', import.meta.url), 'utf8');
const [light, dark] = css.split(":root[data-theme='dark']");
const THEMES = { light: light!, dark: dark!.slice(0, dark!.indexOf('}')) };
type ThemeName = keyof typeof THEMES;
const tok = (theme: ThemeName, name: string) => {
  const m = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`).exec(THEMES[theme]);
  if (!m) throw new Error(`${theme} token --${name} missing`);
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
  ['on-accent', 'lacquer-700'], // primary button and seal
  ['on-accent', 'lacquer-800'], // primary button hover
  ['on-accent', 'jade-600'], // feedback icon
  ['on-accent', 'umber-600'],
];
const cases = (['light', 'dark'] as const).flatMap((th) => pairs.map(([fg, bg]) => [th, fg, bg] as const));

test.each(cases)('%s: %s on %s meets AA', (th, fg, bg) => {
  expect(ratio(tok(th, fg), tok(th, bg))).toBeGreaterThanOrEqual(4.5);
});

test.each(['light', 'dark'] as const)('%s: gold fails AA as text, so it stays a line colour', (th) => {
  expect(ratio(tok(th, 'gold-500'), tok(th, 'paper-50'))).toBeLessThan(4.5);
});

test('the dark theme overrides every colour token', () => {
  const names = [...THEMES.light.matchAll(/--([a-z0-9-]+):\s*#/g)].map((m) => m[1]!);
  for (const n of names) expect(tok('dark', n)).not.toBe(tok('light', n));
});
