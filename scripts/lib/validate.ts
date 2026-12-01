import type { ExerciseSpec, ReviewInfo, Variant } from '../../src/content/types';
import { MAX_EXERCISES, MIN_EXERCISES } from '../../src/engine/plan';
import { normalize, stripDiacritics, tokens } from '../../src/engine/text';
import { audioName, findAudio, type Issue, type LoadedCourse } from './load';

const BASE = 'abcdefghijklmnopqrstuvwxyz';
const ALPHABETS: Record<string, string> = {
  sq: BASE + 'ëç',
  sk: BASE + 'áäčďéíĺľňóôŕšťúýž',
  // Marks used by the Gheg spelling convention described in CONTENT_GUIDE.md.
  gheg: BASE + 'ëç' + 'âêîôûŷ',
};
const NEUTRAL = /[\s\d.,!?;:'"“”„()…–—\-]/;

const POS = new Set([
  'noun', 'verb', 'adjective', 'adverb', 'pronoun', 'numeral', 'preposition',
  'conjunction', 'particle', 'interjection', 'phrase', 'determiner',
]);

export interface ValidateOptions {
  /** Skip the check that every item has an audio file (used before audio is generated). */
  skipAudio?: boolean;
  contentDir?: string;
}

function badChars(text: string, alphabet: string): string[] {
  const bad = new Set<string>();
  for (const ch of text.toLowerCase()) {
    if (NEUTRAL.test(ch) || alphabet.includes(ch)) continue;
    bad.add(ch);
  }
  return [...bad];
}

export function validateCourse(loaded: LoadedCourse, options: ValidateOptions = {}): Issue[] {
  const { bundle, source, allowedTags, rawLessons } = loaded;
  const course = bundle.id;
  const issues: Issue[] = [...loaded.issues];
  const err = (id: string, message: string) =>
    issues.push({ level: 'error', course, where: `${source[id] ?? course} ${id}`.trim(), message });
  const warn = (id: string, message: string) =>
    issues.push({ level: 'warning', course, where: `${source[id] ?? course} ${id}`.trim(), message });

  const checkText = (id: string, label: string, text: string, alphabet: string) => {
    if (!text.trim()) return err(id, `${label} is empty`);
    if (text !== text.normalize('NFC')) err(id, `${label} is not NFC-normalized (combining marks instead of real letters)`);
    if (text !== text.trim() || /\s{2,}/.test(text)) err(id, `${label} has stray whitespace`);
    const bad = badChars(text, alphabet);
    if (bad.length) err(id, `${label} "${text}" has letters outside the ${course} alphabet: ${bad.join(' ')}`);
  };

  const checkReview = (id: string, r: ReviewInfo, label = 'review') => {
    if (r.status !== 'reviewed') return;
    if (!r.by || !r.date) err(id, `${label} is marked reviewed but has no reviewer name and date`);
    else if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date)) err(id, `${label} date must be YYYY-MM-DD`);
  };

  const checkTags = (id: string, tags: string[]) => {
    if (!tags.length) err(id, 'missing grammar tags');
    for (const t of tags) if (!allowedTags.has(t)) err(id, `unknown tag "${t}" (add it to course.yaml tags)`);
  };

  const checkVariant = (id: string, v: Variant | undefined, standard: string) => {
    if (!v) return;
    if (course !== 'sq') return err(id, 'only the Albanian course has Gheg variants');
    checkText(id, 'gheg text', v.text, ALPHABETS.gheg);
    for (const a of v.accept ?? []) checkText(id, 'gheg accepted answer', a, ALPHABETS.gheg);
    if (normalize(v.text) === normalize(standard)) err(id, 'gheg text is identical to the standard form; remove the variant');
    if (!v.patterns.length) err(id, 'gheg variant has no pattern tag');
    for (const p of v.patterns) if (!bundle.patterns[p]) err(id, `unknown dialect pattern "${p}"`);
    checkReview(id, v.review, 'gheg review');
  };

  // Known forms by their diacritic-free spelling, to catch dropped diacritics in sentences.
  const knownForms = new Set<string>();
  const byPlain = new Map<string, Set<string>>();
  const addForm = (text: string) => {
    for (const t of tokens(text)) {
      knownForms.add(t);
      const plain = stripDiacritics(t);
      if (!byPlain.has(plain)) byPlain.set(plain, new Set());
      byPlain.get(plain)!.add(t);
    }
  };

  const wordKeys = new Map<string, string>();
  for (const w of Object.values(bundle.words)) {
    checkText(w.id, 'text', w.text, ALPHABETS[course]);
    if (!w.en.length || w.en.some((e) => !e.trim())) err(w.id, 'missing English translation');
    if (!POS.has(w.pos)) err(w.id, `unknown part of speech "${w.pos}"`);
    if (w.pos === 'noun' && !w.gender) err(w.id, 'noun without gender');
    checkTags(w.id, w.tags);
    checkReview(w.id, w.review);
    checkVariant(w.id, w.gheg, w.text);
    for (const [name, form] of Object.entries(w.forms ?? {})) checkText(w.id, `form ${name}`, form, ALPHABETS[course]);
    const key = `${normalize(w.text)}|${w.pos}|${w.en[0]}`;
    if (wordKeys.has(key)) err(w.id, `duplicate of ${wordKeys.get(key)}`);
    wordKeys.set(key, w.id);
    addForm(w.text);
    Object.values(w.forms ?? {}).forEach(addForm);
  }

  const sentenceKeys = new Map<string, string>();
  for (const s of Object.values(bundle.sentences)) {
    checkText(s.id, 'text', s.text, ALPHABETS[course]);
    if (!s.en.trim()) err(s.id, 'missing English translation');
    for (const a of s.accept) {
      checkText(s.id, 'accepted answer', a, ALPHABETS[course]);
      if (normalize(a) === normalize(s.text)) err(s.id, `accepted answer "${a}" repeats the main text`);
    }
    for (const a of s.acceptEn) {
      if (normalize(a, 'en') === normalize(s.en, 'en')) err(s.id, `accepted English answer "${a}" repeats the main translation`);
    }
    if (new Set(s.accept.map((a) => normalize(a))).size !== s.accept.length) err(s.id, 'duplicate accepted answers');
    checkTags(s.id, s.tags);
    checkReview(s.id, s.review);
    checkVariant(s.id, s.gheg, s.text);
    for (const id of s.words) if (!bundle.words[id]) err(s.id, `links to unknown word ${id}`);
    if (!s.words.length) err(s.id, 'uses no word from the vocabulary (add the words or list them under "words")');
    for (const rule of s.feedback ?? []) {
      if (!rule.say?.trim()) err(s.id, 'feedback rule without text');
      for (const form of rule.when ?? []) {
        if (tokens(s.text).includes(normalize(form))) err(s.id, `feedback form "${form}" is part of the correct answer`);
      }
    }
    const key = normalize(s.text);
    if (sentenceKeys.has(key)) err(s.id, `duplicate sentence text (same as ${sentenceKeys.get(key)})`);
    sentenceKeys.set(key, s.id);
  }

  for (const s of Object.values(bundle.sentences)) {
    for (const t of tokens(s.text)) {
      if (knownForms.has(t)) continue;
      const candidates = byPlain.get(stripDiacritics(t));
      if (candidates && !candidates.has(t)) {
        err(s.id, `"${t}" looks like a known word with wrong diacritics (expected ${[...candidates].join(' / ')})`);
      }
    }
  }

  const usedItems = new Set<string>();
  const checkExercise = (lessonId: string, e: ExerciseSpec) => {
    const need = (id: string, kind?: 'word' | 'sentence') => {
      usedItems.add(id);
      const found = kind === 'word' ? bundle.words[id] : kind === 'sentence' ? bundle.sentences[id] : bundle.words[id] ?? bundle.sentences[id];
      if (!found) err(lessonId, `${e.type} refers to unknown ${kind ?? 'item'} ${id}`);
      return found;
    };
    if (e.type === 'match') {
      e.words.forEach((id) => need(id, 'word'));
      if (e.words.length < 3 || e.words.length > 6) err(lessonId, 'match needs 3 to 6 words');
      return;
    }
    const item = need(e.item);
    if (e.type === 'choice' || e.type === 'listen_choose') {
      e.options.forEach((id) => need(id));
      if (e.options.filter((o) => o !== e.item).length < 2) err(lessonId, `${e.type} needs at least two wrong options`);
    }
    if (e.type === 'fill_blank' || e.type === 'choose_ending') {
      if (item && !tokens(item.text).join(' ').includes(normalize(e.blank))) {
        err(lessonId, `blank "${e.blank}" does not occur in "${item.text}"`);
      }
      const options = e.options ?? [];
      if (e.type === 'choose_ending') {
        if (options.filter((o) => normalize(o) !== normalize(e.blank)).length < 2) err(lessonId, 'choose_ending needs at least two wrong options');
        if (!e.explain?.trim()) err(lessonId, 'choose_ending needs an explanation');
        if (!allowedTags.has(e.tag)) err(lessonId, `unknown tag "${e.tag}"`);
      }
      for (const o of options) checkText(lessonId, 'option', o, ALPHABETS[course]);
      if (e.tag && !allowedTags.has(e.tag)) err(lessonId, `unknown tag "${e.tag}"`);
    }
    if ((e.type === 'reorder' || e.type === 'speak') && item && !bundle.sentences[e.item]) {
      err(lessonId, `${e.type} needs a sentence, got a word`);
    }
  };

  for (const lesson of Object.values(bundle.lessons)) {
    const n = lesson.exercises.length;
    if (n < MIN_EXERCISES || n > MAX_EXERCISES) {
      err(lesson.id, `has ${n} exercises, expected ${MIN_EXERCISES} to ${MAX_EXERCISES}`);
    }
    lesson.exercises.forEach((e) => checkExercise(lesson.id, e));
    const raw = rawLessons[lesson.id];
    [...(raw?.words ?? []), ...(raw?.sentences ?? [])].forEach((id) => usedItems.add(id));
  }

  for (const unit of bundle.units) {
    if (!unit.skills.length) err(unit.id, 'unit has no skills');
  }
  for (const skill of Object.values(bundle.skills)) {
    if (!skill.lessons.length) err(skill.id, 'skill has no lessons');
    if (skill.tip && !bundle.tips[skill.tip]) err(skill.id, `unknown grammar tip ${skill.tip}`);
  }

  for (const tip of Object.values(bundle.tips)) {
    if (!tip.title || !tip.blocks.length) err(tip.id, 'tip needs a title and at least one block');
    checkReview(tip.id, tip.review);
    for (const block of tip.blocks) {
      const texts = 'p' in block ? [block.p] : 'example' in block ? [block.example] : block.table.rows.flat();
      for (const t of texts) {
        if ((t.match(/\{/g) ?? []).length !== (t.match(/\}/g) ?? []).length) err(tip.id, `unbalanced ending marker in "${t}"`);
      }
      if ('table' in block && block.table.rows.some((r) => r.length !== block.table.head.length)) {
        err(tip.id, 'table row width does not match its header');
      }
    }
  }
  for (const table of bundle.reference) {
    checkReview(table.id, table.review);
    if (table.rows.some((r) => r.length !== table.head.length)) err(table.id, 'table row width does not match its header');
  }

  for (const id of [...Object.keys(bundle.words), ...Object.keys(bundle.sentences)]) {
    if (!usedItems.has(id)) warn(id, 'is not used in any lesson');
  }

  // Audio. Standard forms must have a file; Gheg forms wait for human recordings.
  const names = new Map<string, string>();
  for (const item of [...Object.values(bundle.words), ...Object.values(bundle.sentences)]) {
    const name = audioName(item.id);
    if (names.has(name)) err(item.id, `audio file name collides with ${names.get(name)}`);
    names.set(name, item.id);
    if (!options.skipAudio && !findAudio(course, item.id, options.contentDir)) err(item.id, 'missing audio');
  }

  return issues;
}

