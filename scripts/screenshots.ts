/**
 * Takes the screenshots used in the README and the store listings from the web build.
 *
 *   npm run web:build && npm run screenshots
 *
 * The app is loaded with sample progress (imported through the normal backup import),
 * then captured in phone, tablet and desktop sizes, in light and dark mode.
 */
import { chromium, type Browser, type Page } from '@playwright/test';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '..');
const PORT = 4188;
const URL = `http://localhost:${PORT}/`;
const DAY = 86400000;

interface Target {
  name: string;
  width: number;
  height: number;
  scale: number;
  out: string;
  themes: ('light' | 'dark')[];
  shots: string[];
}

const PHONE_SHOTS = ['path', 'lesson', 'tip', 'feedback', 'ending', 'words', 'profile'];
const TARGETS: Target[] = [
  { name: 'readme-phone', width: 390, height: 844, scale: 2, out: 'docs/images', themes: ['light', 'dark'], shots: PHONE_SHOTS },
  { name: 'readme-desktop', width: 1360, height: 850, scale: 1.5, out: 'docs/images', themes: ['light', 'dark'], shots: ['path', 'lesson'] },
  { name: 'phone', width: 360, height: 780, scale: 3, out: 'store/android/en-US/images/phoneScreenshots', themes: ['light'], shots: PHONE_SHOTS },
  { name: 'tablet', width: 800, height: 1280, scale: 1.5, out: 'store/android/en-US/images/sevenInchScreenshots', themes: ['light'], shots: ['path', 'lesson', 'tip'] },
  { name: 'iphone-6.7', width: 430, height: 932, scale: 3, out: 'store/ios/en-US/screenshots', themes: ['light'], shots: PHONE_SHOTS },
  { name: 'ipad-12.9', width: 1024, height: 1366, scale: 2, out: 'store/ios/en-US/screenshots', themes: ['light'], shots: ['path', 'lesson', 'tip'] },
];

function sampleBackup(course: 'sq' | 'sk') {
  const bundle = JSON.parse(fs.readFileSync(path.join(ROOT, `src/content/generated/${course}.json`), 'utf8'));
  const now = Date.now();
  const today = new Date();
  const dayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const unit1 = bundle.units[0];
  const doneLessons: string[] = unit1.skills.flatMap((s: string) => bundle.skills[s].lessons);
  const unit2Skill = bundle.skills[bundle.units[1].skills[0]];
  doneLessons.push(`checkpoint:${unit1.id}`, unit2Skill.lessons[0]);

  const wordIds = new Set<string>();
  for (const id of doneLessons) {
    for (const e of bundle.lessons[id]?.exercises ?? []) {
      if (e.type === 'match') e.words.forEach((w: string) => wordIds.add(w));
      else if (bundle.words[e.item]) wordIds.add(e.item);
      else (bundle.sentences[e.item]?.words ?? []).forEach((w: string) => wordIds.add(w));
    }
  }
  const cards = [...wordIds].map((key, i) => {
    const strong = i % 5;
    const stability = [1.2, 3.1, 8.5, 19, 42][strong];
    return {
      key, course, due: now + (strong === 0 ? -2 : strong) * DAY, stability, difficulty: [7.9, 6.2, 5.1, 4.4, 3.2][strong],
      elapsedDays: 1, scheduledDays: Math.round(stability), learningSteps: 0, reps: 3 + strong, lapses: strong === 0 ? 2 : 0,
      state: 2, lastReview: now - (strong === 0 ? 5 : 1) * DAY,
    };
  });
  return {
    format: 'fjalo-backup', version: 1, exportedAt: new Date().toISOString(),
    kv: {
      settings: JSON.stringify({ onboarded: true, course, coursesStarted: [course], dialect: 'standard', dialectChosen: true }),
      streak: JSON.stringify({ streak: 12, longest: 12, lastActiveDay: dayKey, freezes: 1, frozenDays: [], todayXp: 15, totalXp: 485, goalXp: 20 }),
      stats: JSON.stringify({ lessonsDone: doneLessons.length + 9, perfectLessons: 6, unitsDone: [unit1.id] }),
      achievements: JSON.stringify(['first_lesson', 'ten_lessons', 'streak_3', 'streak_7', 'words_50', 'perfect_5', 'first_unit']),
    },
    cards,
    lessons: doneLessons.map((id, i) => ({ id, course, done: 1, best: 0.9, lastAt: now - (doneLessons.length - i) * 3600000 })),
  };
}

