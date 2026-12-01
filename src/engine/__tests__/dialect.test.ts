import type { CourseBundle, Sentence, Word } from '../../content/types';
import { checkAnswer } from '../check';
import { evaluate } from '../evaluate';
import { cardKey, formOf, resolveExercise, type ResolveContext } from '../resolve';
import { mulberry32 } from '../text';

const review = { status: 'draft' as const };

const emer: Word = {
  id: 'sq.w.emer', text: 'emër', en: ['name'], pos: 'noun', gender: 'm', forms: { def_acc: 'emrin' }, tags: [], review,
  gheg: { text: 'emën', patterns: ['rhotacism'], note: 'Gheg keeps n.', review },
};
const po: Word = { id: 'sq.w.po', text: 'po', en: ['yes'], pos: 'particle', tags: [], review };
const jo: Word = { id: 'sq.w.jo', text: 'jo', en: ['no'], pos: 'particle', tags: [], review };
const name: Sentence = {
  id: 'sq.s.name', text: 'Si e ke emrin?', en: 'What is your name?', accept: ['Si quhesh?'], acceptEn: [],
  words: ['sq.w.emer'], tags: [], review,
  feedback: [{ when: ['emri'], say: 'Use emrin, not {given}.' }],
  gheg: { text: 'Qysh e ki emnin?', accept: ['Si e ki emnin?'], patterns: ['lexical'], review },
};
const yes: Sentence = { id: 'sq.s.yes', text: 'Po, faleminderit.', en: 'Yes, thank you.', accept: [], acceptEn: [], words: ['sq.w.po'], tags: [], review };

const bundle = {
  id: 'sq', names: [], alphabetExtra: ['ë', 'ç'],
  words: { [emer.id]: emer, [po.id]: po, [jo.id]: jo },
  sentences: { [name.id]: name, [yes.id]: yes },
} as unknown as CourseBundle;

const ctx = (dialect: 'standard' | 'gheg', audio: string[] = ['sq.s.name', 'sq.s.yes', 'sq.w.emer']): ResolveContext => ({
  bundle, dialect, hasAudio: (k) => audio.includes(k), rand: mulberry32(1),
});

describe('dialect forms', () => {
  test('shared items are identical in both dialects', () => {
    expect(formOf(yes, 'gheg')).toMatchObject({ text: 'Po, faleminderit.', varies: false, audio: 'sq.s.yes', other: [] });
    expect(cardKey(po, 'gheg')).toBe(cardKey(po, 'standard'));
  });

  test('items that differ get the Gheg form, its own audio key and its own card', () => {
    const form = formOf(name, 'gheg');
    expect(form).toMatchObject({ text: 'Qysh e ki emnin?', audio: 'sq.s.name.gheg', varies: true, otherText: 'Si e ke emrin?' });
    expect(form.other).toEqual(['Si e ke emrin?', 'Si quhesh?']);
    expect(cardKey(emer, 'gheg')).toBe('sq.w.emer@gheg');
    expect(cardKey(emer, 'standard')).toBe('sq.w.emer');
  });

  test('the standard course keeps Gheg forms as accepted answers', () => {
    expect(formOf(name, 'standard').other).toEqual(['Qysh e ki emnin?', 'Si e ki emnin?']);
  });
});

describe('answer checking across dialects', () => {
  const spec = { type: 'translate', item: 'sq.s.name', direction: 'to-target', input: 'type' } as const;

  test('in the Gheg course, Gheg is right and standard is accepted with a note', () => {
    const exercise = resolveExercise(spec, ctx('gheg'));
    expect(evaluate(exercise, 'Qysh e ki emnin')).toMatchObject({ correct: true, verdict: 'exact' });
    expect(evaluate(exercise, 'Si e ki emnin')).toMatchObject({ correct: true, verdict: 'alternative' });
    const standard = evaluate(exercise, 'Si e ke emrin?');
    expect(standard).toMatchObject({ correct: true, verdict: 'other_dialect', expected: 'Qysh e ki emnin?', matched: 'Si e ke emrin?' });
    expect(evaluate(exercise, 'si quhesh')).toMatchObject({ correct: true, verdict: 'other_dialect' });
  });

  test('in the standard course, standard is right and Gheg is accepted with a note', () => {
    const exercise = resolveExercise(spec, ctx('standard'));
    expect(evaluate(exercise, 'si e ke emrin')).toMatchObject({ correct: true, verdict: 'exact' });
    expect(evaluate(exercise, 'qysh e ki emnin')).toMatchObject({ correct: true, verdict: 'other_dialect', expected: 'Si e ke emrin?' });
  });

  test('a valid form of either dialect is never a hard error, even without diacritics', () => {
    const spec2 = { lang: 'sq' as const, primary: 'Ai është mësues.', otherDialect: ['Ai âsht mësues.'] };
    expect(checkAnswer('ai asht mesues', spec2)).toMatchObject({ correct: true, verdict: 'other_dialect' });
    expect(checkAnswer('ai eshte mesues', spec2)).toMatchObject({ correct: true, verdict: 'diacritics' });
  });

  test('real mistakes are still mistakes', () => {
    const exercise = resolveExercise(spec, ctx('standard'));
    const r = evaluate(exercise, 'Si e ke emri?');
    expect(r.correct).toBe(false);
    expect(r.explanation).toBe('Use emrin, not emri.');
  });
});

describe('Gheg audio', () => {
  test('a Gheg item without a recording is shown as text instead of playing standard audio', () => {
    const listen = resolveExercise({ type: 'listen_type', item: 'sq.s.name' }, ctx('gheg'));
    expect(listen.kind).toBe('translate');
    expect(listen.audioMissing).toBe(true);
    const shown = resolveExercise({ type: 'translate', item: 'sq.s.name', direction: 'to-en', input: 'type' }, ctx('gheg'));
    expect(shown.kind === 'translate' && shown.audio).toBeUndefined();
  });

  test('once a recording exists it is used', () => {
    const listen = resolveExercise({ type: 'listen_type', item: 'sq.s.name' }, ctx('gheg', ['sq.s.name.gheg']));
    expect(listen).toMatchObject({ kind: 'listen_type', audio: 'sq.s.name.gheg' });
  });

  test('shared items keep their standard audio in the Gheg course', () => {
    const listen = resolveExercise({ type: 'listen_type', item: 'sq.s.yes' }, ctx('gheg'));
    expect(listen).toMatchObject({ kind: 'listen_type', audio: 'sq.s.yes' });
  });

  test('a listening unit can pin the other dialect without touching word cards', () => {
    const pinned = resolveExercise(
      { type: 'translate', item: 'sq.s.name', direction: 'to-en', input: 'type', dialect: 'gheg' },
      ctx('standard'),
    );
    expect(pinned).toMatchObject({ kind: 'translate', prompt: 'Qysh e ki emnin?', cards: [] });
  });
});
