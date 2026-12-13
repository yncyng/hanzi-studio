import { expect, test } from '@playwright/test';
import { enableDev, onboard } from './helpers';

const cards = '(window.__hanzi.store.state.cards)';

test('Taiwan mode changes presentation only: card state is identical (ROADMAP M13)', async ({ page }) => {
  await enableDev(page);
  await page.goto('/');
  for (const name of ['1. Hello', '2. People']) await page.getByLabel(new RegExp(name)).check();
  await page.getByRole('button', { name: 'Start studying' }).click();
  await page.getByRole('navigation', { name: 'Main' }).waitFor();
  const before = await page.evaluate(cards);

  await page.goto('/settings');
  await page.getByLabel(/^Region/).selectOption('taiwan');
  await page.getByLabel(/^Pronunciation display/).selectOption('both');
  await page.goto(
    '/library/' + (await page.evaluate('[...window.__hanzi.content.words.values()].find((w) => w.simp === "学生").id')),
  );
  await expect(page.locator('[lang="zh-TW"]').first()).toHaveText('學生'); // traditional leads in Taiwan mode
  await expect(page.getByText(/Taiwan reading/)).toBeVisible();
  await page.screenshot({ path: 'screenshots/taiwan-mode.png' });
  expect(await page.evaluate(cards)).toEqual(before);

  await page.goto('/settings');
  await page.getByLabel(/^Region/).selectOption('global');
  expect(await page.evaluate(cards)).toEqual(before);
});

test('Taiwan mode: sentence tiles are traditional, and the Taiwan term leads (SPEC §12.1)', async ({ page }) => {
  await page.addInitScript("localStorage.setItem('hs.dev', '1')");
  await onboard(page);
  await page.evaluate(`(async () => {
    const { store, content } = window.__hanzi;
    const l = content.lessons.filter((x) => x.stage === 1).slice(0, 5);
    await store.append(
      { type: 'settings.change', payload: { key: 'region', value: 'taiwan' } },
      ...l.map((x) => ({ type: 'lesson.complete', payload: { lessonId: x.id } })),
    );
  })()`);
  const words = `[...window.__hanzi.content.words.values()]`;

  // Whatever exercise comes up, no simplified-only form of a taught word is shown before answering.
  await page.goto('/practice/sentences');
  const bank = page.getByText('Build the sentence');
  for (let k = 0; k < 10 && !(await bank.isVisible()); k++) {
    await page
      .getByText(/Build the sentence|Fill the blank|Translate into English/)
      .first()
      .waitFor();
    if (await bank.isVisible()) break;
    if (await page.getByText('Fill the blank').isVisible()) await page.keyboard.press('1');
    else {
      await page.getByRole('button', { name: /Show reference/ }).click();
      await page.getByRole('button', { name: /Matched/ }).click();
    }
    await page
      .getByRole('status')
      .getByRole('button', { name: /Continue/ })
      .click();
  }
  const tiles = (await page.locator('button:has(kbd)').allInnerTexts()).map((t) => t.replace(/^\s*\d+\s*/, '').trim());
  const simplifiedOnly = (await page.evaluate(`${words}.filter((w) => w.tradDiffers).map((w) => w.simp)`)) as string[];
  expect(tiles.filter((t) => simplifiedOnly.includes(t))).toEqual([]);

  // 打车 → 叫車 is shown large, with the mainland word below it.
  await page.goto('/library/' + (await page.evaluate(`${words}.find((w) => w.simp === '打车').id`)));
  await expect(page.locator('main .text-hero').first()).toHaveText('叫車');
  await expect(page.getByText('Mainland term')).toBeVisible();
  await page.screenshot({ path: 'screenshots/taiwan-term.png' });
});
