import type { CourseBundle, Dialect, ExerciseSpec, Sentence, Unit, Word } from '../content/types';
import { planCheckpoint, planPractice } from './plan';
import { cardKey } from './resolve';
import { dueCards, weakCards, type CardState } from './srs';

export type NodeStatus = 'locked' | 'available' | 'done';

export interface SkillNode {
  kind: 'skill';
  id: string;
  title: string;
  icon: string;
  tip?: string;
  status: NodeStatus;
  lessonsDone: number;
  lessonsTotal: number;
  /** The lesson to start when the node is tapped. */
  nextLesson: string;
}

export interface CheckpointNode {
  kind: 'checkpoint';
  id: string;
  unit: string;
  status: NodeStatus;
}

export interface UnitSection {
  unit: Unit;
  index: number;
  status: NodeStatus;
  nodes: (SkillNode | CheckpointNode)[];
  lessonsDone: number;
  lessonsTotal: number;
}

export const checkpointId = (unitId: string) => `checkpoint:${unitId}`;

type Done = Record<string, { done: number } | undefined>;

/** Units that belong on the learner's path, given their dialect. */
export function visibleUnits(bundle: CourseBundle, dialect: Dialect): Unit[] {
  return bundle.units.filter((u) => !u.dialect || u.dialect === dialect);
}

/**
 * Works out what is locked, open and finished. Skills open one after another;
 * the checkpoint opens when every lesson of the unit is done, and passing it opens the next unit.
 * Optional units never block the ones after them.
 */
export function buildPath(bundle: CourseBundle, lessons: Done, dialect: Dialect): UnitSection[] {
  const isDone = (id: string) => (lessons[id]?.done ?? 0) > 0;
  let previousUnitPassed = true;
  return visibleUnits(bundle, dialect).map((unit, index) => {
    const unitOpen = previousUnitPassed;
    let previousSkillDone = true;
    let lessonsDone = 0;
    let lessonsTotal = 0;
    const nodes: (SkillNode | CheckpointNode)[] = unit.skills.map((id) => {
      const skill = bundle.skills[id];
      const done = skill.lessons.filter(isDone).length;
      const total = skill.lessons.length;
      lessonsDone += done;
      lessonsTotal += total;
      const open = unitOpen && previousSkillDone;
      const status: NodeStatus = done === total ? 'done' : open ? 'available' : 'locked';
      previousSkillDone = done === total;
      return {
        kind: 'skill',
        id,
        title: skill.title,
        icon: skill.icon,
        tip: skill.tip,
        status,
        lessonsDone: done,
        lessonsTotal: total,
        nextLesson: skill.lessons.find((l) => !isDone(l)) ?? skill.lessons[0],
      };
    });
    const allLessons = lessonsDone === lessonsTotal;
    const passed = isDone(checkpointId(unit.id));
    nodes.push({
      kind: 'checkpoint',
      id: checkpointId(unit.id),
      unit: unit.id,
      status: passed ? 'done' : unitOpen && allLessons ? 'available' : 'locked',
    });
    const status: NodeStatus = passed ? 'done' : unitOpen ? 'available' : 'locked';
    if (!unit.optional) previousUnitPassed = unitOpen && passed;
    return { unit, index, status, nodes, lessonsDone, lessonsTotal };
  });
}

/** Sentences from lessons the learner has finished. */
export function knownSentences(bundle: CourseBundle, lessons: Done): Sentence[] {
  const ids = new Set<string>();
  for (const lesson of Object.values(bundle.lessons)) {
    if (!(lessons[lesson.id]?.done ?? 0)) continue;
    for (const e of lesson.exercises) {
      if ('item' in e && bundle.sentences[e.item]) ids.add(e.item);
    }
  }
  return [...ids].map((id) => bundle.sentences[id]);
}

function wordsForCards(bundle: CourseBundle, cards: CardState[], dialect: Dialect): Word[] {
  const byKey = new Map<string, Word>();
  for (const w of Object.values(bundle.words)) byKey.set(cardKey(w, dialect), w);
  return cards.map((c) => byKey.get(c.key)).filter((w): w is Word => !!w);
}

export function courseCards(bundle: CourseBundle, cards: Record<string, CardState>): CardState[] {
  return Object.values(cards).filter((c) => c.course === bundle.id);
}

export function dueWords(bundle: CourseBundle, cards: Record<string, CardState>, dialect: Dialect, now: number, limit = 12): Word[] {
  return wordsForCards(bundle, dueCards(courseCards(bundle, cards), now, 200), dialect).slice(0, limit);
}

export function weakWords(bundle: CourseBundle, cards: Record<string, CardState>, dialect: Dialect, now: number, limit = 12): Word[] {
  return wordsForCards(bundle, weakCards(courseCards(bundle, cards), now, 200), dialect).slice(0, limit);
}

export function practiceSession(
  kind: 'review' | 'weak',
  bundle: CourseBundle,
  cards: Record<string, CardState>,
  lessons: Done,
  dialect: Dialect,
  now: number,
): ExerciseSpec[] {
  const words = kind === 'review' ? dueWords(bundle, cards, dialect, now) : weakWords(bundle, cards, dialect, now);
  if (!words.length) return [];
  return planPractice({
    seed: `${kind}:${Math.floor(now / 60000)}`,
    words,
    knownSentences: knownSentences(bundle, lessons),
    pool: Object.values(bundle.words).filter((w) => cards[cardKey(w, dialect)]),
  });
}

export function checkpointSession(bundle: CourseBundle, unitId: string, now: number): ExerciseSpec[] {
  const unit = bundle.units.find((u) => u.id === unitId);
  if (!unit) return [];
  const sentenceIds = new Set<string>();
  const drills: ExerciseSpec[] = [];
  for (const skillId of unit.skills) {
    for (const lessonId of bundle.skills[skillId].lessons) {
      for (const e of bundle.lessons[lessonId].exercises) {
        if (e.type === 'choose_ending' || e.type === 'fill_blank') drills.push(e);
        else if ('item' in e && bundle.sentences[e.item]) sentenceIds.add(e.item);
      }
    }
  }
  return planCheckpoint(`${unitId}:${Math.floor(now / 3600000)}`, [...sentenceIds].map((id) => bundle.sentences[id]), drills);
}
