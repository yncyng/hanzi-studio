import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { answerSentence, enableDev, writeChar } from './helpers';

const hsk1 = JSON.parse(readFileSync(new URL('../public/content/v1/hsk1.json', import.meta.url), 'utf8'));
const words = new Map(hsk1.words.map((w: { id: string }) => [w.id, w]));
const chars = new Map(hsk1.characters.map((c: { id: string }) => [c.id, c]));

test('onboarding → lesson 1 → a review session (ROADMAP M7)', async ({ page }) => {
  test.setTimeout(240_000);
  await page.clock.install({ time: new Date('2026-03-02T10:00:00+08:00') });
  await enableDev(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Welcome to Hanzi Studio' })).toBeVisible();
  await page.getByRole('button', { name: 'Start studying' }).click();

  await expect(page.getByText('Reviews due')).toBeVisible();
  await page.screenshot({ path: 'screenshots/today.png' });
  await page.getByRole('button', { name: /Start: New lesson/ }).click();
  const lesson = hsk1.lessons[0];

  for (let i = 0; i < lesson.wordIds.length; i++) {
    await expect(page.getByText('Say it, then compare')).toBeVisible();
    if (i === 1) {
      await page.waitForTimeout(1500);
      await page.screenshot({ path: 'screenshots/lesson-intro.png' });
    }
    await page.keyboard.press('Space');
  }
  for (const cid of lesson.newCharIds) {
    const ch = (chars.get(cid) as { char: string }).char;
    await expect(page.getByText(`Trace ${ch}`)).toBeVisible();
    await page.getByRole('button', { name: 'Trace it' }).click();
    await writeChar(page, ch);
    await page.getByRole('button', { name: /^Next/ }).click();
  }
  if (lesson.grammarId) {
    await expect(page.getByText('Grammar', { exact: true })).toBeVisible();
    await page.keyboard.press('Space');
  }
  for (const wid of lesson.wordIds) {
    const w = words.get(wid) as { pinyin: string };
    await expect(page.getByText('What does it mean?')).toBeVisible();
    await page.getByRole('button', { name: /Show answer/ }).click();
    await page.getByRole('button', { name: /Got it/ }).click();
    await expect(page.getByText('Type the pinyin with tone numbers')).toBeVisible();
    await page.getByLabel('Pinyin with tone numbers').pressSequentially(w.pinyin.replace(/ /g, ''));
    await page.keyboard.press('Enter');
    await expect(page.getByRole('status').filter({ hasText: /Correct/ })).toBeVisible();
    await page.keyboard.press('Space');
  }
  for (let k = 0; k < 4; k++) await answerSentence(page, hsk1.sentences);
  await expect(page.getByText(`Lesson ${lesson.index} complete`)).toBeVisible();
  await page.screenshot({ path: 'screenshots/lesson-complete.png' });
  await page.getByRole('button', { name: 'Back to Today' }).click();

  // Learning steps (10 min) come due: run a review session.
  await page.clock.fastForward('11:00');
  await page.reload();
  await page.getByRole('button', { name: /Start: Reviews/ }).click();
  let reviewed = 0;
  for (; reviewed < 40; reviewed++) {
    if (await page.getByText(/All done for now|Short break/).isVisible()) break;
    if (await page.getByText('What does it mean?').isVisible()) {
      await page.getByRole('button', { name: /Show answer/ }).click();
      await page.getByRole('button', { name: /Got it/ }).click();
      await expect(page.getByRole('button', { name: /Got it/ })).toBeHidden();
    } else if (await page.getByText('Type the pinyin with tone numbers').isVisible()) {
      await page.getByLabel('Pinyin with tone numbers').pressSequentially('xx1');
      await page.keyboard.press('Enter');
      await expect(page.getByRole('button', { name: /I knew that/ })).toBeVisible();
      if (reviewed < 12) await page.screenshot({ path: 'screenshots/review-wrong.png' });
      await page.keyboard.press('o');
      await expect(page.getByText('Counted as known')).toBeVisible();
      await page.keyboard.press('Space');
      await expect(page.getByText('Counted as known')).toBeHidden();
    } else {
      await page.waitForTimeout(200);
    }
  }
  expect(reviewed).toBeGreaterThan(5);
  const state = await page.evaluate(
    () =>
      (window as unknown as { __hanzi: { store: { state: { dailyStats: Record<string, { reviews: number }> } } } })
        .__hanzi.store.state,
  );
  const total = Object.values(state.dailyStats).reduce((a, d) => a + d.reviews, 0);
  expect(total).toBeGreaterThanOrEqual(lesson.wordIds.length * 2 + 5);
});
