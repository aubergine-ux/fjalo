import { expect, test } from '@playwright/test';
import { COURSES, typingExercise, loadBundle, onboard, solveSession } from './helpers';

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

    test('the first lesson never asks for typing', async () => {
      const first = Object.values(bundle.lessons)[0];
      const typed = first.exercises.filter(
        (e: any) => (e.type === 'translate' && e.input === 'type') || (e.type === 'listen_type' && e.input !== 'tiles') || e.type === 'speak',
      );
      expect(typed).toEqual([]);
    });

    test('missing diacritics are accepted and corrected', async ({ page }) => {
      const target = typingExercise(bundle);
      const text = bundle.sentences[target.item].text;
      const plain = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      await onboard(page, course);
      await page.goto(`./session?kind=lesson&id=${target.lesson}`);
      await solveSession(page, bundle, { stopAt: (e) => e.id === target.item && e.typed && !e.toEnglish });

      await page.getByTestId('answer-input').fill(plain);
      await page.getByTestId('check-button').click();
      await expect(page.getByTestId('feedback-correct')).toBeVisible();
      const changed = text.split(' ').find((w, i) => w !== plain.split(' ')[i])!;
      await expect(page.getByTestId('feedback-spelling')).toContainText(changed);
    });
  });
}
