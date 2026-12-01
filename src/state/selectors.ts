import { useMemo } from 'react';
import { getCourse } from '../content';
import type { CourseBundle } from '../content/types';
import { buildPath, courseCards, dueWords, weakWords, type UnitSection } from '../engine/path';
import { useAppState } from './hooks';

export function useCourse(): CourseBundle | null {
  const course = useAppState((s) => s.settings.course);
  return useMemo(() => (course ? getCourse(course) : null), [course]);
}

export function usePath(): UnitSection[] {
  const bundle = useCourse();
  const lessons = useAppState((s) => s.lessons);
  const dialect = useAppState((s) => s.settings.dialect);
  return useMemo(() => (bundle ? buildPath(bundle, lessons, dialect) : []), [bundle, lessons, dialect]);
}

export interface ReviewCounts {
  due: number;
  weak: number;
  learned: number;
}

export function useReviewCounts(): ReviewCounts {
  const bundle = useCourse();
  const cards = useAppState((s) => s.cards);
  const dialect = useAppState((s) => s.settings.dialect);
  return useMemo(() => {
    if (!bundle) return { due: 0, weak: 0, learned: 0 };
    const now = Date.now();
    return {
      due: dueWords(bundle, cards, dialect, now, 999).length,
      weak: weakWords(bundle, cards, dialect, now, 999).length,
      learned: courseCards(bundle, cards).filter((c) => c.reps > 0 && !c.key.includes('.tag.')).length,
    };
  }, [bundle, cards, dialect]);
}
