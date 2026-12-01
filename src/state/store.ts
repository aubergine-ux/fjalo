import type { CourseId, Dialect } from '../content/types';
import type { Verdict } from '../engine/check';
import {
  dayKey,
  goalReached,
  initialStreak,
  lessonXp,
  newlyEarned,
  recordSession,
  rollover,
  type StreakState,
} from '../engine/progress';
import { gradeFor, newCard, reviewCard, type CardState } from '../engine/srs';
import { parseBackup, toBackup, type Backup, type LessonRow, type ReviewLogRow, type Snapshot, type StorageDriver } from '../storage/types';

export type DiacriticInput = 'off' | 'suffix' | 'deadkey';

export interface Settings {
  onboarded: boolean;
  course: CourseId | null;
  coursesStarted: CourseId[];
  dialect: Dialect;
  /** False until the learner has seen the dialect choice screen. */
  dialectChosen: boolean;
  showBothDialects: boolean;
  /** Dialect patterns whose tip card the learner has already seen. */
  seenPatterns: string[];
  sounds: boolean;
  haptics: boolean;
  animations: boolean;
  speaking: boolean;
  listening: boolean;
  reminderEnabled: boolean;
  reminderHour: number;
  reminderMinute: number;
  diacriticInput: DiacriticInput;
  locale: 'system' | 'en' | 'sq' | 'sk';
  theme: 'system' | 'light' | 'dark';
}

export const defaultSettings: Settings = {
  onboarded: false,
  course: null,
  coursesStarted: [],
  dialect: 'standard',
  dialectChosen: false,
  showBothDialects: false,
  seenPatterns: [],
  sounds: true,
  haptics: true,
  animations: true,
  speaking: true,
  listening: true,
  reminderEnabled: false,
  reminderHour: 19,
  reminderMinute: 0,
  diacriticInput: 'suffix',
  locale: 'system',
  theme: 'system',
};

export interface Stats {
  lessonsDone: number;
  perfectLessons: number;
  unitsDone: string[];
}

export interface AppState {
  ready: boolean;
  settings: Settings;
  streak: StreakState;
  stats: Stats;
  achievements: string[];
  cards: Record<string, CardState>;
  lessons: Record<string, LessonRow>;
}

export interface ExerciseOutcome {
  /** Memory card keys touched by the exercise. */
  cards: string[];
  verdict: Verdict;
  attempts: number;
}

export interface SessionResult {
  kind: 'lesson' | 'review' | 'checkpoint';
  course: CourseId;
  lessonId?: string;
  /** Set when finishing this session completes a unit. */
  unitId?: string;
  outcomes: ExerciseOutcome[];
  mistakes: number;
  accuracy: number;
}

export interface SessionSummary {
  xp: number;
  streak: number;
  streakExtended: boolean;
  goalJustReached: boolean;
  achievements: string[];
  unitCompleted?: string;
  accuracy: number;
}

const initialState: AppState = {
  ready: false,
  settings: defaultSettings,
  streak: initialStreak,
  stats: { lessonsDone: 0, perfectLessons: 0, unitsDone: [] },
  achievements: [],
  cards: {},
  lessons: {},
};

function parse<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    const value = JSON.parse(raw);
    return Array.isArray(fallback) ? (Array.isArray(value) ? (value as T) : fallback) : { ...fallback, ...value };
  } catch {
    return fallback;
  }
}

export class Store {
  private state: AppState = initialState;
  private listeners = new Set<() => void>();
  private driver!: StorageDriver;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getState = (): AppState => this.state;