async function seed(page: Page, course: 'sq' | 'sk') {
  const file = path.join(os.tmpdir(), `fjalo-sample-${course}.json`);
  fs.writeFileSync(file, JSON.stringify(sampleBackup(course)));
  await page.goto(`${URL}settings`);
  page.once('dialog', (d) => d.accept());
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('settings-import').click();
  await (await chooser).setFiles(file);
  await page.waitForEvent('dialog').then((d) => d.accept());
  await page.goto(URL);
  await page.getByTestId('learn-screen').waitFor();
}

/** Opens a lesson and stops at the first exercise of the wanted kind. */
async function openExercise(page: Page, lesson: string, want: (kind: string) => Promise<boolean>) {
  await page.goto(`${URL}session?kind=lesson&id=${lesson}`);
  for (let i = 0; i < 40; i++) {
    const ex = page.locator('[data-testid^="ex:"]');
    await ex.waitFor();
    const kind = ((await ex.getAttribute('data-testid')) ?? '').split(':')[1];
    if (await want(kind)) return;
    if (kind === 'match') {
      const lefts = await page.locator('[data-testid^="match-l-"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')!.slice(8)));
      for (const p of lefts) {
        await page.getByTestId(`match-l-${p}`).click();
        await page.getByTestId(`match-r-${p}`).click();
      }
      await page.getByTestId(`match-l-${lefts[0]}`).waitFor({ state: 'hidden' });
      continue;
    }
    if (kind === 'speak') {
      await page.getByTestId('speak-skip').click();
      continue;
    }
    if (await page.getByTestId('option-1').count()) await page.getByTestId('option-1').click();
    else if (await page.getByTestId('answer-input').count()) await page.getByTestId('answer-input').fill('x');
    else await page.locator('[data-testid^="tile-"]').first().click();
    await page.getByTestId('check-button').click();
    await page.getByTestId('continue-button').click();
  }
  throw new Error(`no matching exercise in ${lesson}`);
}

async function capture(browser: Browser, target: Target, theme: 'light' | 'dark') {
  const context = await browser.newContext({
    viewport: { width: target.width, height: target.height },
    deviceScaleFactor: target.scale,
    colorScheme: theme,
    isMobile: target.width < 700,
    hasTouch: target.width < 700,
  });
  const page = await context.newPage();
  const dir = path.join(ROOT, target.out);
  fs.mkdirSync(dir, { recursive: true });
  const shot = async (name: string) => {
    await page.waitForTimeout(500);
    const suffix = target.themes.length > 1 ? `-${theme}` : '';
    await page.screenshot({ path: path.join(dir, `${target.name}-${name}${suffix}.png`) });
  };

  await seed(page, 'sk');
  if (target.shots.includes('path')) await shot('path');

  if (target.shots.includes('lesson')) {
    await openExercise(page, 'sk.l.how-1', async (kind) => kind === 'translate' && (await page.locator('[data-testid^="tile-"]').count()) > 0);
    const tiles = page.locator('[data-testid^="tile-"]');
    await tiles.nth(0).click();
    await tiles.nth(2).click();
    await shot('lesson');
  }
  if (target.shots.includes('tip')) {
    await page.goto(`${URL}tip/sk.g.dobry`);
    await page.getByTestId('tip-card').waitFor();
    await shot('tip');
  }
  if (target.shots.includes('ending')) {
    await openExercise(page, 'sk.l.from-1', async (kind) => kind === 'fill_blank');
    await shot('ending');
  }
  if (target.shots.includes('feedback')) {
    await openExercise(page, 'sk.l.from-1', async (kind) => kind === 'fill_blank');
    const options = page.locator('[data-testid^="option-"]');
    for (let i = 0; i < (await options.count()); i++) {
      if ((await options.nth(i).getAttribute('aria-label')) === 'Slovensko') await options.nth(i).click();
    }
    await page.getByTestId('check-button').click();
    await page.getByTestId('feedback-wrong').waitFor();
    await shot('feedback');
  }
  if (target.shots.includes('words')) {
    await page.goto(URL);
    await page.getByTestId('tab-words').click();
    await shot('words');
  }
  if (target.shots.includes('profile')) {
    await page.goto(URL);
    await page.getByTestId('tab-profile').click();
    await shot('profile');
  }
  await context.close();
}

