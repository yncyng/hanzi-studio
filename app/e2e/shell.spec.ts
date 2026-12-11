import { expect, test } from '@playwright/test';

test('app shell renders on the pinned port', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Hanzi Studio').first()).toBeVisible();
});
