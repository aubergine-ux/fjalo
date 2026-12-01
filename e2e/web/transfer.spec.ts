import { chromium, expect, test } from '@playwright/test';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { COURSES, loadBundle, onboard, solveSession } from './helpers';

const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0;

// One browser shows the transfer code; a second one "scans" it through a fake camera
// that plays a video made from a screenshot of the code.
test('progress moves to another device by QR code', async ({ page, baseURL }, testInfo) => {
  test.skip(testInfo.project.name !== 'chrome', 'needs a fake camera, which only Chromium offers');
  test.skip(!hasFfmpeg, 'needs ffmpeg to build the camera video');

  const course = COURSES[0];
  const bundle = loadBundle(course);
  await onboard(page, course);
  const firstSkill = Object.keys((bundle as any).skills)[0];
  await page.getByTestId(`node-${firstSkill}`).click();
  await page.getByTestId('skill-start').click();
  await page.getByTestId('tip-start').click();
  await solveSession(page, bundle);
  await page.getByTestId('complete-continue').click();
  await expect(page.getByTestId('streak-count')).toHaveAttribute('aria-label', '1 day streak');

  // Reach the transfer screen the way a learner does.
  await page.getByTestId('tab-profile').click();
  await page.getByTestId('open-settings').click();
  await page.getByTestId('settings-transfer').click();
  await page.getByTestId('transfer-send').click();
  const code = page.getByTestId('qr-code');
  await expect(code).toBeVisible();
  // Capture every code of the sequence as one camera frame each.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fjalo-qr-'));
  const video = path.join(dir, 'camera.y4m');
  const label = page.getByTestId('qr-part');
  const total = (await label.count()) ? Number(((await label.textContent()) ?? '').split(' ').pop()) : 1;
  for (let i = 1; i <= total; i++) {
    if (total > 1) await expect(label).toHaveText(`Code ${i} of ${total}`, { timeout: 15_000 });
    await code.screenshot({ path: path.join(dir, `code-${i}.png`) });
  }
  execFileSync('ffmpeg', [
    '-loglevel', 'error', '-y', '-framerate', '1', '-i', path.join(dir, 'code-%d.png'), '-r', '10',
    '-vf', 'scale=480:480:flags=neighbor,pad=640:480:80:0:white,tpad=stop_mode=clone:stop_duration=1', '-pix_fmt', 'yuv420p', video,
  ]);

  const receiver = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${video}`],
  });
  try {
    const context = await receiver.newContext({ baseURL, permissions: ['camera'] });
    const other = await context.newPage();
    await onboard(other, course);
    await expect(other.getByTestId('streak-count')).toHaveAttribute('aria-label', '0 day streak');

    other.on('dialog', (dialog) => dialog.accept());
    await other.goto('./transfer');
    await other.getByTestId('transfer-receive').click();
    await expect(other.getByTestId('transfer-done')).toBeVisible({ timeout: 30_000 });

    await other.goto('./');
    await expect(other.getByTestId('streak-count')).toHaveAttribute('aria-label', '1 day streak');
  } finally {
    await receiver.close();
  }
});
