import { expect, test } from '@playwright/test';
import { enableDev, onboard } from './helpers';

test('library search finds 妈 for ma1, ma, mother and ㄇㄚ (ROADMAP M12)', async ({ page }) => {
  await enableDev(page);
  await onboard(page);
  await page.goto('/library');
  for (const q of ['ma1', 'ma', 'mother', 'ㄇㄚ']) {
    await page.getByLabel('Search the library').fill(q);
    await expect(page.getByRole('link', { name: '妈', exact: true })).toBeVisible();
  }
  await page.getByRole('link', { name: '妈', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: '妈' })).toBeVisible();
  await expect(page.getByText('Cards', { exact: true })).toBeVisible();
});

test('a seeded 30-day history displays correctly in Stats (ROADMAP M12)', async ({ page }) => {
  await enableDev(page);
  await onboard(page);
  await page.evaluate(async () => {
    const h = (
      window as unknown as {
        __hanzi: {
          store: { db: { events: { bulkAdd(e: unknown[]): Promise<unknown> } }; rebuild(): Promise<void> };
          content: { lessons: { id: string; wordIds: string[] }[] };
        };
      }
    ).__hanzi;
    const DAY = 86_400_000;
    const tz = -new Date().getTimezoneOffset();
    const noon = new Date(Date.now() - 4 * 3_600_000); // the study day starts at 04:00
    noon.setHours(12, 0, 0, 0);
    const start = noon.getTime() - 29 * DAY;
    const events: unknown[] = [];
    let n = 0;
    const ev = (ts: number, type: string, payload: unknown) =>
      events.push({
        id: `seed-${String(n++).padStart(6, '0')}`,
        ts: ts + n,
        tzOffsetMin: tz,
        deviceId: 'seed',
        contentVersion: 1,
        type,
        payload,
      });
    const words = h.content.lessons[0]!.wordIds;
    ev(start, 'lesson.complete', { lessonId: h.content.lessons[0]!.id });
    for (let d = 0; d < 30; d++) {
      const t = start + d * DAY;
      ev(t + 1000, 'activity.tick', { activeMs: 45 * 60_000 });
      for (const [i, w] of words.entries())
        ev(t + 2000 + i, 'review', {
          cardId: `meaning:${w}`,
          rating: (d + i) % 10 === 0 ? 1 : 3,
          grader: 'self',
          responseMs: 3000,
          errorTags: [],
        });
    }
    await h.store.db.events.bulkAdd(events);
    await h.store.rebuild();
  });
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Stats' }).click();
  await expect(page.getByRole('heading', { name: 'Stats', level: 1 })).toBeVisible();
  await expect(page.locator('div.text-2xl', { hasText: /^30 days$/ })).toBeVisible(); // streak
  await expect(page.getByText(/^9 \/ \d+$/)).toBeVisible(); // words learned (lesson 1 has 9 words)
  // The active-minutes table shows 45 for every seeded day.
  await page.getByText('Active minutes per day').locator('..').getByText('Table view').click();
  const cells = page.getByText('Active minutes per day').locator('..').locator('td:nth-child(2)');
  expect((await cells.allInnerTexts()).filter((t) => t === '45').length).toBe(30);
  await page.screenshot({ path: 'screenshots/stats.png', fullPage: true });
});
