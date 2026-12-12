import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

type Hook = { store: { append: (...d: unknown[]) => Promise<unknown>; state: unknown } };
declare global {
  interface Window {
    __hanzi?: Hook;
  }
}

test('export → clear site data → import gives identical state (ROADMAP M4)', async ({ page, browser }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('hs.dev', '1'));
  await page.goto('/settings');
  await page.waitForFunction(() => !!window.__hanzi);
  await page.evaluate(async () => {
    const s = window.__hanzi!.store;
    await s.append({ type: 'settings.change', payload: { key: 'region', value: 'taiwan' } });
    await s.append({ type: 'lesson.start', payload: { lessonId: 'l_000001' } });
    await s.append({ type: 'activity.tick', payload: { activeMs: 15000 } });
    await s.append({ type: 'lesson.complete', payload: { lessonId: 'l_000001' } });
  });
  const before = await page.evaluate(() => JSON.stringify(window.__hanzi!.store.state));

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export', exact: true }).click(),
  ]);
  const file = await download.path();

  // A fresh browser context has no site data at all: the "cleared" state.
  const ctx = await browser.newContext();
  const fresh = await ctx.newPage();
  await fresh.goto('/');
  await fresh.evaluate(() => localStorage.setItem('hs.dev', '1'));
  await fresh.goto('/settings');
  await fresh.waitForFunction(() => !!window.__hanzi);
  await fresh.getByLabel('Backup file').setInputFiles(file);
  await expect(fresh.getByText('Imported 4 new events.')).toBeVisible();
  const after = await fresh.evaluate(() => JSON.stringify(window.__hanzi!.store.state));
  expect(JSON.parse(after)).toEqual(JSON.parse(before));
  await fresh.screenshot({ path: 'screenshots/settings-data.png' });
  await ctx.close();
});

test('Settings exports the review log for the FSRS optimiser, and lists the licences', async ({ page }) => {
  await page.addInitScript("localStorage.setItem('hs.dev', '1')");
  await page.goto('/settings');
  await page.waitForFunction(() => !!window.__hanzi);
  await page.evaluate(`(async () => {
    const { store, content } = window.__hanzi;
    const l = content.lessons[0];
    await store.append(
      { type: 'lesson.complete', payload: { lessonId: l.id } },
      { type: 'review', payload: { cardId: 'meaning:' + l.wordIds[0], rating: 3, grader: 'self', responseMs: 700, errorTags: [] } },
    );
  })()`);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export review log' }).click(),
  ]);
  const csv = readFileSync(await download.path(), 'utf8');
  expect(csv).toMatch(/^card_id,review_time,review_rating,review_duration\nmeaning:w_\d+,\d{13},3,700\n$/);

  await page.getByRole('link', { name: 'Sources, licences and attributions' }).click();
  await expect(page.getByRole('link', { name: 'CC-CEDICT' })).toBeVisible();
  await page.screenshot({ path: 'screenshots/licences.png' });
});
