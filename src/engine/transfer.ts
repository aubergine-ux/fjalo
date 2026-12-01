import { deflate, inflate } from 'pako';
import type { CardState } from './srs';
import type { LessonRow, Snapshot } from '../storage/types';

/**
 * Progress transfer by QR code. The snapshot is packed into compact arrays,
 * compressed, base64url-encoded and split into numbered parts:
 *
 *   FJ1.<transfer id>.<part>.<total>.<payload>
 *
 * Parts can be scanned in any order and more than once.
 */
const PREFIX = 'FJ1';
export const PART_SIZE = 600;

type PackedCard = [string, string, number, number, number, number, number, number, number, number, number, number | null];
type PackedLesson = [string, string, number, number, number];

interface Packed {
  v: 1;
  kv: Record<string, string>;
  c: PackedCard[];
  l: PackedLesson[];
}

const round = (n: number, digits = 4) => Math.round(n * 10 ** digits) / 10 ** digits;

function pack(s: Snapshot): Packed {
  return {
    v: 1,
    kv: s.kv,
    c: s.cards.map((c) => [
      c.key, c.course, Math.round(c.due / 1000), round(c.stability), round(c.difficulty), round(c.elapsedDays, 2),
      c.scheduledDays, c.learningSteps, c.reps, c.lapses, c.state, c.lastReview === null ? null : Math.round(c.lastReview / 1000),
    ]),
    l: s.lessons.map((l) => [l.id, l.course, l.done, round(l.best, 3), Math.round(l.lastAt / 1000)]),
  };
}

function unpack(p: Packed): Snapshot {
  if (!p || p.v !== 1 || !Array.isArray(p.c) || !Array.isArray(p.l) || typeof p.kv !== 'object') {
    throw new Error('bad_transfer');
  }
  const cards: CardState[] = p.c.map((c) => ({
    key: c[0], course: c[1], due: c[2] * 1000, stability: c[3], difficulty: c[4], elapsedDays: c[5],
    scheduledDays: c[6], learningSteps: c[7], reps: c[8], lapses: c[9], state: c[10],
    lastReview: c[11] === null ? null : c[11] * 1000,
  }));
  const lessons: LessonRow[] = p.l.map((l) => ({ id: l[0], course: l[1], done: l[2], best: l[3], lastAt: l[4] * 1000 }));
  return { kv: p.kv, cards, lessons };
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function toBase64Url(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = bytes[i + 1];
    const c = bytes[i + 2];
    out += B64[a >> 2] + B64[((a & 3) << 4) | ((b ?? 0) >> 4)];
    if (b !== undefined) out += B64[((b & 15) << 2) | ((c ?? 0) >> 6)];
    if (c !== undefined) out += B64[c & 63];
  }
  return out;
}

function fromBase64Url(text: string): Uint8Array {
  const out = new Uint8Array(Math.floor((text.length * 3) / 4));
  let n = 0;
  for (let i = 0; i < text.length; i += 4) {
    const v = [0, 1, 2, 3].map((k) => (i + k < text.length ? B64.indexOf(text[i + k]) : -1));
    if (v[0] < 0 || v[1] < 0 || (i + 2 < text.length && v[2] < 0) || (i + 3 < text.length && v[3] < 0)) {
      throw new Error('bad_transfer');
    }
    out[n++] = (v[0] << 2) | (v[1] >> 4);
    if (v[2] >= 0) out[n++] = ((v[1] & 15) << 4) | (v[2] >> 2);
    if (v[3] >= 0) out[n++] = ((v[2] & 3) << 6) | v[3];
  }
  return out.subarray(0, n);
}

function checksum(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

/** Splits a snapshot into the texts to show as QR codes, one per code. */
export function encodeTransfer(snapshot: Snapshot, partSize = PART_SIZE): string[] {
  const json = JSON.stringify(pack(snapshot));
  const payload = toBase64Url(deflate(new TextEncoder().encode(json), { level: 9 }));
  const id = checksum(payload);
  const total = Math.max(1, Math.ceil(payload.length / partSize));
  // Equal parts, so every code in the sequence is about as dense as the others.
  const size = Math.ceil(payload.length / total);
  return Array.from({ length: total }, (_, i) =>
    [PREFIX, id, i + 1, total, payload.slice(i * size, (i + 1) * size)].join('.'),
  );
}

export interface TransferProgress {
  id: string;
  total: number;
  received: number;
  /** Set once every part has arrived. */
  snapshot?: Snapshot;
}

/** Collects scanned parts until the transfer is complete. */
export class TransferReceiver {
  private id: string | null = null;
  private total = 0;
  private parts = new Map<number, string>();

  /** Returns null for QR codes that are not part of a Fjalo transfer. */
  add(text: string): TransferProgress | null {
    const fields = text.split('.');
    if (fields.length !== 5 || fields[0] !== PREFIX) return null;
    const [, id, indexText, totalText, data] = fields;
    const index = Number(indexText);
    const total = Number(totalText);
    if (!Number.isInteger(index) || !Number.isInteger(total) || index < 1 || index > total || total > 500) return null;

    // A code from a different transfer starts over.
    if (this.id !== id) {
      this.id = id;
      this.total = total;
      this.parts.clear();
    }
    this.parts.set(index, data);

    const progress: TransferProgress = { id, total, received: this.parts.size };
    if (this.parts.size < total) return progress;

    const payload = Array.from({ length: total }, (_, i) => this.parts.get(i + 1)).join('');
    if (checksum(payload) !== id) {
      this.parts.clear();
      throw new Error('bad_transfer');
    }
    let json: string;
    try {
      json = new TextDecoder().decode(inflate(fromBase64Url(payload)));
    } catch {
      throw new Error('bad_transfer');
    }
    return { ...progress, snapshot: unpack(JSON.parse(json)) };
  }
}
