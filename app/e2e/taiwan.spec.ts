import { expect, test } from '@playwright/test';
import { enableDev } from './helpers';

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
