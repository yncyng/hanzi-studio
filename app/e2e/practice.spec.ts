import { expect, test } from '@playwright/test';
import { enableDev } from './helpers';

const readCounts = `(async () => {
  const db = window.__hanzi.store.db;
  return { reviews: await db.events.where('type').equals('review').count(), practice: await db.events.where('type').equals('practice.attempt').count() };
})()`;

test('weak-spots attempts are practice only: they never create review events (ROADMAP M11)', async ({ page }) => {
  await enableDev(page);
  await page.goto('/');
  for (const name of ['1. Hello', '2. People']) await page.getByLabel(new RegExp(name)).check();
  await page.getByRole('button', { name: 'Start studying' }).click();
  await page.getByRole('navigation', { name: 'Main' }).waitFor();
  const before = (await page.evaluate(readCounts)) as { reviews: number; practice: number };

  await page.goto('/practice/weak');
  for (let k = 0; k < 6; k++) {
    const single = page.getByText('Which tone?');
    const pair = page.getByText(/Which tone pair/);
    await single.or(pair).first().waitFor();
    // A background save (the 15 s study timer) must not swap the question mid-answer.
    const question = await page.locator('main').innerText();
    await page.evaluate("window.__hanzi.store.append({ type: 'activity.tick', payload: { activeMs: 1 } })");
    expect(await page.locator('main').innerText()).toBe(question);
    if (await pair.isVisible()) {
      await page.keyboard.press('1');
      await page.keyboard.press('2');
    } else {
      await page.keyboard.press('3');
    }
    await page
      .getByRole('status')
      .getByRole('button', { name: /Continue/ })
      .click();
  }
  const after = (await page.evaluate(readCounts)) as { reviews: number; practice: number };
  expect(after.reviews).toBe(before.reviews);
  expect(after.practice).toBe(before.practice + 6);
  const tones = (await page.evaluate('Object.keys(window.__hanzi.store.state.toneStats)')) as string[];
  expect(tones.length).toBeGreaterThan(0);

  // A save that fails must be visible, even on this full-screen page.
  await expect(page.getByRole('alert')).toBeHidden();
  await page.evaluate('window.__hanzi.store.db.close()');
  await page.keyboard.press('1');
  await page.keyboard.press('2');
  await expect(page.getByRole('alert')).toContainText('wasn’t saved');
  // It doesn't cover Pause, follows the learner, and goes when dismissed.
  await page.getByRole('button', { name: /Pause/ }).click();
  await page.getByRole('button', { name: 'Dismiss' }).click();
  await expect(page.getByRole('alert')).toBeHidden();
});

test('Practice screen lists tone drills, weak spots, sentences and free writing', async ({ page }) => {
  await enableDev(page);
  await page.goto('/');
  await page.getByLabel(/1\. Hello/).check();
  await page.getByRole('button', { name: 'Start studying' }).click();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Practice' }).click();
  await expect(page.getByRole('heading', { name: 'Practice', level: 1 })).toBeVisible();
  await expect(page.getByText(/Free writing · \d+ characters/)).toBeVisible();
  await page.screenshot({ path: 'screenshots/practice.png', fullPage: true });
});
