import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadCourse } from '../lib/load';
import { reviewReport, validateCourse } from '../lib/validate';

const COURSE = `
id: sk
version: 1
name: Slovak
special_keys: [á, č]
units:
  - id: sk.u.test
    dir: 01-test
    title: Test
tags: [greeting, case.accusative, noun.fem, verb.present]
`;

const WORDS = `
- { id: sk.w.kniha, text: kniha, en: [book], pos: noun, gender: f, forms: { acc_sg: knihu }, tags: [noun.fem] }
- { id: sk.w.citam, text: čítam, en: [I read], pos: verb, tags: [verb.present] }
- { id: sk.w.mam, text: mám, en: [I have], pos: verb, tags: [verb.present] }
- { id: sk.w.ahoj, text: ahoj, en: [hi], pos: interjection, tags: [greeting] }
`;

const SENTENCES = `
- { id: sk.s.t-1, text: Čítam knihu., en: I am reading a book., tags: [case.accusative] }
- { id: sk.s.t-2, text: Mám knihu., en: I have a book., tags: [case.accusative] }
- { id: sk.s.t-3, text: "Ahoj!", en: "Hi!", tags: [greeting] }
`;

const LESSONS = `
skills:
  - id: sk.sk.test
    title: Test
    lessons:
      - id: sk.l.test-1
        words: [sk.w.kniha, sk.w.citam, sk.w.mam, sk.w.ahoj]
        sentences: [sk.s.t-1, sk.s.t-2, sk.s.t-3]
        exercises:
          - { type: choose_ending, item: sk.s.t-1, blank: knihu, options: [kniha, knihy], tag: case.accusative, explain: "Accusative: knihu." }
`;

function fixture(overrides: Partial<Record<'course' | 'words' | 'sentences' | 'lessons', string>> = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fjalo-content-'));
  const unit = path.join(dir, 'sk', 'units', '01-test');
  fs.mkdirSync(unit, { recursive: true });
  fs.writeFileSync(path.join(dir, 'sk', 'course.yaml'), overrides.course ?? COURSE);
  fs.writeFileSync(path.join(unit, 'words.yaml'), overrides.words ?? WORDS);
  fs.writeFileSync(path.join(unit, 'sentences.yaml'), overrides.sentences ?? SENTENCES);
  fs.writeFileSync(path.join(unit, 'lessons.yaml'), overrides.lessons ?? LESSONS);
  return dir;
}

function errors(dir: string, skipAudio = true): string[] {
  return validateCourse(loadCourse('sk', dir), { skipAudio, contentDir: dir })
    .filter((i) => i.level === 'error')
    .map((i) => i.message);
}

describe('content validation', () => {
  test('a well-formed course passes', () => {
    expect(errors(fixture())).toEqual([]);
  });

  test('sentences are linked to vocabulary through word forms', () => {
    const { bundle } = loadCourse('sk', fixture());
    expect(bundle.sentences['sk.s.t-1'].words).toEqual(['sk.w.citam', 'sk.w.kniha']);
  });

  test('missing translation is reported', () => {
    const dir = fixture({ sentences: SENTENCES.replace('en: I have a book.', 'en: ""') });
    expect(errors(dir)).toContain('missing English translation');
  });

  test('missing grammar tags are reported', () => {
    const dir = fixture({ sentences: SENTENCES.replace('tags: [greeting] }', 'tags: [] }') });
    expect(errors(dir)).toContain('missing grammar tags');
  });

  test('unknown tags are reported', () => {
    const dir = fixture({ words: WORDS.replace('tags: [greeting]', 'tags: [greting]') });
    expect(errors(dir).some((m) => m.includes('unknown tag "greting"'))).toBe(true);
  });

  test('letters from another alphabet are reported', () => {
    const dir = fixture({ sentences: SENTENCES.replace('Mám knihu.', 'Mám knihů.') });
    expect(errors(dir).some((m) => m.includes('outside the sk alphabet'))).toBe(true);
  });

  test('dropped diacritics on a known word are reported', () => {
    const dir = fixture({ sentences: SENTENCES.replace('Čítam knihu.', 'Citam knihu.') });
    expect(errors(dir).some((m) => m.includes('wrong diacritics'))).toBe(true);
  });

  test('decomposed characters are reported', () => {
    const dir = fixture({ sentences: SENTENCES.replace('Čítam', 'Čítam') });
    expect(errors(dir).some((m) => m.includes('NFC'))).toBe(true);
  });

  test('duplicate sentences and ids are reported', () => {
    const dup = fixture({ sentences: SENTENCES + '- { id: sk.s.t-4, text: "čítam knihu", en: I read a book., tags: [case.accusative] }\n' });
    expect(errors(dup).some((m) => m.includes('duplicate sentence text'))).toBe(true);
    const sameId = fixture({ sentences: SENTENCES + '- { id: sk.s.t-3, text: Ahoj ahoj, en: Hi hi, tags: [greeting] }\n' });
    expect(errors(sameId).some((m) => m.includes('duplicate id sk.s.t-3'))).toBe(true);
  });

  test('a blank that is not in the sentence is reported', () => {
    const dir = fixture({ lessons: LESSONS.replace('blank: knihu', 'blank: knihou') });
    expect(errors(dir).some((m) => m.includes('does not occur'))).toBe(true);
  });

  test('missing audio is an error unless skipped', () => {
    const dir = fixture();
    expect(errors(dir, false).filter((m) => m === 'missing audio')).toHaveLength(7);
    const audio = path.join(dir, 'audio', 'tts', 'sk');
    fs.mkdirSync(audio, { recursive: true });
    for (const name of ['sk_w_kniha', 'sk_w_citam', 'sk_w_mam', 'sk_w_ahoj', 'sk_s_t_1', 'sk_s_t_2', 'sk_s_t_3']) {
      fs.writeFileSync(path.join(audio, `${name}.mp3`), '');
    }
    expect(errors(dir, false)).toEqual([]);
  });

  test('reviewed needs a named reviewer and a date', () => {
    const bare = fixture({ words: WORDS.replace('tags: [greeting] }', 'tags: [greeting], review: reviewed }') });
    expect(errors(bare).some((m) => m.includes('no reviewer name and date'))).toBe(true);
    const named = fixture({
      words: WORDS.replace('tags: [greeting] }', 'tags: [greeting], review: { status: reviewed, by: Jana N., date: 2026-11-02 } }'),
    });
    expect(errors(named)).toEqual([]);
    const report = reviewReport(loadCourse('sk', named), named);
    expect(report.standard.total).toBe(7);
    expect(report.standard.reviewed).toBe(1);
    expect(report.standard.draft).not.toContain('sk.w.ahoj');
  });

  test('items are draft by default', () => {
    const report = reviewReport(loadCourse('sk', fixture()));
    expect(report.standard.reviewed).toBe(0);
    expect(report.standard.draft).toHaveLength(7);
  });

  test('lessons outside 5 to 15 exercises are reported', () => {
    const dir = fixture({ lessons: LESSONS.replace('sentences: [sk.s.t-1, sk.s.t-2, sk.s.t-3]', 'sentences: []').replace('words: [sk.w.kniha, sk.w.citam, sk.w.mam, sk.w.ahoj]', 'words: []') });
    expect(errors(dir).some((m) => m.includes('exercises, expected 5 to 15'))).toBe(true);
  });
});
