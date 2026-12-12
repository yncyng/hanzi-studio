import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { answerSentence, enableDev, writeChar } from './helpers';

const hsk1 = JSON.parse(readFileSync(new URL('../public/content/v1/hsk1.json', import.meta.url), 'utf8'));
const words = new Map<string, { simp: string; pinyin: string }>(hsk1.words.map((w: { id: string }) => [w.id, w]));
const chars = new Map(hsk1.characters.map((c: { id: string }) => [c.id, c]));

/** Backup files in the test folder: name → how many events of each type it holds. Empty if read mid-write: poll it. */
const readBackups = `(async () => {
  const dir = (await window.__hanzi.store.db.meta.get('backupDirHandle')).value;
  const out = {};
  for await (const [name, h] of dir.entries()) {
    if (!name.endsWith('.json.gz')) continue; // the browser's temporary file
    const text = await new Response((await h.getFile()).stream().pipeThrough(new DecompressionStream('gzip'))).text();
    out[name] = {};
    for (const l of text.trim().split('\\n').map((x) => JSON.parse(x)))
      if (l.kind === 'event') out[name][l.type] = (out[name][l.type] ?? 0) + 1;
  }
  return out;
})().catch(() => ({}))`;
type Backups = Record<string, Record<string, number>>;

test('onboarding → lesson 1 → a review session (ROADMAP M7)', async ({ page }) => {
  test.setTimeout(240_000);
  await page.clock.install({ time: new Date('2026-03-02T10:00:00+08:00') });
  await enableDev(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Welcome to Hanzi Studio' })).toBeVisible();
  await page.getByRole('button', { name: 'Start studying' }).click();

  await expect(page.getByText('Reviews due')).toBeVisible();
  // The browser's private folder stands in for the backup folder; the minute check writes today's first file.
  await page.evaluate(
    "navigator.storage.getDirectory().then((value) => window.__hanzi.store.db.meta.put({ key: 'backupDirHandle', value }))",
  );
  await page.clock.fastForward('01:05');
  await expect.poll(async () => Object.keys((await page.evaluate(readBackups)) as Backups).length).toBe(1);
  await page.screenshot({ path: 'screenshots/today.png' });
  await page.getByRole('button', { name: /Start: New lesson/ }).click();
  const lesson = hsk1.lessons[0];

  for (let i = 0; i < lesson.wordIds.length; i++) {
    await expect(page.getByText('Say it, then compare')).toBeVisible();
    if (i === 1) {
      await page.waitForTimeout(1500);
      await page.screenshot({ path: 'screenshots/lesson-intro.png' });
    }
    // 谢谢 repeats its character, which still gets one card.
    if (words.get(lesson.wordIds[i])!.simp === '谢谢') await expect(page.getByText(/strokes · radical/)).toHaveCount(1);
    await page.keyboard.down('Space');
    for (let r = 0; r < 5; r++) await page.keyboard.down('Space'); // a held key moves on only once
    await page.keyboard.up('Space');
  }
  for (const cid of lesson.newCharIds) {
    const ch = (chars.get(cid) as { char: string }).char;
    await expect(page.getByText(`Trace ${ch}`)).toBeVisible();
    await page.getByRole('button', { name: 'Trace it' }).click();
    await writeChar(page, ch);
    await expect(page.getByRole('button', { name: /^Next/ })).toBeVisible();
    await page.keyboard.press('Space');
  }
  if (lesson.grammarId) {
    await expect(page.getByText('Grammar', { exact: true })).toBeVisible();
    await page.keyboard.press('Space');
  }
  for (const wid of lesson.wordIds) {
    const w = words.get(wid)!;
    await expect(page.getByText('What does it mean?')).toBeVisible();
    await page.getByRole('button', { name: /Show answer/ }).click();
    await page.getByRole('button', { name: /Got it/ }).click();
    await expect(page.getByText('Type the pinyin with tone numbers')).toBeVisible();
    if (wid === lesson.wordIds[0]) {
      // Esc pauses from inside the pinyin field too, and the same question comes back empty.
      await page.getByLabel('Pinyin with tone numbers').pressSequentially('x');
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: /Start: New lesson/ }).click();
      await expect(page.getByLabel('Pinyin with tone numbers')).toHaveValue('');
    }
    await page.getByLabel('Pinyin with tone numbers').pressSequentially(w.pinyin.replace(/ /g, ''));
    await page.keyboard.press('Enter');
    await expect(page.getByRole('status').filter({ hasText: /Correct/ })).toBeVisible();
    if (wid === lesson.wordIds[2]) {
      // Pausing keeps the place: the next step, with the answers so far (checked by the review count below).
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: /Start: New lesson/ }).click();
      continue;
    }
    await page.keyboard.press('Space');
  }
  for (let k = 0; k < 4; k++) await answerSentence(page, hsk1.sentences);
  await expect(page.getByText(`Lesson ${lesson.index} complete`)).toBeVisible();
  await page.screenshot({ path: 'screenshots/lesson-complete.png' });
  // Finishing the lesson rewrites today's backup with the lesson in it.
  await expect
    .poll(async () => Object.values((await page.evaluate(readBackups)) as Backups)[0]?.['lesson.complete'])
    .toBe(1);
  await page.getByRole('button', { name: 'Back to Today' }).click();

  // Nine words reach the default limit of 8 a day, so Today offers no second lesson.
  await expect(page.getByRole('button', { name: /New lesson.*Done/ })).toBeDisabled();
  const firstReviews = await page.evaluate("window.__hanzi.store.db.events.where('type').equals('review').count()");
  expect(firstReviews).toBe(lesson.wordIds.length * 2);

  // Writing cards play the recording, not the computer voice.
  await page.goto('/session/writing');
  await expect(page.getByText('Write the character')).toBeVisible();
  const clip = page.waitForRequest(/\/audio\/cn\/w_\d+\.ogg$/);
  await page.getByRole('button', { name: 'Play audio' }).click();
  await clip;
  await page.goto('/');

  // Learning steps (10 min) come due: run a review session.
  await page.clock.fastForward('11:00');
  await page.reload();
  await page.getByRole('button', { name: /Start: Reviews/ }).click();
  let reviewed = 0;
  for (; reviewed < 80; reviewed++) {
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
    } else if (await page.getByText('Which word do you hear?').isVisible()) {
      await page.keyboard.press('1');
      await page.getByRole('button', { name: /Continue/ }).click();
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

  await expect(page.getByText(/All done for now|Short break/)).toBeVisible();
  // The break screen already backs up the session's reviews; a new study day gets its own file with the app still open.
  await expect.poll(async () => Object.values((await page.evaluate(readBackups)) as Backups)[0]?.review).toBe(total);
  await page.clock.fastForward('24:00:00');
  await expect.poll(async () => Object.keys((await page.evaluate(readBackups)) as Backups).length).toBe(2);

  // A missed card that comes straight back (nothing else is due) starts fresh.
  await page.keyboard.press('Escape');
  await page.evaluate(`(async () => {
    const s = window.__hanzi.store;
    const ids = Object.keys(s.state.cards);
    const keep = ids.find((id) => id.startsWith('reading:'));
    await s.append(...ids.filter((id) => id !== keep).map((cardId) => ({ type: 'card.suspend', payload: { cardId } })));
  })()`);
  await page.clock.fastForward(30 * 86_400_000);
  await page.reload();
  await page.getByRole('button', { name: /Start: Reviews/ }).click();
  const field = page.getByLabel('Pinyin with tone numbers');
  await field.pressSequentially('xx1');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: /I knew that/ })).toBeVisible();
  await page.clock.fastForward('11:00');
  await page.keyboard.press('Space');
  await expect(field).toHaveValue('');
  await expect(field).toBeFocused();
});
