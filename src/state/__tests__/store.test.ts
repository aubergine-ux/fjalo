import { configureScheduler } from '../../engine/srs';
import { MemoryStorage } from '../../storage/memory';
import { Store, type SessionResult } from '../store';

const day = (d: number, h = 10) => new Date(2026, 2, d, h, 0, 0);

const lesson = (overrides: Partial<SessionResult> = {}): SessionResult => ({
  kind: 'lesson',
  course: 'sq',
  lessonId: 'sq.l.hello-1',
  outcomes: [
    { cards: ['sq.w.po', 'sq.w.jo'], verdict: 'exact', attempts: 1 },
    { cards: ['sq.w.jo'], verdict: 'wrong', attempts: 2 },
    { cards: ['sq.w.mire'], verdict: 'typo', attempts: 1 },
  ],
  mistakes: 1,
  accuracy: 2 / 3,
  ...overrides,
});

beforeAll(() => configureScheduler({ fuzz: false }));

async function fresh(driver = new MemoryStorage()) {
  const store = new Store();
  await store.init(driver, day(1));
  return { store, driver };
}

describe('store', () => {
  test('finishing a lesson updates cards, progress, XP and streak', async () => {
    const { store, driver } = await fresh();
    const summary = await store.finishSession(lesson(), day(1));
    const s = store.getState();
    expect(summary).toMatchObject({ xp: 12, streak: 1, streakExtended: true, goalJustReached: false });
    expect(summary.achievements).toContain('first_lesson');
    expect(Object.keys(s.cards).sort()).toEqual(['sq.w.jo', 'sq.w.mire', 'sq.w.po']);
    expect(s.cards['sq.w.jo'].reps).toBe(1);
    expect(s.cards['sq.w.jo'].due).toBeLessThan(s.cards['sq.w.po'].due);
    expect(s.lessons['sq.l.hello-1']).toMatchObject({ done: 1, best: 2 / 3 });
    expect(driver.log.map((l) => l.grade).sort()).toEqual(['again', 'good', 'hard']);
  });

  test('state survives a restart', async () => {
    const { store, driver } = await fresh();
    await store.startCourse('sq');
    await store.setGoal(10);
    await store.finishSession(lesson(), day(1));
    const again = new Store();
    await again.init(driver, day(1, 20));
    const s = again.getState();
    expect(s.settings).toMatchObject({ course: 'sq', onboarded: true, coursesStarted: ['sq'] });
    expect(s.streak).toMatchObject({ streak: 1, todayXp: 12, goalXp: 10 });
    expect(s.lessons['sq.l.hello-1'].done).toBe(1);
    expect(Object.keys(s.cards)).toHaveLength(3);
    expect(s.achievements).toContain('first_lesson');
  });

  test('the daily goal is reported once', async () => {
    const { store } = await fresh();
    await store.setGoal(20);
    const first = await store.finishSession(lesson({ mistakes: 0 }), day(1));
    const second = await store.finishSession(lesson({ mistakes: 0 }), day(1));
    const third = await store.finishSession(lesson({ mistakes: 0 }), day(1));
    expect([first.goalJustReached, second.goalJustReached, third.goalJustReached]).toEqual([false, true, false]);
    expect(second.streakExtended).toBe(false);
  });

  test('a new day resets daily XP on load', async () => {
    const { store, driver } = await fresh();
    await store.finishSession(lesson(), day(1));
    const next = new Store();
    await next.init(driver, day(2));
    expect(next.getState().streak).toMatchObject({ streak: 1, todayXp: 0 });
    const later = new Store();
    await later.init(driver, day(5));
    expect(later.getState().streak.streak).toBe(0);
  });

  test('backup round-trips to another device', async () => {
    const { store } = await fresh();
    await store.startCourse('sk');
    await store.finishSession(lesson({ course: 'sk' }), day(1));
    const file = JSON.stringify(await store.exportBackup(day(1)));

    const other = await fresh();
    await other.store.importBackup(file, day(1));
    expect(other.store.getState().cards).toEqual(store.getState().cards);
    expect(other.store.getState().settings.course).toBe('sk');
    expect(other.store.getState().streak.totalXp).toBe(12);
  });

  test('a bad backup is rejected and leaves progress alone', async () => {
    const { store } = await fresh();
    await store.finishSession(lesson(), day(1));
    await expect(store.importBackup('not json')).rejects.toThrow('not_json');
    await expect(store.importBackup('{"format":"other"}')).rejects.toThrow('not_backup');
    await expect(
      store.importBackup(JSON.stringify({ format: 'fjalo-backup', version: 99, kv: {}, cards: [], lessons: [] })),
    ).rejects.toThrow('too_new');
    expect(Object.keys(store.getState().cards)).toHaveLength(3);
  });

  test('settings saved by an older version get new defaults', async () => {
    const driver = new MemoryStorage();
    await driver.setKV('settings', JSON.stringify({ course: 'sq', onboarded: true }));
    const { store } = await fresh(driver);
    expect(store.getState().settings).toMatchObject({ course: 'sq', dialect: 'standard', showBothDialects: false });
  });
});
