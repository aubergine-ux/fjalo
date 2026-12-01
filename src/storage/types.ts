import type { CardState } from '../engine/srs';

export interface LessonRow {
  id: string;
  course: string;
  /** Times the lesson was finished. */
  done: number;
  /** Best first-try accuracy, 0 to 1. */
  best: number;
  lastAt: number;
}

export interface ReviewLogRow {
  key: string;
  course: string;
  grade: string;
  at: number;
}

export interface Snapshot {
  kv: Record<string, string>;
  cards: CardState[];
  lessons: LessonRow[];
}

/**
 * The only way the app touches persistent data. SQLite backs it on phones and
 * IndexedDB in the browser, so lesson and review logic never knows the difference.
 */
export interface StorageDriver {
  init(): Promise<void>;
  load(): Promise<Snapshot>;
  setKV(key: string, value: string): Promise<void>;
  putCards(cards: CardState[]): Promise<void>;
  putLesson(row: LessonRow): Promise<void>;
  addLog(rows: ReviewLogRow[]): Promise<void>;
  /** Replaces everything with the given snapshot (backup restore). */
  replaceAll(snapshot: Snapshot): Promise<void>;
}

export const BACKUP_FORMAT = 'fjalo-backup';
export const BACKUP_VERSION = 1;

export interface Backup extends Snapshot {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: string;
}

export function toBackup(snapshot: Snapshot, now = new Date()): Backup {
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: now.toISOString(), ...snapshot };
}

/** Parses and sanity-checks a backup file. Throws with a readable message when it is not usable. */
export function parseBackup(text: string): Snapshot {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('not_json');
  }
  const b = data as Partial<Backup>;
  if (!b || b.format !== BACKUP_FORMAT) throw new Error('not_backup');
  if (typeof b.version !== 'number' || b.version > BACKUP_VERSION) throw new Error('too_new');
  if (!b.kv || typeof b.kv !== 'object' || !Array.isArray(b.cards) || !Array.isArray(b.lessons)) {
    throw new Error('not_backup');
  }
  const cards = b.cards.filter(
    (c) => c && typeof c.key === 'string' && typeof c.due === 'number' && typeof c.stability === 'number',
  );
  const lessons = b.lessons.filter((l) => l && typeof l.id === 'string' && typeof l.done === 'number');
  const kv: Record<string, string> = {};
  for (const [k, v] of Object.entries(b.kv)) if (typeof v === 'string') kv[k] = v;
  return { kv, cards, lessons };
}
