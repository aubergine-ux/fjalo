import { expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

interface Item {
  id: string;
  text: string;
  en: string | string[];
}

interface Bundle {
  words: Record<string, Item>;
  sentences: Record<string, Item>;
  lessons: Record<string, { exercises: any[] }>;
}

/** Courses that were built into the app. */
export const COURSES = (['sq', 'sk'] as const).filter((c) =>
  fs.existsSync(path.resolve(__dirname, `../../src/content/generated/${c}.json`)),
);

export function loadBundle(course: 'sq' | 'sk'): Bundle {
  const file = path.resolve(__dirname, `../../src/content/generated/${course}.json`);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/**
 * A lesson with an exercise where the learner types a target-language sentence
 * that contains diacritics. Earlier lessons of a course are tap-only.
 */
export function typingExercise(bundle: Bundle): { lesson: string; item: string } {
  for (const [lesson, l] of Object.entries(bundle.lessons)) {
    for (const e of l.exercises) {
      const text = bundle.sentences[e.item]?.text ?? '';
      const typed = e.type === 'translate' && e.input === 'type' && e.direction === 'to-target';
      if (typed && text.normalize('NFD') !== text.normalize('NFC')) return { lesson, item: e.item };
    }
  }
  throw new Error('no typing exercise with diacritics');
}

const strip = (s: string) => s.replace(/^[.,!?;:"“”„()…–—]+|[.,!?;:"“”„()…–—]+$/g, '');

export async function onboard(page: Page, course: 'sq' | 'sk'): Promise<void> {
  await page.goto('./');
  await page.getByTestId('onboarding-start').click();
  await page.getByTestId(`course-${course}`).click();
  await page.getByTestId('onboarding-next').click();
  await page.getByTestId('goal-casual').click();
  await page.getByTestId('onboarding-done').click();
  if (course === 'sq') await page.getByTestId('dialect-save').click();
  await expect(page.getByTestId('learn-screen')).toBeVisible();
}

/** Clicks word tiles in the order of the given sentence. */
async function tapTiles(page: Page, sentence: string, lowerFirst: boolean): Promise<void> {
  const words = sentence.split(/\s+/).map(strip).filter(Boolean);
  for (let i = 0; i < words.length; i++) {
    const exact = page.getByTestId(`tile-${words[i]}`).first();
    if (i === 0 && lowerFirst && !(await exact.count())) {
      await page.getByTestId(`tile-${words[i].toLowerCase()}`).first().click();
    } else {
      await exact.click();
    }
  }
}

export interface SolveOptions {
  /** Stop, without answering, at the first exercise for which this returns true. */
  stopAt?: (exercise: { kind: string; id: string; typed: boolean; toEnglish: boolean }) => boolean;
  /** Answer the first exercise of this kind wrongly once, to exercise the retry queue. */
  failOnce?: boolean;
}

/**
 * Plays the current session to the end by reading each exercise's id from the page
 * and answering from the course data. Returns how many exercises were answered.
 */
export async function solveSession(page: Page, bundle: Bundle, options: SolveOptions = {}): Promise<number> {
  let answered = 0;
  let failed = !options.failOnce;
  for (let guard = 0; guard < 60; guard++) {
    const exercise = page.locator('[data-testid^="ex:"]');
    const complete = page.getByTestId('complete-screen');
    await expect(exercise.or(complete).first()).toBeVisible();
    if (await complete.isVisible()) return answered;

    const [, kind, id] = ((await exercise.getAttribute('data-testid')) ?? '').split(':');
    const item = bundle.sentences[id] ?? bundle.words[id];
    const english = item ? (Array.isArray(item.en) ? item.en[0] : item.en) : '';

    if (kind === 'match') {
      const lefts = await page.locator('[data-testid^="match-l-"]').evaluateAll((els) =>
        els.map((e) => e.getAttribute('data-testid')!.slice('match-l-'.length)),
      );
      for (const pair of lefts) {
        await page.getByTestId(`match-l-${pair}`).click();
        await page.getByTestId(`match-r-${pair}`).click();
      }
      // The lesson moves on by itself once every pair is matched.
      await expect(page.getByTestId(`match-l-${lefts[0]}`)).toBeHidden();
      answered++;
      continue;
    }

    const instruction = (await page.getByTestId('instruction').textContent()) ?? '';
    // Tile exercises share one instruction, so the direction is read from the prompt's language.
    const promptText = (await page.getByTestId('prompt-text').count()) ? ((await page.getByTestId('prompt-text').textContent()) ?? '') : '';
    const toEnglish = /English|meaning|hear\?/.test(instruction) || (/Translate this/.test(instruction) && !!item && promptText === item.text);
    const hasInput = (await page.getByTestId('answer-input').count()) > 0;
    const hasTiles = (await page.locator('[data-testid^="tile-"]').count()) > 0;
    const hasOptions = (await page.getByTestId('option-1').count()) > 0;

    if (kind === 'speak') {
      await page.getByTestId('speak-skip').click();
      continue;
    }
    if (options.stopAt?.({ kind, id, typed: hasInput, toEnglish })) return answered;

    if (hasOptions) {
      const spec = bundle.lessons && Object.values(bundle.lessons).flatMap((l) => l.exercises).find(
        (e) => e.item === id && (e.type === 'fill_blank' || e.type === 'choose_ending'),
      );
      const right =
        kind === 'fill_blank' ? spec.blank : toEnglish ? english : item.text;
      const options = page.locator('[data-testid^="option-"]');
      const count = await options.count();
      let rightIndex = 0;
      for (let i = 0; i < count; i++) {
        const label = (await options.nth(i).getAttribute('aria-label')) ?? '';
        if (kind === 'fill_blank' ? label === right : label === english || label === item.text) rightIndex = i;
      }
      if (!failed) {
        failed = true;
        await options.nth(rightIndex === 0 ? 1 : 0).click();
        await page.getByTestId('check-button').click();
        await expect(page.getByTestId('feedback-wrong')).toBeVisible();
        await page.getByTestId('continue-button').click();
        continue;
      }
      await options.nth(rightIndex).click();
    } else if (hasInput) {
      await page.getByTestId('answer-input').fill(toEnglish ? english : kind === 'fill_blank' ? '' : item.text);
    } else if (hasTiles) {
      await tapTiles(page, toEnglish ? english : item.text, true);
    }

    await page.getByTestId('check-button').click();
    await expect(page.getByTestId('feedback-correct')).toBeVisible();
    await page.getByTestId('continue-button').click();
    answered++;
  }
  throw new Error('session did not finish');
}
