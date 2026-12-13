/** v1 release checks (ROADMAP M16): accessibility, offline install, the restore drill, and the browser budgets (SPEC §19). */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { onboard } from './helpers';

const dev = (page: Page) => page.addInitScript("localStorage.setItem('hs.dev', '1')");
const ready = (page: Page) => page.waitForFunction('!!window.__hanzi');

/** Lessons 1–12 known, lesson 13 finished with some reviews and practice: every table has rows. */
const seed = `(async () => {
  const { store, content } = window.__hanzi;
  const ls = content.lessons.slice(0, 13);
  await store.append(
    { type: 'items.markKnown', payload: { itemIds: ls.slice(0, 12).flatMap((l) => l.wordIds) } },
    ...ls.map((l) => ({ type: 'lesson.complete', payload: { lessonId: l.id } })),
    ...ls[12].wordIds.map((w, i) => ({ type: 'review', payload: {
      cardId: 'reading:' + w, rating: i % 3 ? 3 : 1, grader: 'auto', responseMs: 900, errorTags: [], tones: [[3, i % 3 ? 3 : 2]],
    } })),
    { type: 'practice.attempt', payload: { kind: 'sentence-bank', itemId: 's_000001', correct: false, errorTags: ['sentence'], responseMs: 1, wordIds: [ls[0].wordIds[0]] } },
  );
})()`;

for (const theme of ['light', 'dark'] as const)
  test(`no accessibility violations on any route (${theme} theme)`, async ({ page }) => {
    test.setTimeout(240_000);
    await dev(page);
    await page.goto('/welcome');
    await ready(page);
    if (theme === 'dark') {
      await page.evaluate(
        `window.__hanzi.store.append({ type: 'settings.change', payload: { key: 'theme', value: 'dark' } })`,
      );
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    }
    const found: string[] = [];
    const check = async (name: string) => {
      const { violations } = await new AxeBuilder({ page }).analyze();
      found.push(...violations.map((v) => `${name}: ${v.id} (${v.nodes.length}) ${v.nodes[0]!.html.slice(0, 160)}`));
    };
    await expect(page.getByRole('heading', { name: 'Welcome to Hanzi Studio' })).toBeVisible();
    await check('/welcome');
    await onboard(page);
    await ready(page);
    await page.evaluate(seed);
    const [lesson, word, char] = (await page.evaluate(`(() => {
    const { content } = window.__hanzi;
    return [content.lessons[13].id, content.lessons[0].wordIds[0], content.lessons[0].newCharIds[0]];
  })()`)) as string[];
    for (const path of [
      '/',
      '/path',
      '/practice',
      '/library',
      `/library/${word}`,
      '/stats',
      '/settings',
      '/licences',
      `/lesson/${lesson}`,
      '/session/reviews',
      '/session/writing',
      '/practice/sentences',
      '/practice/weak',
      '/practice/tones/single',
      '/practice/tones/pair',
      '/practice/zhuyin/symbol',
      '/practice/zhuyin/spell',
      '/practice/zhuyin/type',
      `/practice/write/${char}`,
    ]) {
      await page.goto(path);
      await ready(page);
      await page.waitForTimeout(500); // entry transitions
      await check(path);
      if (theme === 'dark' && ['/', `/lesson/${lesson}`, '/settings', '/practice/sentences'].includes(path))
        await page.screenshot({
          path: `screenshots/dark${path.split('/')[1] ? '-' + path.split('/')[1] : '-today'}.png`,
        });
    }
    expect(found).toEqual([]);
  });

test('once installed, the app works with the server and the network gone', async ({ page, context }) => {
  await dev(page);
  await onboard(page);
  // The service worker has stored every file it needs and controls the page.
  await page.evaluate('navigator.serviceWorker.ready');
  await page.waitForFunction('!!navigator.serviceWorker.controller');
  await context.setOffline(true);
  await page.goto('/path');
  await expect(page.getByRole('button', { name: /Hello.*Available/ })).toBeVisible();
  await page.getByRole('button', { name: /Hello.*Available/ }).click();
  await expect(page.getByText('Say it, then compare')).toBeVisible();
  await expect(page.locator('[data-writing-pad] svg path').first()).toBeAttached(); // stroke data
  expect(
    await page.evaluate("document.fonts.load('32px \"Noto Serif SC\"', '你').then((f) => f.length)"),
  ).toBeGreaterThan(0);
});

