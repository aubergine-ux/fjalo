export interface GoalLevel {
  id: 'casual' | 'regular' | 'serious' | 'intense';
  xp: number;
}

export const GOAL_LEVELS: GoalLevel[] = [
  { id: 'casual', xp: 10 },
  { id: 'regular', xp: 20 },
  { id: 'serious', xp: 30 },
  { id: 'intense', xp: 50 },
];

export const MAX_FREEZES = 2;
export const FREEZE_EVERY_DAYS = 7;

export interface StreakState {
  streak: number;
  longest: number;
  /** Local calendar day (YYYY-MM-DD) of the last finished session. */
  lastActiveDay: string | null;
  freezes: number;
  /** Days that were saved by a freeze, newest last. */
  frozenDays: string[];
  todayXp: number;
  totalXp: number;
  goalXp: number;
}

export const initialStreak: StreakState = {
  streak: 0,
  longest: 0,
  lastActiveDay: null,
  freezes: 0,
  frozenDays: [],
  todayXp: 0,
  totalXp: 0,
  goalXp: 20,
};

export function dayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + n));
}

export function daysBetween(from: string, to: string): number {
  const [y1, m1, d1] = from.split('-').map(Number);
  const [y2, m2, d2] = to.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

/**
 * Brings the state up to date for `today` without recording activity:
 * resets today's XP on a new day and spends freezes or breaks the streak for missed days.
 */
export function rollover(state: StreakState, today: string): StreakState {
  if (!state.lastActiveDay) return state;
  const gap = daysBetween(state.lastActiveDay, today);
  if (gap <= 0) return state;
  const next = { ...state, todayXp: 0 };
  const missed = gap - 1;
  if (missed === 0) return next;
  if (missed <= state.freezes) {
    const frozen = Array.from({ length: missed }, (_, i) => addDays(state.lastActiveDay as string, i + 1));
    return {
      ...next,
      freezes: state.freezes - missed,
      frozenDays: [...state.frozenDays, ...frozen].slice(-30),
      // Frozen days bridge the gap, so the streak counts on from yesterday.
      lastActiveDay: addDays(today, -1),
    };
  }
  return { ...next, streak: 0 };
}

/** Records a finished session worth `xp` on `today`. */
export function recordSession(state: StreakState, today: string, xp: number): StreakState {
  const current = rollover(state, today);
  const firstToday = current.lastActiveDay !== today;
  let { streak, freezes } = current;
  if (firstToday) {
    streak += 1;
    if (streak % FREEZE_EVERY_DAYS === 0 && freezes < MAX_FREEZES) freezes += 1;
  }
  return {
    ...current,
    streak,
    freezes,
    longest: Math.max(current.longest, streak),
    lastActiveDay: today,
    todayXp: current.todayXp + xp,
    totalXp: current.totalXp + xp,
  };
}

export function goalReached(state: StreakState): boolean {
  return state.todayXp >= state.goalXp;
}

export function lessonXp(mistakes: number, kind: 'lesson' | 'review' | 'checkpoint' = 'lesson'): number {
  const base = kind === 'checkpoint' ? 20 : 10;
  return base + (mistakes === 0 ? 5 : mistakes <= 2 ? 2 : 0);
}

export interface AchievementContext {
  streak: StreakState;
  lessonsDone: number;
  wordsLearned: number;
  perfectLessons: number;
  unitsDone: number;
  coursesStarted: number;
}

export interface Achievement {
  id: string;
  test: (c: AchievementContext) => boolean;
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first_lesson', test: (c) => c.lessonsDone >= 1 },
  { id: 'ten_lessons', test: (c) => c.lessonsDone >= 10 },
  { id: 'fifty_lessons', test: (c) => c.lessonsDone >= 50 },
  { id: 'streak_3', test: (c) => c.streak.longest >= 3 },
  { id: 'streak_7', test: (c) => c.streak.longest >= 7 },
  { id: 'streak_30', test: (c) => c.streak.longest >= 30 },
  { id: 'words_50', test: (c) => c.wordsLearned >= 50 },
  { id: 'words_200', test: (c) => c.wordsLearned >= 200 },
  { id: 'perfect_5', test: (c) => c.perfectLessons >= 5 },
  { id: 'first_unit', test: (c) => c.unitsDone >= 1 },
  { id: 'xp_1000', test: (c) => c.streak.totalXp >= 1000 },
  { id: 'both_courses', test: (c) => c.coursesStarted >= 2 },
];

export function newlyEarned(context: AchievementContext, already: readonly string[]): string[] {
  return ACHIEVEMENTS.filter((a) => !already.includes(a.id) && a.test(context)).map((a) => a.id);
}
