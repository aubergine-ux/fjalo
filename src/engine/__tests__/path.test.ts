import type { CourseBundle } from '../../content/types';
import { buildPath, checkpointId, visibleUnits } from '../path';

const bundle = {
  id: 'sq',
  units: [
    { id: 'u1', title: 'One', description: '', skills: ['s1', 's2'] },
    { id: 'u-opt', title: 'Optional', description: '', skills: ['s4'], optional: true, dialect: 'standard' },
    { id: 'u-gheg', title: 'Gheg only', description: '', skills: ['s5'], optional: true, dialect: 'gheg' },
    { id: 'u2', title: 'Two', description: '', skills: ['s3'] },
  ],
  skills: {
    s1: { id: 's1', title: 'A', icon: 'x', lessons: ['l1', 'l2'] },
    s2: { id: 's2', title: 'B', icon: 'x', lessons: ['l3'] },
    s3: { id: 's3', title: 'C', icon: 'x', lessons: ['l4'] },
    s4: { id: 's4', title: 'D', icon: 'x', lessons: ['l5'] },
    s5: { id: 's5', title: 'E', icon: 'x', lessons: ['l6'] },
  },
} as unknown as CourseBundle;

const done = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, { done: 1 }]));
const statuses = (lessons: Record<string, { done: number }>, dialect: 'standard' | 'gheg' = 'standard') =>
  buildPath(bundle, lessons, dialect).map((u) => [u.unit.id, u.status, ...u.nodes.map((n) => n.status)].join(' '));

describe('learning path', () => {
  test('a new learner can start only the first skill', () => {
    expect(statuses({})).toEqual([
      'u1 available available locked locked',
      'u-opt locked locked locked',
      'u2 locked locked locked',
    ]);
  });

  test('skills open in order and point at the next lesson', () => {
    const path = buildPath(bundle, done('l1'), 'standard');
    expect(path[0].nodes[0]).toMatchObject({ status: 'available', lessonsDone: 1, lessonsTotal: 2, nextLesson: 'l2' });
    expect(path[0].nodes[1].status).toBe('locked');
    expect(statuses(done('l1', 'l2'))[0]).toBe('u1 available done available locked');
  });

  test('the checkpoint opens after every lesson and unlocks the next unit', () => {
    expect(statuses(done('l1', 'l2', 'l3'))[0]).toBe('u1 available done done available');
    const passed = statuses(done('l1', 'l2', 'l3', checkpointId('u1')));
    expect(passed[0]).toBe('u1 done done done done');
    expect(passed[1]).toBe('u-opt available available locked');
  });

  test('an optional unit does not block the next one', () => {
    const passed = statuses(done('l1', 'l2', 'l3', checkpointId('u1')));
    expect(passed[2]).toBe('u2 available available locked');
  });

  test('dialect units only show for their dialect', () => {
    expect(visibleUnits(bundle, 'standard').map((u) => u.id)).toEqual(['u1', 'u-opt', 'u2']);
    expect(visibleUnits(bundle, 'gheg').map((u) => u.id)).toEqual(['u1', 'u-gheg', 'u2']);
  });
});
