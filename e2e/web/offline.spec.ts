import { expect, test } from '@playwright/test';
import { COURSES, loadBundle, onboard, solveSession } from './helpers';

test('works offline after the first visit', async ({ page, context }) => {
  const course = COURSES[0];
  const bundle = loadBundle(course);
  await onboard(page, course);

  // The service worker finishes caching the app, the course and its audio.
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise<void>((resolve) => navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true }));
    }
    return registration.scope;
  });

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByTestId('learn-screen')).toBeVisible();

  const failed: string[] = [];
  page.on('requestfailed', (r) => failed.push(r.url()));

  const firstSkill = Object.keys((bundle as any).skills)[0];
  await page.getByTestId(`node-${firstSkill}`).click();
  await page.getByTestId('skill-start').click();
  await page.getByTestId('tip-start').click();
  await solveSession(page, bundle);
  await expect(page.getByTestId('complete-screen')).toBeVisible();
  expect(failed).toEqual([]);
});

test('has a manifest, icons and share preview tags', async ({ page, request }) => {
  await page.goto('./');
  await expect(page).toHaveTitle(/Fjalo/);
  const manifestHref = await page.locator('link[rel="manifest"]').getAttribute('href');
  const manifest = await (await request.get(manifestHref!)).json();
  expect(manifest.display).toBe('standalone');
  expect(manifest.icons.length).toBeGreaterThanOrEqual(2);
  for (const icon of manifest.icons) expect((await request.get(icon.src)).ok()).toBe(true);
  const og = await page.locator('meta[property="og:image"]').getAttribute('content');
  expect((await request.get(og!)).ok()).toBe(true);
});
