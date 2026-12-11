import { expect, test } from '@playwright/test';
import { onboard } from './helpers';

test('app shell renders on the pinned port with every route', async ({ page }) => {
  await onboard(page);
  await expect(page.getByText('Hanzi Studio').first()).toBeVisible();
  for (const name of ['Path', 'Practice', 'Library', 'Stats', 'Settings']) {
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name }).click();
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  }
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Today' }).click();
  await expect(page.getByText('Reviews due')).toBeVisible();
});

test('G then P navigates to Path', async ({ page }) => {
  await onboard(page);
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  await page.keyboard.press('g');
  await page.keyboard.press('p');
  await expect(page).toHaveURL(/\/path$/);
});

test('styleguide renders every component (screenshot)', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('hs.dev', '1'));
  await page.goto('/dev/styleguide');
  await expect(page.getByRole('heading', { name: 'Styleguide' })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: 'screenshots/styleguide.png', fullPage: true });
});
