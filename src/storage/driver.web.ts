import type { CardState } from '../engine/srs';
import { MemoryStorage } from './memory';
import type { LessonRow, ReviewLogRow, Snapshot, StorageDriver } from './types';

const DB_NAME = 'fjalo';
const STORES = ['kv', 'cards', 'lessons', 'log'] as const;
type StoreName = (typeof STORES)[number];

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

class IndexedDbStorage implements StorageDriver {
  private db!: IDBDatabase;

  init(): Promise<void> {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open(DB_NAME, 1);
      open.onupgradeneeded = () => {
        const db = open.result;
        db.createObjectStore('kv');
        db.createObjectStore('cards', { keyPath: 'key' });
        db.createObjectStore('lessons', { keyPath: 'id' });
        db.createObjectStore('log', { autoIncrement: true });
      };
      open.onsuccess = () => {
        this.db = open.result;
        resolve();
      };
      open.onerror = () => reject(open.error);
    });
  }

  private write(stores: StoreName[], work: (tx: IDBTransaction) => void): Promise<void> {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(stores, 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
      work(tx);
    });
  }

  async load(): Promise<Snapshot> {
    const tx = this.db.transaction(['kv', 'cards', 'lessons'], 'readonly');
    const kvStore = tx.objectStore('kv');
    const [keys, values, cards, lessons] = await Promise.all([
      request(kvStore.getAllKeys()),
      request(kvStore.getAll()),
      request(tx.objectStore('cards').getAll()),
      request(tx.objectStore('lessons').getAll()),
    ]);
    const kv: Record<string, string> = {};
    keys.forEach((k, i) => (kv[String(k)] = values[i]));
    return { kv, cards: cards as CardState[], lessons: lessons as LessonRow[] };
  }

  setKV(key: string, value: string): Promise<void> {
    return this.write(['kv'], (tx) => tx.objectStore('kv').put(value, key));
  }

  putCards(cards: CardState[]): Promise<void> {
    if (!cards.length) return Promise.resolve();
    return this.write(['cards'], (tx) => cards.forEach((c) => tx.objectStore('cards').put(c)));
  }

  putLesson(row: LessonRow): Promise<void> {
    return this.write(['lessons'], (tx) => tx.objectStore('lessons').put(row));
  }

  addLog(rows: ReviewLogRow[]): Promise<void> {
    if (!rows.length) return Promise.resolve();
    return this.write(['log'], (tx) => rows.forEach((r) => tx.objectStore('log').add(r)));
  }

  replaceAll(snapshot: Snapshot): Promise<void> {
    return this.write([...STORES], (tx) => {
      for (const name of STORES) tx.objectStore(name).clear();
      for (const [k, v] of Object.entries(snapshot.kv)) tx.objectStore('kv').put(v, k);
      snapshot.cards.forEach((c) => tx.objectStore('cards').put(c));
      snapshot.lessons.forEach((l) => tx.objectStore('lessons').put(l));
    });
  }
}

export function createDriver(): StorageDriver {
  // Private browsing modes and server-side rendering have no IndexedDB.
  return typeof indexedDB === 'undefined' ? new MemoryStorage() : new IndexedDbStorage();
}
