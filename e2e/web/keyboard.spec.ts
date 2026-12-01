import { expect, test } from '@playwright/test';
import { COURSES, loadBundle, onboard } from './helpers';

test('a lesson can be played with the keyboard alone', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name.startsWith('mobile'), 'physical keyboards are a desktop feature');
  const course = COURSES[0];
  const bundle = loadBundle(course) as any;
  await onboard(page, course);
  const firstSkill = Object.keys(bundle.skills)[0];
  await page.getByTestId(`node-${firstSkill}`).click();
  await page.getByTestId('skill-start').click();
  await page.getByTestId('tip-start').click();

  // Match pairs with number keys: 1-5 are the left column, 6-9 and 0 the right.
  const left = await page.locator('[data-testid^="match-l-"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')!.slice(8)));
  const right = await page.locator('[data-testid^="match-r-"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')!.slice(8)));
  for (let i = 0; i < left.length; i++) {
    await page.keyboard.press(String(i + 1));
    await page.keyboard.press(String((left.length + right.indexOf(left[i]) + 1) % 10));
  }
  await expect(page.getByTestId(`match-l-${left[0]}`)).toBeHidden();

  // Multiple choice: a number picks, Enter checks, Enter continues.
  const exercise = page.locator('[data-testid^="ex:"]');
  const [, kind, id] = ((await exercise.getAttribute('data-testid')) ?? '').split(':');
  expect(['choice', 'listen_choose']).toContain(kind);
  const item = bundle.words[id];
  const labels = await page.locator('[data-testid^="option-"]').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
  const index = labels.findIndex((l) => l === item.en[0] || l === item.text);
  await page.keyboard.press(String(index + 1));
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('feedback-correct')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('feedback-correct')).toBeHidden();
});

test('diacritic shortcuts work while typing', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name.startsWith('mobile'), 'physical keyboards are a desktop feature');
  test.skip(!COURSES.includes('sq'), 'uses the Albanian course');
  await onboard(page, 'sq');
  await page.getByTestId('node-sq.sk.hello').click();
  await page.getByTestId('skill-start').click();
  await page.getByTestId('tip-start').click();
  for (let i = 0; i < 30; i++) {
    const exercise = page.locator('[data-testid^="ex:"]');
    await expect(exercise).toBeVisible();
    const kind = ((await exercise.getAttribute('data-testid')) ?? '').split(':')[1];
    const input = page.getByTestId('answer-input');
    if ((await input.count()) && !/English/.test((await page.getByTestId('instruction').textContent()) ?? '')) {
      await input.click();
      await page.keyboard.type('mire:dita c,aj');
      await expect(input).toHaveValue('mirëdita çaj');
      await page.getByTestId('key-ë').click();
      await expect(input).toHaveValue('mirëdita çajë');
      return;
    }
    if (kind === 'match') {
      const lefts = await page.locator('[data-testid^="match-l-"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')!.slice(8)));
      for (const pair of lefts) {
        await page.getByTestId(`match-l-${pair}`).click();
        await page.getByTestId(`match-r-${pair}`).click();
      }
      await expect(page.getByTestId(`match-l-${lefts[0]}`)).toBeHidden();
    } else {
      await page.keyboard.press('1');
      await page.keyboard.press('Enter');
      await page.keyboard.press('Enter');
    }
  }
  throw new Error('no typing exercise found');
});
