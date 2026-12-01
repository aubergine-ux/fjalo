import { expect, test, type Page } from '@playwright/test';
import { COURSES } from './helpers';

async function onboardGheg(page: Page) {
  await page.goto('./');
  await page.getByTestId('onboarding-start').click();
  await page.getByTestId('course-sq').click();
  await page.getByTestId('onboarding-next').click();
  await page.getByTestId('goal-casual').click();
  await page.getByTestId('onboarding-done').click();
  await expect(page.getByTestId('dialect-screen')).toContainText('Both are understood across Albania');
  await page.getByTestId('dialect-gheg').click();
  await page.getByTestId('dialect-save').click();
  await expect(page.getByTestId('learn-screen')).toBeVisible();
}

test.describe('Gheg course', () => {
  test.skip(!COURSES.includes('sq'), 'needs the Albanian course');

  test('teaches the pattern, shows Gheg forms and still accepts the standard answer', async ({ page }) => {
    await onboardGheg(page);
    await expect(page.getByTestId('course-switch')).toContainText('Beta');

    // A lesson whose sentences differ between the dialects ("Si je?" / "Qysh je?").
    await page.goto('./session?kind=lesson&id=sq.l.how-1');
    await expect(page.getByTestId('tip-card')).toContainText('qysh');
    await page.getByTestId('tip-start').click();

    let sawGhegForm = false;
    let standardAccepted = false;
    for (let i = 0; i < 40 && !(sawGhegForm && standardAccepted); i++) {
      const exercise = page.locator('[data-testid^="ex:"]');
      const complete = page.getByTestId('complete-screen');
      await expect(exercise.or(complete).first()).toBeVisible();
      if (await complete.isVisible()) break;
      const [, kind, id] = ((await exercise.getAttribute('data-testid')) ?? '').split(':');

      if (kind === 'match') {
        const lefts = await page.locator('[data-testid^="match-l-"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')!.slice(8)));
        for (const pair of lefts) {
          await page.getByTestId(`match-l-${pair}`).click();
          await page.getByTestId(`match-r-${pair}`).click();
        }
        await expect(page.getByTestId(`match-l-${lefts[0]}`)).toBeHidden();
        continue;
      }
      if (kind === 'speak') {
        await page.getByTestId('speak-skip').click();
        continue;
      }

      const text = (await exercise.textContent()) ?? '';
      if (/[Qq]ysh/.test(text)) sawGhegForm = true;
      // Gheg items have no recording yet, so they must never offer standard audio.
      if (id === 'sq.s.greet-020') await expect(exercise.getByTestId('audio-play')).toHaveCount(0);

      const instruction = (await page.getByTestId('instruction').textContent()) ?? '';
      const input = page.getByTestId('answer-input');
      if (id === 'sq.s.greet-020' && (await input.count()) && /Albanian/.test(instruction)) {
        await input.fill('Si je?');
        await page.getByTestId('check-button').click();
        await expect(page.getByTestId('feedback-correct')).toContainText('You used the standard form');
        await expect(page.getByTestId('feedback-correct')).toContainText('Qysh je?');
        standardAccepted = true;
        await page.getByTestId('continue-button').click();
        continue;
      }

      if (await page.getByTestId('option-1').count()) await page.getByTestId('option-1').click();
      else if (await input.count()) await input.fill('x');
      else await page.locator('[data-testid^="tile-"]').first().click();
      await page.getByTestId('check-button').click();
      await page.getByTestId('continue-button').click();
    }
    expect(sawGhegForm).toBe(true);
  });

  test('switching dialect keeps progress and shows the right optional unit', async ({ page }) => {
    await onboardGheg(page);
    await expect(page.getByTestId('learn-screen')).toContainText('Understanding Standard Albanian');
    await expect(page.getByTestId('learn-screen')).not.toContainText('Understanding northern speech');

    await page.getByTestId('tab-profile').click();
    await page.getByTestId('open-settings').click();
    await page.getByTestId('settings-dialect').click();
    await page.getByTestId('dialect-standard').click();
    await page.getByTestId('dialect-save').click();
    await page.getByTestId('settings-back').click();
    await page.getByTestId('tab-learn').click();
    await expect(page.getByTestId('learn-screen')).toContainText('Understanding northern speech');
    await expect(page.getByTestId('course-switch')).not.toContainText('Beta');
  });
});
