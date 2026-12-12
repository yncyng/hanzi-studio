import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { answerSentence, enableDev } from './helpers';

const hsk1 = JSON.parse(readFileSync(new URL('../public/content/v1/hsk1.json', import.meta.url), 'utf8'));

type State = { cards: Record<string, unknown>; weakItems: Record<string, { reasons: string[] }> };
const readState = `(window.__hanzi.store.state)`;

test('a wrong sentence answer marks its words weak and leaves FSRS cards unchanged (ROADMAP M9)', async ({ page }) => {
  await enableDev(page);
  await page.goto('/');
  // Onboard with lessons 1–3 marked known, so there are cards and recent sentences.
  for (const name of ['1. Hello', '2. People', '3. This and that']) await page.getByLabel(new RegExp(name)).check();
  await page.getByRole('button', { name: 'Start studying' }).click();
  await page.getByRole('navigation', { name: 'Main' }).waitFor();
  const cardsBefore = ((await page.evaluate(readState)) as State).cards;

  await page.goto('/practice/sentences');
  // Answer until a word-bank exercise comes up, then answer it in the wrong order.
  for (let k = 0; k < 10; k++) {
    await page
      .getByText(/Build the sentence|Fill the blank|Translate into English/)
      .first()
      .waitFor();
    if (await page.getByText('Build the sentence').isVisible()) {
      await answerSentence(page, hsk1.sentences, { wrong: true });
      break;
    }
    await answerSentence(page, hsk1.sentences);
  }
  const state = (await page.evaluate(readState)) as State;
  const weak = Object.values(state.weakItems).filter((w) => w.reasons.includes('sentence'));
  expect(weak.length).toBeGreaterThan(0);
  expect(state.cards).toEqual(cardsBefore);

  // Esc leaves from inside the translation box too.
  const box = page.getByLabel('Your translation');
  for (let k = 0; k < 3 && !(await box.isVisible()); k++) await answerSentence(page, hsk1.sentences);
  await box.press('Escape');
  await expect(page.getByText('Reviews due')).toBeVisible();
});
