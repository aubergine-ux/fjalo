import { createEmptyCard, fsrs, generatorParameters, Rating, State, type Card, type FSRS, type Grade } from 'ts-fsrs';
import type { Verdict } from './check';

export type ReviewGrade = 'again' | 'hard' | 'good' | 'easy';

/** A scheduled memory item: a word, or a grammar pattern such as `sk:tag:case.accusative`. */
export interface CardState {
  key: string;
  course: string;
  due: number;
  stability: number;
  difficulty: number;
  elapsedDays: number;
  scheduledDays: number;
  learningSteps: number;
  reps: number;
  lapses: number;
  state: number;
  lastReview: number | null;
}

const GRADES: Record<ReviewGrade, Grade> = {
  again: Rating.Again,
  hard: Rating.Hard,
  good: Rating.Good,
  easy: Rating.Easy,
};

export const DAY_MS = 24 * 60 * 60 * 1000;

let scheduler: FSRS | null = null;

export function configureScheduler(options: { fuzz?: boolean; retention?: number } = {}): void {
  scheduler = fsrs(
    generatorParameters({
      enable_fuzz: options.fuzz ?? true,
      request_retention: options.retention ?? 0.9,
      maximum_interval: 365,
    }),
  );
}

function engine(): FSRS {
  if (!scheduler) configureScheduler();
  return scheduler as FSRS;
}

function toCard(c: CardState): Card {
  return {
    due: new Date(c.due),
    stability: c.stability,
    difficulty: c.difficulty,
    elapsed_days: c.elapsedDays,
    scheduled_days: c.scheduledDays,
    learning_steps: c.learningSteps,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state as State,
    last_review: c.lastReview ? new Date(c.lastReview) : undefined,
  };
}

function fromCard(key: string, course: string, c: Card): CardState {
  return {
    key,
    course,
    due: c.due.getTime(),
    stability: c.stability,
    difficulty: c.difficulty,
    elapsedDays: c.elapsed_days,
    scheduledDays: c.scheduled_days,
    learningSteps: c.learning_steps,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state,
    lastReview: c.last_review ? c.last_review.getTime() : null,
  };
}

export function newCard(key: string, course: string, now: number): CardState {
  return fromCard(key, course, createEmptyCard(new Date(now)));
}

export function reviewCard(card: CardState, grade: ReviewGrade, now: number): CardState {
  const next = engine().next(toCard(card), new Date(now), GRADES[grade]);
  return fromCard(card.key, card.course, next.card);
}

/** Probability (0 to 1) that the learner still remembers the item right now. */
export function retrievability(card: CardState, now: number): number {
  if (card.state === State.New || !card.lastReview) return 0;
  return engine().get_retrievability(toCard(card), new Date(now), false);
}

/** Strength bars shown in the word list: 0 (new) to 4 (strong). */
export function strength(card: CardState | undefined, now: number): 0 | 1 | 2 | 3 | 4 {
  if (!card || card.reps === 0) return 0;
  if (card.state !== State.Review) return 1;
  const r = retrievability(card, now);
  if (r < 0.8) return 1;
  if (card.stability < 4) return 2;
  if (card.stability < 21) return 3;
  return 4;
}

export function isDue(card: CardState, now: number): boolean {
  return card.reps > 0 && card.due <= now;
}

export function dueCards(cards: readonly CardState[], now: number, limit = 20): CardState[] {
  return cards
    .filter((c) => isDue(c, now))
    .sort((a, b) => a.due - b.due)
    .slice(0, limit);
}

/** Items the learner keeps getting wrong, whether or not they are due. */
export function weakCards(cards: readonly CardState[], now: number, limit = 20): CardState[] {
  return cards
    .filter((c) => c.reps > 0)
    .map((c) => ({ c, score: weakness(c, now) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.c);
}

function weakness(card: CardState, now: number): number {
  const forgotten = 1 - retrievability(card, now);
  const lapseRate = card.lapses / Math.max(card.reps, 1);
  const hard = Math.max(0, (card.difficulty - 5) / 5);
  const score = forgotten * 0.5 + lapseRate * 0.3 + hard * 0.2;
  return score > 0.12 || card.lapses > 0 ? score : 0;
}

/** Maps how an exercise went to an FSRS grade. */
export function gradeFor(verdict: Verdict, attempts: number): ReviewGrade {
  if (verdict === 'wrong' || attempts > 1) return 'again';
  if (verdict === 'typo') return 'hard';
  return 'good';
}
