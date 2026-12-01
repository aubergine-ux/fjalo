import { checkAnswer, checkChoice, type CheckResult } from './check';
import type { Resolved } from './resolve';

/**
 * Judges the learner's answer for an exercise. `value` is the typed text, the
 * tapped tiles joined by spaces, or the id of the chosen option.
 */
export function evaluate(exercise: Resolved, value: string): CheckResult {
  switch (exercise.kind) {
    case 'translate':
    case 'listen_type':
    case 'reorder':
    case 'speak':
      return checkAnswer(value, exercise.answer);
    case 'choice':
    case 'listen_choose': {
      const right = exercise.options.find((o) => o.id === exercise.correct);
      const ok = value === exercise.correct;
      return {
        correct: ok,
        verdict: ok ? 'exact' : 'wrong',
        expected: right?.label ?? '',
        matched: ok ? right?.label : undefined,
      };
    }
    case 'fill_blank':
      return exercise.options
        ? checkChoice(value, exercise.answer.primary, exercise.explain)
        : checkAnswer(value, exercise.answer);
    case 'match':
      return { correct: true, verdict: 'exact', expected: '' };
  }
}

/** The full correct sentence to show in feedback. */
export function solutionText(exercise: Resolved): string {
  switch (exercise.kind) {
    case 'fill_blank':
      return `${exercise.before}${exercise.answer.primary}${exercise.after}`;
    case 'choice':
    case 'listen_choose':
      return exercise.options.find((o) => o.id === exercise.correct)?.label ?? '';
    case 'match':
      return '';
    default:
      return exercise.answer.primary;
  }
}