/** Records a short lesson clip in a phone-sized window and turns it into the README's hero GIF. */
async function hero(browser: Browser) {
  const videoDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fjalo-hero-'));
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    colorScheme: 'light',
    isMobile: true,
    hasTouch: true,
    recordVideo: { dir: videoDir, size: { width: 390, height: 844 } },
  });
  const page = await context.newPage();
  await seed(page, 'sk');
  const started = Date.now();
  await page.waitForTimeout(1200);
  await page.getByTestId('node-sk.sk.hello').click();
  await page.waitForTimeout(900);
  await page.getByTestId('skill-start').click();
  await page.waitForTimeout(700);
  const lefts = await page.locator('[data-testid^="match-l-"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')!.slice(8)));
  for (const p of lefts) {
    await page.getByTestId(`match-l-${p}`).click();
    await page.waitForTimeout(280);
    await page.getByTestId(`match-r-${p}`).click();
    await page.waitForTimeout(280);
  }
  await page.getByTestId(`match-l-${lefts[0]}`).waitFor({ state: 'hidden' });
  const bundle = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/content/generated/sk.json'), 'utf8'));
  for (let step = 0; step < 3; step++) {
    const ex = page.locator('[data-testid^="ex:"]');
    await ex.waitFor();
    const id = ((await ex.getAttribute('data-testid')) ?? '').split(':')[2];
    const item = bundle.words[id] ?? bundle.sentences[id];
    await page.waitForTimeout(900);
    const options = page.locator('[data-testid^="option-"]');
    if (await options.count()) {
      for (let i = 0; i < (await options.count()); i++) {
        const label = await options.nth(i).getAttribute('aria-label');
        if (label === item.text || label === (Array.isArray(item.en) ? item.en[0] : item.en)) await options.nth(i).click();
      }
    } else if (await page.getByTestId('answer-input').count()) {
      await page.getByTestId('answer-input').pressSequentially(item.text.replace(/[!.?]/g, ''), { delay: 70 });
    }
    await page.waitForTimeout(500);
    await page.getByTestId('check-button').click();
    await page.waitForTimeout(1300);
    await page.getByTestId('continue-button').click();
  }
  await page.waitForTimeout(600);
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  const video = await page.video()!.path();
  await context.close();
  const out = path.join(ROOT, 'docs/images/hero.gif');
  const skip = String(Math.max(0, (fs.statSync(video).size, 0)));
  execFileSync('ffmpeg', [
    '-loglevel', 'error', '-y', '-sseof', `-${seconds}`, '-i', video, '-ss', skip,
    '-vf', 'fps=12,scale=320:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=bayer:bayer_scale=4',
    out,
  ]);
  console.log(`hero.gif ${(fs.statSync(out).size / 1048576).toFixed(1)} MB`);
}

async function main() {
  const server = spawn('npx', ['serve', '-s', 'dist', '-l', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 3000));
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const only = process.argv[2];
    for (const target of TARGETS) {
      if (only && only !== 'hero' && !target.name.startsWith(only)) continue;
      if (only === 'hero') continue;
      for (const theme of target.themes) {
        await capture(browser, target, theme);
        console.log(`${target.name} ${theme}`);
      }
    }
    if (!only || only === 'hero') await hero(browser);
  } finally {
    await browser.close();
    server.kill();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
