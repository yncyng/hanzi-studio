import { expect, test } from '@playwright/test';
import { onboard } from './helpers';

test('the syllables pack downloads into the offline audio cache (ROADMAP M6)', async ({ page }) => {
  test.setTimeout(180_000);
  await onboard(page);
  await page.goto('/settings');
  await expect(page.getByText('Syllables (tone drills)')).toBeVisible();
  await page.getByRole('button', { name: 'Syllables (tone drills): download' }).click();
  await expect(page.getByRole('button', { name: 'Syllables (tone drills): offline' })).toBeVisible({
    timeout: 150_000,
  });
  const cached = await page.evaluate(async () => (await (await caches.open('hs-audio-v1')).keys()).length);
  expect(cached).toBeGreaterThan(1600);
  // Served from the cache with the network off.
  await page.context().setOffline(true);
  const ok = await page.evaluate(async () => (await caches.match('/content/v1/audio/syllables/ma1.ogg'))?.ok);
  expect(ok).toBe(true);
  await page.context().setOffline(false);
});
