import type { CardState } from '../engine/srs';
import type { LessonRow, ReviewLogRow, Snapshot, StorageDriver } from './types';

/** In-memory driver, used in tests and as a fallback when no database is available. */
export class MemoryStorage implements StorageDriver {
  private kv = new Map<string, string>();
  private cards = new Map<string, CardState>();
  private lessons = new Map<string, LessonRow>();
  log: ReviewLogRow[] = [];

  async init(): Promise<void> {}

  async load(): Promise<Snapshot> {
    return {
      kv: Object.fromEntries(this.kv),
      cards: [...this.cards.values()],
      lessons: [...this.lessons.values()],
    };
  }

  async setKV(key: string, value: string): Promise<void> {
    this.kv.set(key, value);
  }

  async putCards(cards: CardState[]): Promise<void> {
    for (const c of cards) this.cards.set(c.key, c);
  }

  async putLesson(row: LessonRow): Promise<void> {
    this.lessons.set(row.id, row);
  }

  async addLog(rows: ReviewLogRow[]): Promise<void> {
    this.log.push(...rows);
  }

  async replaceAll(snapshot: Snapshot): Promise<void> {
    this.kv = new Map(Object.entries(snapshot.kv));
    this.cards = new Map(snapshot.cards.map((c) => [c.key, c]));
    this.lessons = new Map(snapshot.lessons.map((l) => [l.id, l]));
    this.log = [];
  }
}
