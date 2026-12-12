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
