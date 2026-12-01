import type { ExerciseSpec, Sentence, Word } from '../content/types';
import { mulberry32, shuffle, tokens } from './text';

export const MIN_EXERCISES = 5;
export const MAX_EXERCISES = 15;
/** Number of lessons at the start of a course that never ask the learner to type. */
export const TAP_ONLY_LESSONS = 4;

export interface PlanInput {
  /** Stable seed text, normally the lesson id, so builds are reproducible. */
  seed: string;
  /** New words introduced by the lesson. */
  words: Word[];
  sentences: Sentence[];
  /** Hand-written exercises (grammar drills). They are always kept. */
  extra: ExerciseSpec[];
  /** Other words the learner already knows, used as wrong options. */
  pool: Word[];
  /**
   * False for a course's first lessons: beginners answer by tapping (tiles, choices, pairs)
   * and are not asked to type until they have seen how the language is spelled.
   */
  typing?: boolean;
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function distractors(target: Word, candidates: Word[], rand: () => number, count = 2): string[] {
  const samePos = candidates.filter((w) => w.id !== target.id && w.pos === target.pos);
  const others = candidates.filter((w) => w.id !== target.id && w.pos !== target.pos);
  const seen = new Set<string>([target.en[0]]);
  const out: string[] = [];
  for (const w of [...shuffle(samePos, rand), ...shuffle(others, rand)]) {
    if (seen.has(w.en[0])) continue;
    seen.add(w.en[0]);
    out.push(w.id);
    if (out.length === count) break;
  }
  return out;
}

const SENTENCE_CYCLE = ['to-en-tiles', 'to-target-tiles', 'listen', 'reorder', 'to-target-type', 'to-en-type'] as const;

/**
 * Builds the exercise list for a lesson from the words and sentences it teaches.
 * New words are introduced with matching and choosing before sentences ask for typing.
 */
export function planLesson(input: PlanInput): ExerciseSpec[] {
  const rand = mulberry32(hash(input.seed));
  const { words, sentences, extra } = input;
  const candidates = [...words, ...input.pool];
  const intro: ExerciseSpec[] = [];
  const practice: ExerciseSpec[] = [];

  for (let i = 0; i < words.length; i += 5) {
    const group = words.slice(i, i + 5);
    if (group.length >= 3) intro.push({ type: 'match', words: group.map((w) => w.id) });
  }

  // Matching covers every new word; four of them also get a closer look on their own.
  words.slice(0, 4).forEach((w, i) => {
    const options = distractors(w, candidates, rand);
    if (options.length < 2) return;
    const kind = i % 3;
    if (kind === 0) intro.push({ type: 'choice', item: w.id, direction: 'to-en', options });
    else if (kind === 1) intro.push({ type: 'listen_choose', item: w.id, options });
    else intro.push({ type: 'choice', item: w.id, direction: 'to-target', options });
  });

  let spoken = false;
  sentences.forEach((s, i) => {
    const length = tokens(s.text).length;
    const mode = SENTENCE_CYCLE[(i + (hash(input.seed) % SENTENCE_CYCLE.length)) % SENTENCE_CYCLE.length];
    if (input.typing === false) {
      const kind = i % 4;
      if (kind === 0) practice.push({ type: 'translate', item: s.id, direction: 'to-en', input: 'tiles' });
      else if (kind === 1) practice.push({ type: 'listen_type', item: s.id, input: 'tiles' });
      else if (kind === 2) practice.push({ type: 'translate', item: s.id, direction: 'to-target', input: 'tiles' });
      else practice.push(length >= 3 ? { type: 'reorder', item: s.id } : { type: 'listen_type', item: s.id, input: 'tiles' });
      return;
    }
    if (length < 2) {
      practice.push(
        i % 2 === 0
          ? { type: 'translate', item: s.id, direction: 'to-target', input: 'type' }
          : { type: 'listen_type', item: s.id },
      );
      return;
    }
    switch (mode) {
      case 'to-en-tiles':
        practice.push({ type: 'translate', item: s.id, direction: 'to-en', input: 'tiles' });
        break;
      case 'to-target-tiles':
        practice.push({ type: 'translate', item: s.id, direction: 'to-target', input: 'tiles' });
        break;
      case 'listen':
        practice.push({ type: 'listen_type', item: s.id });
        break;
      case 'reorder':
        practice.push(
          length >= 3 ? { type: 'reorder', item: s.id } : { type: 'translate', item: s.id, direction: 'to-target', input: 'tiles' },
        );
        break;
      case 'to-target-type':
        practice.push({ type: 'translate', item: s.id, direction: 'to-target', input: 'type' });
        break;
      case 'to-en-type':
        practice.push({ type: 'translate', item: s.id, direction: 'to-en', input: 'type' });
        break;
    }
    if (!spoken && length >= 2 && length <= 5 && i >= 1) {
      practice.push({ type: 'speak', item: s.id });
      spoken = true;
    }
  });

  // Spread the hand-written drills through the practice half instead of bunching them at the end.
  const merged: ExerciseSpec[] = [...practice];
  extra.forEach((e, i) => {
    const at = Math.min(merged.length, Math.round(((i + 1) * (merged.length + 1)) / (extra.length + 1)));
    merged.splice(at + i, 0, e);
  });

  const room = Math.max(0, MAX_EXERCISES - extra.length);
  const generated = [...intro, ...merged.filter((e) => !extra.includes(e))];
  if (generated.length > room) {
    const keep = new Set(generated.slice(0, room));
    return [...intro, ...merged].filter((e) => extra.includes(e) || keep.has(e));
  }
  return [...intro, ...merged];
}

export interface PracticeInput {
  seed: string;
  /** Words to practise, most urgent first. */
  words: Word[];
  /** Sentences the learner has already met. */
  knownSentences: Sentence[];
  pool: Word[];
  size?: number;
}

/** Builds a review or weak-word session: one exercise per word, preferring a sentence that uses it. */
export function planPractice(input: PracticeInput): ExerciseSpec[] {
  const rand = mulberry32(hash(input.seed));
  const size = input.size ?? 12;
  const out: ExerciseSpec[] = [];
  const usedSentences = new Set<string>();
  const leftover: Word[] = [];

  input.words.slice(0, size).forEach((w, i) => {
    const sentence = shuffle(
      input.knownSentences.filter((s) => s.words.includes(w.id) && !usedSentences.has(s.id)),
      rand,
    )[0];
    if (sentence && tokens(sentence.text).length >= 2) {
      usedSentences.add(sentence.id);
      const kind = i % 4;
      if (kind === 0) out.push({ type: 'translate', item: sentence.id, direction: 'to-target', input: 'tiles' });
      else if (kind === 1) out.push({ type: 'listen_type', item: sentence.id });
      else if (kind === 2) out.push({ type: 'translate', item: sentence.id, direction: 'to-en', input: 'type' });
      else out.push({ type: 'translate', item: sentence.id, direction: 'to-target', input: 'type' });
      return;
    }
    leftover.push(w);
    const options = distractors(w, [...input.words, ...input.pool], rand);
    if (options.length >= 2) {
      out.push(
        i % 2 === 0
          ? { type: 'choice', item: w.id, direction: 'to-target', options }
          : { type: 'listen_choose', item: w.id, options },
      );
    } else {
      out.push({ type: 'translate', item: w.id, direction: 'to-target', input: 'type' });
    }
  });

  if (leftover.length >= 3) out.unshift({ type: 'match', words: leftover.slice(0, 5).map((w) => w.id) });
  return out.slice(0, MAX_EXERCISES);
}

/** Checkpoint test for a unit: a sample of its sentences with no word introductions. */
export function planCheckpoint(seed: string, sentences: Sentence[], drills: ExerciseSpec[], size = 14): ExerciseSpec[] {
  const rand = mulberry32(hash(seed));
  const picked = shuffle(sentences.filter((s) => tokens(s.text).length >= 2), rand).slice(0, size - Math.min(4, drills.length));
  const out: ExerciseSpec[] = picked.map((s, i) => {
    const kind = i % 4;
    if (kind === 0) return { type: 'translate', item: s.id, direction: 'to-target', input: 'type' };
    if (kind === 1) return { type: 'listen_type', item: s.id };
    if (kind === 2) return { type: 'translate', item: s.id, direction: 'to-en', input: 'type' };
    return { type: 'translate', item: s.id, direction: 'to-target', input: 'tiles' };
  });
  return shuffle([...out, ...shuffle(drills, rand).slice(0, 4)], rand);
}
