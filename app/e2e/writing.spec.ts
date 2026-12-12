import { expect, test } from '@playwright/test';
import { enableDev, writeChar } from './helpers';

test('writing 人: clean strokes grade Good; a wrong stroke grades Hard or Again (ROADMAP M8)', async ({ page }) => {
  await enableDev(page);
  await page.goto('/dev/styleguide');
  const result = page.getByTestId('write-result');
  await result.scrollIntoViewIfNeeded();
  await writeChar(page, '人');
  await expect(result).toHaveText(/mistakes 0 · hint false · rating 3/);

  await page.getByRole('button', { name: 'Reset' }).click();
  await writeChar(page, '人', { wrongFirst: true });
  await expect(result).toHaveText(/mistakes [1-9].*rating [12]/);
});

test('the writing pad blocks the pen context menu and logs the pointer type', async ({ page }) => {
  await enableDev(page);
  await page.goto('/dev/styleguide');
  const pad = page.locator('[data-writing-pad]').last();
  await pad.scrollIntoViewIfNeeded();
  const prevented = await pad.evaluate((el) => {
    const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    el.dispatchEvent(ev);
    return ev.defaultPrevented;
  });
  expect(prevented).toBe(true);
  expect(await pad.evaluate((el) => getComputedStyle(el).touchAction)).toBe('none');
  await pad.dispatchEvent('pointerdown', { pointerType: 'pen', buttons: 1 });
  expect(await page.evaluate(() => sessionStorage.getItem('hs.pointerType'))).toBe('pen');
});
