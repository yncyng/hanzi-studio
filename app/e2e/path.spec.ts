import { expect, test } from '@playwright/test';
import { onboard } from './helpers';

const complete = (from: number, to: number, stage = 1) => `(async () => {
  const { store, content } = window.__hanzi;
  const ls = content.lessons.filter((l) => l.stage === ${stage}).slice(${from}, ${to});
  await store.append(...ls.map((l) => ({ type: 'lesson.complete', payload: { lessonId: l.id } })));
})()`;

test('Path unlocks HSK 2 once HSK 1 is complete (ROADMAP M14)', async ({ page }) => {
  await page.addInitScript("localStorage.setItem('hs.dev', '1')");
  await onboard(page);
  await page.goto('/path');
  const hsk1 = page.getByRole('region', { name: 'HSK 1' });
  const hsk2 = page.getByRole('region', { name: 'HSK 2' });
  const first = hsk2.getByRole('button').first();
  await first.waitFor();

  await page.evaluate(complete(0, -1));
  await expect(hsk1.getByRole('button', { name: /Available/ })).toHaveCount(1);
  await expect(first).toBeDisabled();

  await page.evaluate(complete(-1, 63));
  await expect(hsk1.getByRole('button', { name: /Available|Locked/ })).toHaveCount(0);
  await expect(hsk2.getByRole('button', { name: /Available/ })).toHaveCount(1);
  await first.scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'screenshots/path-hsk2.png' });
  await first.click();
  await expect(page.getByText('Lesson 64 · You can do it')).toBeVisible();
});

test('Path unlocks HSK 3 once HSK 2 is complete (ROADMAP v2-M1)', async ({ page }) => {
  await page.addInitScript("localStorage.setItem('hs.dev', '1')");
  await onboard(page);
  await page.goto('/path');
  const hsk2 = page.getByRole('region', { name: 'HSK 2' });
  const hsk3 = page.getByRole('region', { name: 'HSK 3' });
  const first = hsk3.getByRole('button').first();
  await first.waitFor();

  await page.evaluate(complete(0, 63));
  await page.evaluate(complete(0, -1, 2));
  await expect(hsk2.getByRole('button', { name: /Available/ })).toHaveCount(1);
  await expect(first).toBeDisabled();

  await page.evaluate(complete(-1, 92, 2));
  await expect(hsk3.getByRole('button', { name: /Available/ })).toHaveCount(1);
  await first.scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'screenshots/path-hsk3.png' });
  await first.click();
  await expect(page.getByText("Lesson 156 · Let's start")).toBeVisible();
});

test('a card for a word with a twin (长 cháng / zhǎng) says which one it asks', async ({ page }) => {
  await page.addInitScript("localStorage.setItem('hs.dev', '1')");
  await onboard(page);
  await page.evaluate(`(async () => {
    const { store, content } = window.__hanzi;
    const w = [...content.words.values()].find((x) => x.simp === '长' && x.pinyin === 'zhang3');
    await store.append({ type: 'card.unlock', payload: { cardId: 'reading:' + w.id, reason: 'test' } });
  })()`);
  await page.goto('/session/reviews');
  await expect(page.getByText('Type the pinyin with tone numbers')).toBeVisible();
  await expect(page.getByText('to grow', { exact: true })).toBeVisible();
});
