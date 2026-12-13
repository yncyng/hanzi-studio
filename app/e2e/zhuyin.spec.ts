import { expect, test, type Page } from '@playwright/test';
import { onboard } from './helpers';

/** The zhuyin of the item on screen, typed with physical keys; the tone key comes last. */
const CODES = Object.fromEntries(
  [...'ㄅㄉˇˋㄓˊ˙ㄚㄞㄢ']
    .map((g, i) => [g, `Digit${(i + 1) % 10}`])
    .concat(
      [...'ㄆㄊㄍㄐㄔㄗㄧㄛㄟㄣ'].map((g, i) => [g, `Key${'QWERTYUIOP'[i]}`]),
      [...'ㄇㄋㄎㄑㄕㄘㄨㄜㄠ'].map((g, i) => [g, `Key${'ASDFGHJKL'[i]}`]),
      [...'ㄈㄌㄏㄒㄖㄙㄩ'].map((g, i) => [g, `Key${'ZXCVBNM'[i]}`]),
      [
        ['ㄦ', 'Minus'],
        ['ㄤ', 'Semicolon'],
        ['ㄝ', 'Comma'],
        ['ㄡ', 'Period'],
        ['ㄥ', 'Slash'],
      ],
    ),
);

async function type(page: Page, zhuyin: string) {
  for (const syl of zhuyin.split(' ')) {
    const tone = [...syl].find((g) => 'ˊˇˋ˙'.includes(g));
    for (const g of [...syl].filter((x) => x !== tone)) await page.keyboard.press(CODES[g]!);
    await page.keyboard.press(tone ? CODES[tone]! : 'Space');
  }
}

test('the zhuyin module: unlocks after HSK 1, drills, types by key code and completes (ROADMAP M15)', async ({
  page,
}) => {
  await page.addInitScript("localStorage.setItem('hs.dev', '1')");
  await onboard(page);
  await page.goto('/practice');
  await expect(page.getByText('Optional. Unlocks after HSK 1.')).toBeVisible();

  await page.evaluate(`(async () => {
    const { store, content } = window.__hanzi;
    const ls = content.lessons.filter((l) => l.stage === 1);
    await store.append(...ls.map((l) => ({ type: 'lesson.complete', payload: { lessonId: l.id } })));
  })()`);
  await expect(page.getByText('0 of 37 symbols mastered')).toBeVisible();

  await page.getByRole('button', { name: 'Hear symbols' }).click();
  await expect(page.getByText(/Which (symbol|tone mark) do you hear/)).toBeVisible();
  await page.screenshot({ path: 'screenshots/zhuyin-symbol.png' });
  await page.keyboard.press('1');
  await page.getByRole('button', { name: /Continue/ }).click();

  await page.goto('/practice/zhuyin/spell');
  await expect(page.getByText('Spell it in zhuyin')).toBeVisible();
  await page.getByRole('button', { name: /^key 1 / }).click();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: /Continue/ }).waitFor();
  await page.screenshot({ path: 'screenshots/zhuyin-spell.png' });

  await page.goto('/practice/zhuyin/type');
  for (let i = 0; i < 3; i++) {
    await expect(page.getByText('Type it on the 大千 keyboard')).toBeVisible();
    const simp = (await page.locator('main [lang="zh-CN"]').first().innerText()).trim();
    const meaning = (await page.locator('main [lang="zh-CN"] ~ *, main div.text-ink-700').allInnerTexts()).map((t) =>
      t.trim(),
    );
    const zhuyin = (await page.evaluate(
      ([s, m]) =>
        [
          ...(
            window as never as {
              __hanzi: { content: { words: Map<string, { simp: string; zhuyin: string; meanings: string[] }> } };
            }
          ).__hanzi.content.words.values(),
        ].find((w) => w.simp === s && (m as string[]).includes(w.meanings[0]!))!.zhuyin,
      [simp, meaning] as const,
    )) as string;
    await type(page, zhuyin);
    if (i === 0) await page.screenshot({ path: 'screenshots/zhuyin-type.png' });
    await page.keyboard.press('Enter');
    await expect(page.getByRole('status').filter({ hasText: 'Correct' })).toBeVisible();
    await page.keyboard.press('Space'); // continues, and does not type a first tone into the next word
    await expect(page.getByRole('status')).toBeHidden();
    await expect(page.getByLabel('Your answer')).toHaveText('');
  }

  // Ten right answers for every symbol complete the module; nothing here is a review.
  await page.evaluate(`(async () => {
    const symbols = [...'ㄅㄆㄇㄈㄉㄊㄋㄌㄍㄎㄏㄐㄑㄒㄓㄔㄕㄖㄗㄘㄙㄧㄨㄩㄚㄛㄜㄝㄞㄟㄠㄡㄢㄣㄤㄥㄦ'].map((g) => [g, true]);
    const payload = { kind: 'zhuyin-symbol', itemId: 'y_000001', correct: true, errorTags: [], responseMs: 0, symbols };
    await window.__hanzi.store.append(...Array(10).fill({ type: 'practice.attempt', payload }));
  })()`);
  await page.goto('/practice');
  await expect(page.getByText('Module complete: all 37 symbols mastered.')).toBeVisible();
  await page.screenshot({ path: 'screenshots/practice.png' });
  expect(await page.evaluate("window.__hanzi.store.db.events.where('type').equals('review').count()")).toBe(0);
});
