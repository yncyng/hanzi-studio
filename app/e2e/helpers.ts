import type { Page } from '@playwright/test';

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
