import type { ExerciseSpec } from '../content/types';
import type { Verdict } from './check';

export interface QueueEntry {
  /** Position of the exercise in the original lesson. */
  index: number;
  spec: ExerciseSpec;
  /** How many times the learner has already seen this exercise in this session. */
  attempts: number;
}

export interface Outcome {
  index: number;
  spec: ExerciseSpec;
  /** Verdict of the first attempt; later attempts only decide when the exercise leaves the queue. */
  first: Verdict;
  attempts: number;
}

export interface Session {
  total: number;
  queue: QueueEntry[];
  outcomes: Outcome[];
  mistakes: number;
  firstVerdicts: Record<number, Verdict>;
}

export function startSession(exercises: readonly ExerciseSpec[]): Session {
  return {
    total: exercises.length,
    queue: exercises.map((spec, index) => ({ index, spec, attempts: 0 })),
    outcomes: [],
    mistakes: 0,
    firstVerdicts: {},
  };
}

export function current(session: Session): QueueEntry | null {
  return session.queue[0] ?? null;
}

export function isFinished(session: Session): boolean {
  return session.queue.length === 0;
}

/** Share of exercises answered correctly so far, for the progress bar. */
export function progress(session: Session): number {
  return session.total === 0 ? 1 : session.outcomes.length / session.total;
}

/**
 * Records an answer for the current exercise. A wrong answer sends the exercise
 * to the end of the queue, so it comes back until the learner gets it right.
 */
export function answer(session: Session, verdict: Verdict): Session {
  const [head, ...rest] = session.queue;
  if (!head) return session;
  const attempts = head.attempts + 1;
  const firstVerdicts =
    head.index in session.firstVerdicts
      ? session.firstVerdicts
      : { ...session.firstVerdicts, [head.index]: verdict };
  if (verdict === 'wrong') {
    return {
      ...session,
      firstVerdicts,
      mistakes: session.mistakes + 1,
      queue: [...rest, { ...head, attempts }],
    };
  }
  return {
    ...session,
    firstVerdicts,
    queue: rest,
    outcomes: [...session.outcomes, { index: head.index, spec: head.spec, first: firstVerdicts[head.index], attempts }],
  };
}

/** Skips an exercise the device cannot run (for example speaking without speech recognition). */
export function skip(session: Session): Session {
  const [head, ...rest] = session.queue;
  if (!head) return session;
  return { ...session, total: session.total - 1, queue: rest };
}

export function accuracy(session: Session): number {
  const firsts = Object.values(session.firstVerdicts);
  if (!firsts.length) return 1;
  return firsts.filter((v) => v !== 'wrong').length / firsts.length;
}