  private set(patch: Partial<AppState>): void {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l());
  }

  async init(driver: StorageDriver, now = new Date()): Promise<void> {
    this.driver = driver;
    await driver.init();
    await this.reload(now);
  }

  private async reload(now: Date): Promise<void> {
    const snap = await this.driver.load();
    this.set({
      ready: true,
      settings: parse(snap.kv.settings, defaultSettings),
      streak: rollover(parse(snap.kv.streak, initialStreak), dayKey(now)),
      stats: parse(snap.kv.stats, initialState.stats),
      achievements: parse(snap.kv.achievements, [] as string[]),
      cards: Object.fromEntries(snap.cards.map((c) => [c.key, c])),
      lessons: Object.fromEntries(snap.lessons.map((l) => [l.id, l])),
    });
  }

  /** Call when the app returns to the foreground so a new day is noticed. */
  refreshDay(now = new Date()): void {
    const streak = rollover(this.state.streak, dayKey(now));
    if (streak !== this.state.streak) this.set({ streak });
  }

  async updateSettings(patch: Partial<Settings>): Promise<void> {
    const settings = { ...this.state.settings, ...patch };
    this.set({ settings });
    await this.driver.setKV('settings', JSON.stringify(settings));
  }

  async startCourse(course: CourseId): Promise<void> {
    const started = this.state.settings.coursesStarted;
    await this.updateSettings({
      course,
      onboarded: true,
      coursesStarted: started.includes(course) ? started : [...started, course],
    });
  }

  async setGoal(goalXp: number): Promise<void> {
    const streak = { ...this.state.streak, goalXp };
    this.set({ streak });
    await this.driver.setKV('streak', JSON.stringify(streak));
  }

  async finishSession(result: SessionResult, now = new Date()): Promise<SessionSummary> {
    const at = now.getTime();
    const cards = { ...this.state.cards };
    const changed: CardState[] = [];
    const log: ReviewLogRow[] = [];

    // An item can appear in several exercises; grade it once, by its worst result.
    const worst = new Map<string, ExerciseOutcome>();
    for (const o of result.outcomes) {
      for (const key of o.cards) {
        const prev = worst.get(key);
        const bad = o.verdict === 'wrong' || o.attempts > 1;
        if (!prev || bad) worst.set(key, o);
      }
    }
    for (const [key, o] of worst) {
      const grade = gradeFor(o.verdict, o.attempts);
      const next = reviewCard(cards[key] ?? newCard(key, result.course, at), grade, at);
      cards[key] = next;
      changed.push(next);
      log.push({ key, course: result.course, grade, at });
    }

    const lessons = { ...this.state.lessons };
    let lessonRow: LessonRow | undefined;
    if (result.lessonId) {
      const prev = lessons[result.lessonId];
      lessonRow = {
        id: result.lessonId,
        course: result.course,
        done: (prev?.done ?? 0) + 1,
        best: Math.max(prev?.best ?? 0, result.accuracy),
        lastAt: at,
      };
      lessons[result.lessonId] = lessonRow;
    }

    const xp = lessonXp(result.mistakes, result.kind);
    const before = this.state.streak;
    const hadGoal = goalReached(rollover(before, dayKey(now)));
    const streak = recordSession(before, dayKey(now), xp);

    const unitsDone =
      result.unitId && !this.state.stats.unitsDone.includes(result.unitId)
        ? [...this.state.stats.unitsDone, result.unitId]
        : this.state.stats.unitsDone;
    const unitIsNew = unitsDone !== this.state.stats.unitsDone;
    const stats: Stats = {
      lessonsDone: this.state.stats.lessonsDone + 1,
      perfectLessons: this.state.stats.perfectLessons + (result.mistakes === 0 ? 1 : 0),
      unitsDone,
    };

    const wordsLearned = Object.values(cards).filter((c) => c.reps > 0 && !c.key.includes('.tag.')).length;
    const earned = newlyEarned(
      {
        streak,
        lessonsDone: stats.lessonsDone,
        perfectLessons: stats.perfectLessons,
        wordsLearned,
        unitsDone: unitsDone.length,
        coursesStarted: this.state.settings.coursesStarted.length,
      },
      this.state.achievements,
    );
    const achievements = earned.length ? [...this.state.achievements, ...earned] : this.state.achievements;

    this.set({ cards, lessons, streak, stats, achievements });

    await this.driver.putCards(changed);
    await this.driver.addLog(log);
    if (lessonRow) await this.driver.putLesson(lessonRow);
    await this.driver.setKV('streak', JSON.stringify(streak));
    await this.driver.setKV('stats', JSON.stringify(stats));
    if (earned.length) await this.driver.setKV('achievements', JSON.stringify(achievements));

    return {
      xp,
      streak: streak.streak,
      streakExtended: streak.streak > rollover(before, dayKey(now)).streak,
      goalJustReached: !hadGoal && goalReached(streak),
      achievements: earned,
      unitCompleted: unitIsNew ? result.unitId : undefined,
      accuracy: result.accuracy,
    };
  }

  async exportBackup(now = new Date()): Promise<Backup> {
    return toBackup(await this.driver.load(), now);
  }

  /** Everything needed to move progress to another device. */
  async exportSnapshot(): Promise<Snapshot> {
    return this.driver.load();
  }

  /** Replaces all progress with a snapshot received from another device. */
  async importSnapshot(snapshot: Snapshot, now = new Date()): Promise<void> {
    await this.driver.replaceAll(snapshot);
    await this.reload(now);
  }

  /** Replaces all progress with the contents of a backup file. Throws if the file is not a valid backup. */
  async importBackup(text: string, now = new Date()): Promise<void> {
    const snapshot = parseBackup(text);
    await this.driver.replaceAll(snapshot);
    await this.reload(now);
  }
}

export const store = new Store();
