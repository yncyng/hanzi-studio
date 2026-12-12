import { expect, type Page } from '@playwright/test';

type Strokes = { medians: [number, number][][] };

/**
 * Draw a character on the WritingPad along its stroke medians, using hanzi-writer's positioner maths
 * (bounds x 0..1024, y -124..900, y flipped). `wrongFirst` draws a horizontal bar first.
 */
export async function writeChar(page: Page, char: string, opts: { wrongFirst?: boolean; size?: number } = {}) {
  const size = opts.size ?? 640;
  const padding = Math.round(size * 0.06);
  const data: Strokes = await page.evaluate(
    async (hex) => (await fetch(`/content/v1/strokes/${hex}.json`)).json(),
    char.codePointAt(0)!.toString(16),
  );
  const pad = page.locator('[data-writing-pad]').last();
  await pad.waitFor();
  await page.waitForTimeout(400); // let hanzi-writer load and mount
  const box = (await pad.boundingBox())!;
  const scale = (size - 2 * padding) / 1024;
  const xOff = padding;
  const yOff = 124 * scale + padding;
  const toScreen = ([x, y]: [number, number]) => [box.x + xOff + x * scale, box.y + size - yOff - y * scale] as const;
  const draw = async (pts: [number, number][]) => {
    const [sx, sy] = toScreen(pts[0]!);
    await page.mouse.move(sx, sy);
    await page.mouse.down();
    for (const p of pts.slice(1)) {
      const [x, y] = toScreen(p);
      await page.mouse.move(x, y, { steps: 4 });
    }
    await page.mouse.up();
    await page.waitForTimeout(250);
  };
  if (opts.wrongFirst) {
    // A horizontal bar across the middle: wrong for any first stroke that is not a horizontal.
    await draw([
      [150, 380],
      [400, 380],
      [650, 380],
      [880, 380],
    ]);
  }
  for (const m of data.medians) await draw(m);
  await page.waitForTimeout(500);
}

export async function enableDev(page: Page) {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('hs.dev', '1'));
}

/** Finish onboarding with defaults so the main layout shows. */
export async function onboard(page: Page) {
  await page.goto('/');
  const welcome = page.getByRole('heading', { name: 'Welcome to Hanzi Studio' });
  const nav = page.getByRole('navigation', { name: 'Main' });
  await welcome.or(nav).waitFor();
  if (await welcome.isVisible()) await page.getByRole('button', { name: 'Start studying' }).click();
  await nav.waitFor();
}

type Sent = { simp: string; en: string; tokens: string[] };

/** Answer whichever sentence exercise is on screen; `wrong` answers a word bank in reverse order. */
export async function answerSentence(page: Page, sentences: Sent[], opts: { wrong?: boolean } = {}) {
  const bank = page.getByText('Build the sentence');
  const fill = page.getByText('Fill the blank');
  const trans = page.getByText('Translate into English');
  await bank.or(fill).or(trans).first().waitFor();
  if (await trans.isVisible()) {
    await page.getByRole('button', { name: /Show reference/ }).click();
    await page.getByRole('button', { name: /Matched/ }).click();
  } else if (await bank.isVisible()) {
    const en = (await page.locator('div.text-2xl').first().innerText()).trim();
    const s = sentences.find((x) => x.en === en)!;
    const tiles = page.locator('button:has(kbd)').filter({ hasText: /\S/ });
    const texts = (await tiles.allInnerTexts()).map((t) => t.replace(/^\s*\d+\s*/, '').trim());
    const order = opts.wrong ? [...s.tokens].reverse() : s.tokens;
    const used = new Set<number>();
    for (const tok of order) {
      const i = texts.findIndex((t, j) => t === tok && !used.has(j));
      used.add(i);
      await tiles.nth(i).click();
    }
    await page.getByRole('button', { name: /^Check/ }).click();
  } else {
    const shown = (await page.locator('[lang="zh-CN"].text-3xl').first().innerText()).trim();
    const en = (
      await page
        .locator('div.text-ink-700')
        .filter({ hasNotText: /Fill|Flag/ })
        .first()
        .innerText()
    ).trim();
    const s =
      sentences.find((x) => x.en === en) ??
      sentences.find((x) =>
        x.tokens.some((t, i) => x.tokens.map((u, j) => (j === i ? '＿＿' : u)).join('') === shown),
      )!;
    const answer = s.tokens.find((t, i) => s.tokens.map((u, j) => (j === i ? '＿＿' : u)).join('') === shown)!;
    const options = page.locator('main button:has(kbd) [lang="zh-CN"]');
    const before = await options.allInnerTexts();
    await page
      .locator('button')
      .filter({ hasText: new RegExp(`^\\s*\\d\\s*${answer}\\s*$`) })
      .first()
      .click();
    // The feedback marks the options that were answered, not a reshuffled set.
    await expect(page.getByRole('status').filter({ hasText: 'Correct' })).toBeVisible();
    expect(await options.allInnerTexts()).toEqual(before);
  }
  await page
    .getByRole('status')
    .getByRole('button', { name: /Continue/ })
    .click();
}
