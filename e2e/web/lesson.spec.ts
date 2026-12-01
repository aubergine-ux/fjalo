import { expect, test } from '@playwright/test';
import { COURSES, loadBundle, onboard, solveSession } from './helpers';

for (const course of COURSES) {
  test.describe(`${course} course`, () => {
    const bundle = loadBundle(course);
    const firstSkill = Object.keys((bundle as any).skills)[0];

    test('a full lesson, including a retried mistake', async ({ page }) => {
      await onboard(page, course);
      await page.getByTestId(`node-${firstSkill}`).click();
      await page.getByTestId('skill-start').click();

      // The first lesson of a skill opens with its grammar tip.
      await expect(page.getByTestId('tip-card')).toBeVisible();
      await page.getByTestId('tip-start').click();

      const answered = await solveSession(page, bundle, { failOnce: true });
      expect(answered).toBeGreaterThanOrEqual(5);

      await expect(page.getByTestId('complete-screen')).toContainText('XP');
      await page.getByTestId('complete-continue').click();
      await expect(page).toHaveURL(/\/$/);
      await expect(page.getByTestId('streak-count')).toHaveAttribute('aria-label', '1 day streak');

      // Progress survives a reload.
      await page.reload();
      await expect(page.getByTestId('streak-count')).toHaveAttribute('aria-label', '1 day streak');
      await page.getByTestId('tab-words').click();
      await expect(page.getByTestId('words-screen')).toContainText(/[1-9]\d* of \d+ words learned/);
    });

    test('missing diacritics are accepted and corrected', async ({ page }) => {
      await onboard(page, course);
      await page.getByTestId(`node-${firstSkill}`).click();
      await page.getByTestId('skill-start').click();
      await page.getByTestId('tip-start').click();

      for (let i = 0; i < 40; i++) {
        const exercise = page.locator('[data-testid^="ex:"]');
        await expect(exercise).toBeVisible();
        const [, kind, id] = ((await exercise.getAttribute('data-testid')) ?? '').split(':');
        const item = (bundle.sentences[id] ?? bundle.words[id]) as { text: string } | undefined;
        const plain = item?.text.normalize('NFD').replace(/[̀-ͯ]/g, '');
        const instruction = (await page.getByTestId('instruction').textContent()) ?? '';
        const typed = (await page.getByTestId('answer-input').count()) > 0 && !/English/.test(instruction);
        if (typed && item && plain !== item.text) {
          await page.getByTestId('answer-input').fill(plain!);
          await page.getByTestId('check-button').click();
          await expect(page.getByTestId('feedback-correct')).toBeVisible();
          await expect(page.getByTestId('feedback-spelling')).toContainText(item.text.split(' ')[0]);
          return;
        }
        // Not a typing exercise with diacritics: solve one step and look at the next.
        await solveOne(page, kind);
      }
      throw new Error('no typing exercise with diacritics found in the first lesson');
    });
  });
}

async function solveOne(page: import('@playwright/test').Page, kind: string) {
  if (kind === 'match') {
    const lefts = await page.locator('[data-testid^="match-l-"]').evaluateAll((els) =>
      els.map((e) => e.getAttribute('data-testid')!.slice('match-l-'.length)),
    );
    for (const pair of lefts) {
      await page.getByTestId(`match-l-${pair}`).click();
      await page.getByTestId(`match-r-${pair}`).click();
    }
    await expect(page.getByTestId(`match-l-${lefts[0]}`)).toBeHidden();
    return;
  }
  if (kind === 'speak') {
    await page.getByTestId('speak-skip').click();
    return;
  }
  // Any answer moves the lesson on; a wrong one just returns later.
  if (await page.getByTestId('option-1').count()) await page.getByTestId('option-1').click();
  else if (await page.getByTestId('answer-input').count()) await page.getByTestId('answer-input').fill('x');
  else await page.locator('[data-testid^="tile-"]').first().click();
  await page.getByTestId('check-button').click();
  await page.getByTestId('continue-button').click();
}
