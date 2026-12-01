import type { Snapshot } from '../../storage/types';
import { configureScheduler, newCard, reviewCard } from '../srs';
import { encodeTransfer, TransferReceiver } from '../transfer';

configureScheduler({ fuzz: false });
const T0 = Date.UTC(2026, 0, 10, 9, 0, 0);

function snapshot(cards: number): Snapshot {
  return {
    kv: {
      settings: JSON.stringify({ course: 'sq', dialect: 'gheg', onboarded: true }),
      streak: JSON.stringify({ streak: 12, totalXp: 840, goalXp: 20 }),
    },
    cards: Array.from({ length: cards }, (_, i) => {
      let card = newCard(`sq.w.word-${i}`, 'sq', T0);
      for (let r = 0; r <= i % 4; r++) card = reviewCard(card, r % 3 === 2 ? 'again' : 'good', T0 + r * 86400000);
      return card;
    }),
    lessons: Array.from({ length: Math.ceil(cards / 6) }, (_, i) => ({
      id: `sq.l.lesson-${i}`,
      course: 'sq',
      done: 1 + (i % 3),
      best: 0.875,
      lastAt: T0 + i * 3600000,
    })),
  };
}

function receive(parts: string[]) {
  const receiver = new TransferReceiver();
  let last = null;
  for (const p of parts) last = receiver.add(p);
  return last;
}

describe('QR transfer', () => {
  test('a small snapshot fits in one code', () => {
    const parts = encodeTransfer(snapshot(3));
    expect(parts).toHaveLength(1);
    expect(parts[0].length).toBeLessThan(700);
  });

  test('a large snapshot is split and reassembled', () => {
    const original = snapshot(600);
    const parts = encodeTransfer(original);
    expect(parts.length).toBeGreaterThan(3);
    for (const p of parts) expect(p.length).toBeLessThanOrEqual(640);

    const result = receive(parts);
    expect(result?.received).toBe(parts.length);
    const got = result!.snapshot!;
    expect(got.kv).toEqual(original.kv);
    expect(got.lessons).toHaveLength(original.lessons.length);
    expect(got.cards).toHaveLength(600);
    const a = original.cards[7];
    const b = got.cards[7];
    expect(b).toMatchObject({ key: a.key, course: a.course, reps: a.reps, lapses: a.lapses, state: a.state, scheduledDays: a.scheduledDays });
    expect(Math.abs(b.due - a.due)).toBeLessThan(1000);
    expect(b.stability).toBeCloseTo(a.stability, 3);
    expect(b.difficulty).toBeCloseTo(a.difficulty, 3);
  });

  test('parts can arrive in any order and be repeated', () => {
    const parts = encodeTransfer(snapshot(400));
    const shuffled = [...parts].reverse();
    shuffled.splice(1, 0, shuffled[0], shuffled[2]);
    const receiver = new TransferReceiver();
    const progress = shuffled.map((p) => receiver.add(p)!);
    expect(progress[0]).toMatchObject({ received: 1, total: parts.length });
    expect(progress[1].received).toBe(1);
    expect(progress.at(-1)!.snapshot!.cards).toHaveLength(400);
  });

  test('unrelated QR codes are ignored', () => {
    const receiver = new TransferReceiver();
    expect(receiver.add('https://example.com/a.b.c.d')).toBeNull();
    expect(receiver.add('FJ1.x.9.2.abc')).toBeNull();
    expect(receiver.add('')).toBeNull();
  });

  test('a new transfer replaces a half-scanned one', () => {
    const first = encodeTransfer(snapshot(400));
    const second = encodeTransfer(snapshot(2));
    const receiver = new TransferReceiver();
    receiver.add(first[0]);
    const done = receiver.add(second[0]);
    expect(done?.snapshot?.cards).toHaveLength(2);
  });

  test('a damaged part is rejected', () => {
    const parts = encodeTransfer(snapshot(400));
    const fields = parts[1].split('.');
    fields[4] = fields[4].slice(0, -4) + 'AAAA';
    const receiver = new TransferReceiver();
    receiver.add(parts[0]);
    const feed = () => {
      receiver.add(fields.join('.'));
      for (const p of parts.slice(2)) receiver.add(p);
    };
    expect(feed).toThrow('bad_transfer');
  });
});
