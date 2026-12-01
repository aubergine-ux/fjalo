import type { ExerciseSpec } from '../../content/types';
import { accuracy, answer, current, isFinished, progress, skip, startSession } from '../lesson';
import {
  addDays,
  daysBetween,
  goalReached,
  initialStreak,
  lessonXp,
  newlyEarned,
  recordSession,
  rollover,
} from '../progress';

const ex = (item: string): ExerciseSpec => ({ type: 'reorder', item });
const lesson = [ex('a'), ex('b'), ex('c')];

describe('lesson session', () => {
  test('runs through the exercises in order', () => {
    let s = startSession(lesson);
    expect(current(s)?.index).toBe(0);
    s = answer(s, 'exact');
    s = answer(s, 'exact');
    expect(progress(s)).toBeCloseTo(2 / 3);
    s = answer(s, 'exact');
    expect(isFinished(s)).toBe(true);
    expect(s.mistakes).toBe(0);
    expect(accuracy(s)).toBe(1);
  });

  test('a failed exercise comes back at the end until it is correct', () => {
    let s = startSession(lesson);
    s = answer(s, 'wrong');
    expect(s.queue.map((q) => q.index)).toEqual([1, 2, 0]);
    s = answer(s, 'exact');
    s = answer(s, 'typo');
    expect(current(s)).toMatchObject({ index: 0, attempts: 1 });
    s = answer(s, 'wrong');
    expect(isFinished(s)).toBe(false);
    expect(current(s)).toMatchObject({ index: 0, attempts: 2 });
    s = answer(s, 'exact');
    expect(isFinished(s)).toBe(true);
    expect(s.mistakes).toBe(2);
    const retried = s.outcomes.find((o) => o.index === 0);
    expect(retried).toMatchObject({ first: 'wrong', attempts: 3 });
    expect(accuracy(s)).toBeCloseTo(2 / 3);
  });

  test('progress only counts completed exercises', () => {
    let s = startSession(lesson);
    s = answer(s, 'wrong');
    expect(progress(s)).toBe(0);
  });

  test('skipping removes an exercise from the total', () => {
    let s = skip(startSession(lesson));
    expect(s.total).toBe(2);
    s = answer(answer(s, 'exact'), 'exact');
    expect(isFinished(s)).toBe(true);
    expect(progress(s)).toBe(1);
  });
});

describe('streaks and goals', () => {
  test('date helpers', () => {
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(daysBetween('2026-12-31', '2027-01-02')).toBe(2);
  });

  test('first session starts a streak', () => {
    const s = recordSession(initialStreak, '2026-03-01', 15);
    expect(s).toMatchObject({ streak: 1, longest: 1, todayXp: 15, totalXp: 15, lastActiveDay: '2026-03-01' });
  });

  test('a second session on the same day adds XP but not streak', () => {
    let s = recordSession(initialStreak, '2026-03-01', 15);
    s = recordSession(s, '2026-03-01', 10);
    expect(s).toMatchObject({ streak: 1, todayXp: 25, totalXp: 25 });
    expect(goalReached(s)).toBe(true);
  });

  test('consecutive days extend the streak and reset daily XP', () => {
    let s = recordSession(initialStreak, '2026-03-01', 15);
    s = recordSession(s, '2026-03-02', 10);
    expect(s).toMatchObject({ streak: 2, todayXp: 10, totalXp: 25 });
  });

  test('a missed day without a freeze breaks the streak', () => {
    let s = recordSession(initialStreak, '2026-03-01', 15);
    s = recordSession(s, '2026-03-03', 10);
    expect(s).toMatchObject({ streak: 1, longest: 1 });
  });

  test('a freeze is earned every seven days and saves a missed day', () => {
    let s = initialStreak;
    for (let i = 0; i < 7; i++) s = recordSession(s, addDays('2026-03-01', i), 10);
    expect(s).toMatchObject({ streak: 7, freezes: 1 });
    s = recordSession(s, '2026-03-09', 10);
    expect(s).toMatchObject({ streak: 8, freezes: 0, frozenDays: ['2026-03-08'] });
  });

  test('rollover alone shows a broken streak before any session', () => {
    const s = recordSession(initialStreak, '2026-03-01', 15);
    expect(rollover(s, '2026-03-02')).toMatchObject({ streak: 1, todayXp: 0 });
    expect(rollover(s, '2026-03-04')).toMatchObject({ streak: 0, todayXp: 0 });
  });

  test('freezes are capped', () => {
    let s = initialStreak;
    for (let i = 0; i < 28; i++) s = recordSession(s, addDays('2026-03-01', i), 10);
    expect(s.freezes).toBe(2);
  });

  test('lesson XP rewards clean runs', () => {
    expect(lessonXp(0)).toBe(15);
    expect(lessonXp(2)).toBe(12);
    expect(lessonXp(5)).toBe(10);
    expect(lessonXp(0, 'checkpoint')).toBe(25);
  });

  test('achievements are reported once', () => {
    const ctx = {
      streak: { ...initialStreak, longest: 3 },
      lessonsDone: 1,
      wordsLearned: 4,
      perfectLessons: 0,
      unitsDone: 0,
      coursesStarted: 1,
    };
    expect(newlyEarned(ctx, [])).toEqual(['first_lesson', 'streak_3']);
    expect(newlyEarned(ctx, ['first_lesson'])).toEqual(['streak_3']);
  });
});