test('restore drill: the daily backup file rebuilds the same state in a fresh profile', async ({ page, browser }) => {
  await dev(page);
  await onboard(page);
  await page.evaluate(seed);
  // The browser's private folder stands in for the backup folder.
  await page.evaluate(
    "navigator.storage.getDirectory().then((value) => window.__hanzi.store.db.meta.put({ key: 'backupDirHandle', value }))",
  );
  await page.goto('/settings');
  await ready(page);
  await page.getByRole('button', { name: 'Back up now' }).click();
  await expect(page.getByText('Backup written.')).toBeVisible();
  const before = await page.evaluate('window.__hanzi.store.state');
  const file = (await page.evaluate(`(async () => {
    const dir = await navigator.storage.getDirectory();
    for await (const [name, h] of dir.entries())
      if (name.endsWith('.json.gz')) return { name, bytes: [...new Uint8Array(await (await h.getFile()).arrayBuffer())] };
  })()`)) as { name: string; bytes: number[] };

  const fresh = await (await browser.newContext()).newPage();
  await dev(fresh);
  await fresh.goto('/settings');
  await ready(fresh);
  await fresh
    .getByLabel('Backup file')
    .setInputFiles({ name: file.name, mimeType: 'application/gzip', buffer: Buffer.from(file.bytes) });
  await expect(fresh.getByText(/Imported \d+ new events/)).toBeVisible();
  expect(await fresh.evaluate('window.__hanzi.store.state')).toEqual(before);
  // And after a reload, from the saved tables rather than memory.
  await fresh.reload();
  await ready(fresh);
  expect(await fresh.evaluate('window.__hanzi.store.state')).toEqual(before);
  await fresh.context().close();
});

test('budgets: first load under 2 s; card transitions under 50 ms with the full deck', async ({ page }) => {
  test.setTimeout(120_000);
  await dev(page);
  await onboard(page);
  await page.evaluate(`(async () => {
    const { store, content } = window.__hanzi;
    // Every card exists; only the last lessons' 40 or so new meaning cards are due.
    const fresh = new Set(content.lessons.slice(-5).flatMap((l) => l.wordIds));
    const itemIds = [...content.words.keys()].filter((id) => !fresh.has(id));
    await store.append({ type: 'items.markKnown', payload: { itemIds } });
    await store.append(...content.lessons.map((l) => ({ type: 'lesson.complete', payload: { lessonId: l.id } })));
    await store.append(...Object.values(store.state.cards)
      .filter((c) => c.facet !== 'meaning')
      .map((c) => ({ type: 'card.suspend', payload: { cardId: c.id } })));
  })()`);
  await page.reload();
  await expect(page.getByText('Reviews due')).toBeVisible();
  const load = (await page.evaluate('performance.now()')) as number;

  // Press the keys in the page and time from grading a card until the next one has painted.
  await page.goto('/session/reviews');
  await expect(page.getByText('What does it mean?')).toBeVisible();
  const times = (await page.evaluate(`(async () => {
    const press = (key) => window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    const painted = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r)));
    const out = [];
    for (let i = 0; i < 20; i++) {
      press(' ');
      while (!document.querySelector('main').innerText.includes('Got it')) await painted();
      await new Promise((r) => setTimeout(r, 100)); // the save of the last answer, and the new key handlers
      const card = document.querySelector('main').innerText;
      const t0 = performance.now();
      press('1'); // Forgot, which unlocks nothing new
      while (document.querySelector('main').innerText === card) await new Promise((r) => setTimeout(r));
      await painted();
      out.push(performance.now() - t0);
      await new Promise((r) => setTimeout(r, 100));
    }
    return out;
  })()`)) as number[];
  const median = times.sort((a, b) => a - b)[Math.floor(times.length / 2)]!;
  console.log(
    `Today shown after ${Math.round(load)} ms, card transition median ${median.toFixed(1)} ms, worst ${times.at(-1)!.toFixed(1)} ms`,
  );
  expect(load).toBeLessThan(2000);
  expect(median).toBeLessThan(50);
});
