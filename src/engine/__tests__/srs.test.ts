import {
  configureScheduler,
  DAY_MS,
  dueCards,
  gradeFor,
  isDue,
  newCard,
  retrievability,
  reviewCard,
  strength,
  weakCards,
} from '../srs';

const T0 = Date.UTC(2026, 0, 10, 9, 0, 0);

beforeAll(() => configureScheduler({ fuzz: false }));

function graduate(key: string, grades: ('again' | 'hard' | 'good' | 'easy')[], start = T0) {
  let card = newCard(key, 'sq', start);
  let now = start;
  for (const g of grades) {
    card = reviewCard(card, g, now);
    now = Math.max(card.due, now + 60_000);
  }
  return { card, now };
}

describe('FSRS scheduling', () => {
  test('a new card is not due and has no strength', () => {
    const card = newCard('sq.w.emer', 'sq', T0);
    expect(card.reps).toBe(0);
    expect(isDue(card, T0 + DAY_MS)).toBe(false);
    expect(strength(card, T0)).toBe(0);
    expect(strength(undefined, T0)).toBe(0);
  });

  test('the first good answer schedules a short relearning step', () => {
    const card = reviewCard(newCard('a', 'sq', T0), 'good', T0);
    expect(card.reps).toBe(1);
    expect(card.due).toBeGreaterThan(T0);
    expect(card.due - T0).toBeLessThan(DAY_MS);
  });

  test('intervals grow with repeated good answers', () => {
    const intervals: number[] = [];
    let card = newCard('a', 'sq', T0);
    let now = T0;
    for (let i = 0; i < 6; i++) {
      card = reviewCard(card, 'good', now);
      intervals.push(card.due - now);
      now = card.due;
    }
    expect(intervals[5]).toBeGreaterThan(intervals[2]);
    expect(intervals[5]).toBeGreaterThan(7 * DAY_MS);
  });

  test('a lapse shortens the interval and is counted', () => {
    const { card, now } = graduate('a', ['good', 'good', 'good', 'good']);
    const good = reviewCard(card, 'good', now);
    const again = reviewCard(card, 'again', now);
    expect(again.lapses).toBe(card.lapses + 1);
    expect(again.due).toBeLessThan(good.due);
    expect(again.stability).toBeLessThan(good.stability);
  });

  test('a struggling word comes back sooner than an easy one', () => {
    const easy = graduate('easy', ['good', 'good', 'good', 'good', 'good']).card;
    const hard = graduate('hard', ['good', 'again', 'good', 'again', 'good']).card;
    expect(hard.scheduledDays).toBeLessThan(easy.scheduledDays);
    expect(hard.difficulty).toBeGreaterThan(easy.difficulty);
  });

  test('retrievability decays over time', () => {
    const { card, now } = graduate('a', ['good', 'good', 'good']);
    const soon = retrievability(card, now);
    const later = retrievability(card, now + 60 * DAY_MS);
    expect(soon).toBeGreaterThan(later);
    expect(later).toBeGreaterThanOrEqual(0);
    expect(soon).toBeLessThanOrEqual(1);
  });

  test('dueCards returns only due cards, oldest first', () => {
    const a = graduate('a', ['good', 'good', 'good']).card;
    const b = graduate('b', ['good', 'good']).card;
    const fresh = newCard('c', 'sq', T0);
    const now = Math.max(a.due, b.due) + DAY_MS;
    const due = dueCards([a, b, fresh], now);
    expect(due.map((c) => c.key).sort()).toEqual(['a', 'b']);
    expect(due[0].due).toBeLessThanOrEqual(due[1].due);
    expect(dueCards([a, b, fresh], T0 - 1)).toEqual([]);
  });

  test('weakCards ranks lapsed words first and skips solid ones', () => {
    const solid = graduate('solid', ['good', 'good', 'good', 'good', 'good']).card;
    const shaky = graduate('shaky', ['good', 'again', 'again', 'good']).card;
    const now = solid.lastReview! + 60_000;
    const weak = weakCards([solid, shaky], now);
    expect(weak[0].key).toBe('shaky');
    expect(weak.map((c) => c.key)).not.toContain('solid');
  });

  test('strength rises as a word is learned', () => {
    const early = graduate('a', ['good']).card;
    const { card: late, now } = graduate('b', ['good', 'good', 'good', 'good', 'good', 'good']);
    expect(strength(early, early.lastReview! + 1000)).toBe(1);
    expect(strength(late, late.lastReview! + 1000)).toBeGreaterThanOrEqual(3);
    expect(now).toBeGreaterThan(T0);
  });

  test('verdicts map to grades', () => {
    expect(gradeFor('exact', 1)).toBe('good');
    expect(gradeFor('diacritics', 1)).toBe('good');
    expect(gradeFor('other_dialect', 1)).toBe('good');
    expect(gradeFor('typo', 1)).toBe('hard');
    expect(gradeFor('wrong', 1)).toBe('again');
    expect(gradeFor('exact', 2)).toBe('again');
  });
});