export interface ReviewCounts {
  total: number;
  reviewed: number;
  draft: string[];
}

export interface ReviewReport {
  course: string;
  standard: ReviewCounts;
  gheg: ReviewCounts;
  ghegMissingAudio: string[];
}

export function reviewReport(loaded: LoadedCourse, contentDir?: string): ReviewReport {
  const { bundle } = loaded;
  const standard: ReviewCounts = { total: 0, reviewed: 0, draft: [] };
  const gheg: ReviewCounts = { total: 0, reviewed: 0, draft: [] };
  const ghegMissingAudio: string[] = [];
  const count = (bucket: ReviewCounts, id: string, r: ReviewInfo) => {
    bucket.total++;
    if (r.status === 'reviewed') bucket.reviewed++;
    else bucket.draft.push(id);
  };
  const items = [
    ...Object.values(bundle.words),
    ...Object.values(bundle.sentences),
  ];
  for (const item of items) {
    count(standard, item.id, item.review);
    if (item.gheg) {
      count(gheg, item.id, item.gheg.review);
      if (!findAudio(bundle.id, `${item.id}.gheg`, contentDir)) ghegMissingAudio.push(item.id);
    }
  }
  for (const tip of Object.values(bundle.tips)) count(tip.dialect === 'gheg' ? gheg : standard, tip.id, tip.review);
  for (const table of bundle.reference) count(standard, table.id, table.review);
  return { course: bundle.id, standard, gheg, ghegMissingAudio };
}
