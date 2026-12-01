import { hasAudio } from './index';
import type { CourseBundle } from './types';

export interface ContentStatus {
  total: number;
  reviewed: number;
  gheg: { total: number; reviewed: number; recorded: number };
}

/** How much of a course a native speaker has reviewed. Everything else is a draft. */
export function contentStatus(bundle: CourseBundle): ContentStatus {
  const status: ContentStatus = { total: 0, reviewed: 0, gheg: { total: 0, reviewed: 0, recorded: 0 } };
  for (const item of [...Object.values(bundle.words), ...Object.values(bundle.sentences)]) {
    status.total++;
    if (item.review.status === 'reviewed') status.reviewed++;
    if (item.gheg) {
      status.gheg.total++;
      if (item.gheg.review.status === 'reviewed') status.gheg.reviewed++;
      if (hasAudio(`${item.id}.gheg`)) status.gheg.recorded++;
    }
  }
  return status;
}

/** The Gheg course stays in beta until a native Gheg speaker has reviewed all of it. */
export function ghegIsBeta(status: ContentStatus): boolean {
  return status.gheg.total === 0 || status.gheg.reviewed < status.gheg.total;
}
