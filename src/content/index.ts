import { AUDIO, HUMAN_AUDIO } from './generated/audio';
import { BUNDLES } from './generated';
import type { CourseBundle, CourseId, Unit } from './types';

export const COURSE_IDS = Object.keys(BUNDLES) as CourseId[];

export function getCourse(id: CourseId): CourseBundle {
  const bundle = BUNDLES[id];
  if (!bundle) throw new Error(`Course ${id} is not bundled`);
  return bundle;
}

export function hasAudio(key: string): boolean {
  return key in AUDIO;
}

export function audioSource(key: string): number | undefined {
  return AUDIO[key];
}

export function isHumanAudio(key: string): boolean {
  return HUMAN_AUDIO.has(key);
}

export function lessonsOfUnit(bundle: CourseBundle, unit: Unit): string[] {
  return unit.skills.flatMap((id) => bundle.skills[id].lessons);
}

export function unitOfLesson(bundle: CourseBundle, lessonId: string): Unit | undefined {
  const skill = bundle.lessons[lessonId]?.skill;
  return bundle.units.find((u) => u.skills.includes(skill));
}
