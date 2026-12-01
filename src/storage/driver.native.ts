import * as SQLite from 'expo-sqlite';
import type { CardState } from '../engine/srs';
import type { LessonRow, ReviewLogRow, Snapshot, StorageDriver } from './types';

const SCHEMA = `
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS cards (
  key TEXT PRIMARY KEY NOT NULL,
  course TEXT NOT NULL,
  due INTEGER NOT NULL,
  stability REAL NOT NULL,
  difficulty REAL NOT NULL,
  elapsed_days REAL NOT NULL,
  scheduled_days REAL NOT NULL,
  learning_steps INTEGER NOT NULL,
  reps INTEGER NOT NULL,
  lapses INTEGER NOT NULL,
  state INTEGER NOT NULL,
  last_review INTEGER
);
CREATE INDEX IF NOT EXISTS cards_due ON cards (course, due);
CREATE TABLE IF NOT EXISTS lessons (
  id TEXT PRIMARY KEY NOT NULL,
  course TEXT NOT NULL,
  done INTEGER NOT NULL,
  best REAL NOT NULL,
  last_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS review_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  key TEXT NOT NULL,
  course TEXT NOT NULL,
  grade TEXT NOT NULL,
  at INTEGER NOT NULL
);
`;

const CARD_SQL = `INSERT OR REPLACE INTO cards
  (key, course, due, stability, difficulty, elapsed_days, scheduled_days, learning_steps, reps, lapses, state, last_review)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

function cardParams(c: CardState) {
  return [
    c.key, c.course, c.due, c.stability, c.difficulty, c.elapsedDays, c.scheduledDays,
    c.learningSteps, c.reps, c.lapses, c.state, c.lastReview,
  ];
}

class SqliteStorage implements StorageDriver {
  private db!: SQLite.SQLiteDatabase;

  async init(): Promise<void> {
    this.db = await SQLite.openDatabaseAsync('fjalo.db');
    await this.db.execAsync(SCHEMA);
  }

  async load(): Promise<Snapshot> {
    const kvRows = await this.db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM kv');
    const cardRows = await this.db.getAllAsync<any>('SELECT * FROM cards');
    const lessonRows = await this.db.getAllAsync<any>('SELECT * FROM lessons');
    return {
      kv: Object.fromEntries(kvRows.map((r) => [r.key, r.value])),
      cards: cardRows.map((r) => ({
        key: r.key,
        course: r.course,
        due: r.due,
        stability: r.stability,
        difficulty: r.difficulty,
        elapsedDays: r.elapsed_days,
        scheduledDays: r.scheduled_days,
        learningSteps: r.learning_steps,
        reps: r.reps,
        lapses: r.lapses,
        state: r.state,
        lastReview: r.last_review,
      })),
      lessons: lessonRows.map((r) => ({ id: r.id, course: r.course, done: r.done, best: r.best, lastAt: r.last_at })),
    };
  }

  async setKV(key: string, value: string): Promise<void> {
    await this.db.runAsync('INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)', [key, value]);
  }

  async putCards(cards: CardState[]): Promise<void> {
    if (!cards.length) return;
    await this.db.withTransactionAsync(async () => {
      for (const c of cards) await this.db.runAsync(CARD_SQL, cardParams(c));
    });
  }

  async putLesson(row: LessonRow): Promise<void> {
    await this.db.runAsync(
      'INSERT OR REPLACE INTO lessons (id, course, done, best, last_at) VALUES (?, ?, ?, ?, ?)',
      [row.id, row.course, row.done, row.best, row.lastAt],
    );
  }

  async addLog(rows: ReviewLogRow[]): Promise<void> {
    if (!rows.length) return;
    await this.db.withTransactionAsync(async () => {
      for (const r of rows) {
        await this.db.runAsync('INSERT INTO review_log (key, course, grade, at) VALUES (?, ?, ?, ?)', [
          r.key, r.course, r.grade, r.at,
        ]);
      }
    });
  }

  async replaceAll(snapshot: Snapshot): Promise<void> {
    await this.db.withTransactionAsync(async () => {
      await this.db.execAsync('DELETE FROM kv; DELETE FROM cards; DELETE FROM lessons; DELETE FROM review_log;');
      for (const [k, v] of Object.entries(snapshot.kv)) {
        await this.db.runAsync('INSERT INTO kv (key, value) VALUES (?, ?)', [k, v]);
      }
      for (const c of snapshot.cards) await this.db.runAsync(CARD_SQL, cardParams(c));
      for (const l of snapshot.lessons) {
        await this.db.runAsync('INSERT INTO lessons (id, course, done, best, last_at) VALUES (?, ?, ?, ?, ?)', [
          l.id, l.course, l.done, l.best, l.lastAt,
        ]);
      }
    });
  }
}

export function createDriver(): StorageDriver {
  return new SqliteStorage();
}
