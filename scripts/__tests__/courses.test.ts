import { checkpointSession, practiceSession } from '../../src/engine/path';
import { MAX_EXERCISES, MIN_EXERCISES, TAP_ONLY_LESSONS } from '../../src/engine/plan';
import { cardKey, resolveExercise } from '../../src/engine/resolve';
import { configureScheduler, newCard, reviewCard } from '../../src/engine/srs';
import { evaluate, solutionText } from '../../src/engine/evaluate';
import { COURSES, loadCourse } from '../lib/load';
import { validateCourse } from '../lib/validate';

configureScheduler({ fuzz: false });
const NOW = Date.UTC(2026, 5, 1, 9);

describe.each(COURSES)('%s course', (course) => {
  const loaded = loadCourse(course);
  const { bundle } = loaded;
  const dialects = course === 'sq' ? (['standard', 'gheg'] as const) : (['standard'] as const);

  test('passes validation', () => {
    const errors = validateCourse(loaded, { skipAudio: true }).filter((i) => i.level === 'error');
    expect(errors).toEqual([]);
  });

  test('has six core units', () => {
    expect(bundle.units.filter((u) => !u.optional)).toHaveLength(6);
  });

  test('the first lessons are tap-only', () => {
    for (const lesson of Object.values(bundle.lessons).slice(0, TAP_ONLY_LESSONS)) {
      for (const e of lesson.exercises) {
        expect(e.type).not.toBe('speak');
        if (e.type === 'translate') expect(e.input).toBe('tiles');
        if (e.type === 'listen_type') expect(e.input).toBe('tiles');
      }
    }
  });

  test.each(dialects)('every exercise resolves and its model answer is accepted (%s)', (dialect) => {
    for (const lesson of Object.values(bundle.lessons)) {
      for (const spec of lesson.exercises) {
        for (const audio of [true, false]) {
          const exercise = resolveExercise(spec, { bundle, dialect, hasAudio: () => audio });
          if (exercise.kind === 'match') continue;
          const value =
            exercise.kind === 'choice' || exercise.kind === 'listen_choose'
              ? exercise.correct
              : exercise.kind === 'fill_blank'
                ? exercise.answer.primary
                : solutionText(exercise);
          const result = evaluate(exercise, value);
          if (!result.correct) throw new Error(`${lesson.id}: model answer rejected for ${JSON.stringify(spec)}`);
          // Tile exercises must offer every word of the answer.
          if ('tiles' in exercise && exercise.tiles.length) {
            const tiles = exercise.tiles.map((t) => t.toLowerCase());
            const need = exercise.answer.primary.split(/\s+/).map((w) => w.replace(/^[.,!?;:"“”„()…–—]+|[.,!?;:"“”„()…–—]+$/g, '').toLowerCase()).filter(Boolean);
            for (const word of need) {
              if (!tiles.includes(word)) throw new Error(`${lesson.id}: tile "${word}" missing for ${exercise.answer.primary}`);
            }
          }
        }
      }
    }
  });

  test('every unit has a usable checkpoint', () => {
    for (const unit of bundle.units) {
      const specs = checkpointSession(bundle, unit.id, NOW);
      expect(specs.length).toBeGreaterThanOrEqual(MIN_EXERCISES);
      expect(specs.length).toBeLessThanOrEqual(MAX_EXERCISES + 3);
    }
  });

  test('review and weak-word sessions are built from what was learned', () => {
    const lessonId = Object.keys(bundle.lessons)[0];
    const words = Object.values(bundle.words).slice(0, 8);
    const cards = Object.fromEntries(
      words.map((w, i) => {
        let card = reviewCard(newCard(cardKey(w, 'standard'), course, NOW - 86400000 * 3), 'good', NOW - 86400000 * 3);
        if (i % 2) card = reviewCard(card, 'again', NOW - 86400000 * 2);
        return [card.key, card];
      }),
    );
    const done = { [lessonId]: { done: 1 } };
    const review = practiceSession('review', bundle, cards, done, 'standard', NOW);
    expect(review.length).toBeGreaterThanOrEqual(4);
    const weak = practiceSession('weak', bundle, cards, done, 'standard', NOW);
    expect(weak.length).toBeGreaterThanOrEqual(1);
    expect(practiceSession('review', bundle, {}, done, 'standard', NOW)).toEqual([]);
    for (const spec of [...review, ...weak]) {
      expect(() => resolveExercise(spec, { bundle, dialect: 'standard', hasAudio: () => true })).not.toThrow();
    }
  });
});
