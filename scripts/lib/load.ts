import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import type {
  CourseBundle,
  CourseId,
  DialectPattern,
  ExerciseSpec,
  GrammarTip,
  Lesson,
  ReferenceTable,
  ReviewInfo,
  Sentence,
  Skill,
  Unit,
  Variant,
  Word,
} from '../../src/content/types';
import { audioName } from '../../src/content/audioName';
import { planLesson, TAP_ONLY_LESSONS } from '../../src/engine/plan';

export { audioName };
import { normalize, tokens } from '../../src/engine/text';

export const CONTENT_DIR = path.resolve(__dirname, '../../content');
export const COURSES: CourseId[] = (['sq', 'sk'] as CourseId[]).filter((c) =>
  fs.existsSync(path.join(CONTENT_DIR, c, 'course.yaml')),
);

export interface Issue {
  level: 'error' | 'warning';
  course: string;
  where: string;
  message: string;
}

export interface RawLesson {
  id: string;
  words?: string[];
  sentences?: string[];
  exercises?: ExerciseSpec[];
}

export interface LoadedCourse {
  bundle: CourseBundle;
  /** Lessons as written, before exercises were generated. */
  rawLessons: Record<string, RawLesson>;
  /** File each item came from, for error messages. */
  source: Record<string, string>;
  issues: Issue[];
  allowedTags: Set<string>;
}

function readYaml<T>(file: string): T | undefined {
  if (!fs.existsSync(file)) return undefined;
  return parse(fs.readFileSync(file, 'utf8')) as T;
}

function review(raw: unknown): ReviewInfo {
  if (raw && typeof raw === 'object') {
    const r = raw as Record<string, unknown>;
    return {
      status: r.status === 'reviewed' ? 'reviewed' : 'draft',
      by: typeof r.by === 'string' ? r.by : undefined,
      date: r.date === undefined ? undefined : String(r.date).slice(0, 10),
    };
  }
  // A bare "reviewed" without a named reviewer is kept so the validator can reject it.
  return { status: raw === 'reviewed' ? 'reviewed' : 'draft' };
}

function variant(raw: any): Variant | undefined {
  if (!raw) return undefined;
  return {
    text: String(raw.text ?? ''),
    accept: raw.accept ?? undefined,
    patterns: raw.patterns ?? [],
    note: raw.note,
    review: review(raw.review),
  };
}

function list<T>(value: T[] | undefined | null): T[] {
  return Array.isArray(value) ? value : [];
}

/** Links a sentence to the vocabulary it uses by matching its tokens against known word forms. */
function linkWords(text: string, index: Map<string, string>): string[] {
  const toks = tokens(text);
  const found: string[] = [];
  for (let i = 0; i < toks.length; i++) {
    // Longest match first so multi-word entries such as "dobrý deň" win over their parts.
    for (let len = Math.min(3, toks.length - i); len >= 1; len--) {
      const id = index.get(toks.slice(i, i + len).join(' '));
      if (id) {
        if (!found.includes(id)) found.push(id);
        i += len - 1;
        break;
      }
    }
  }
  return found;
}

export function loadCourse(course: CourseId, contentDir = CONTENT_DIR): LoadedCourse {
  const dir = path.join(contentDir, course);
  const issues: Issue[] = [];
  const source: Record<string, string> = {};
  const issue = (where: string, message: string, level: Issue['level'] = 'error') =>
    issues.push({ level, course, where, message });

  const meta = readYaml<any>(path.join(dir, 'course.yaml'));
  if (!meta) throw new Error(`Missing ${course}/course.yaml`);

  const bundle: CourseBundle = {
    id: course,
    version: meta.version ?? 1,
    name: meta.name,
    alphabetExtra: list<string>(meta.special_keys),
    names: list<string>(meta.names),
    units: [],
    skills: {},
    lessons: {},
    words: {},
    sentences: {},
    tips: {},
    reference: [],
    patterns: {},
    notes: [],
  };
  const rawLessons: Record<string, RawLesson> = {};
  const allowedTags = new Set<string>(list<string>(meta.tags));

  const claim = (id: string, file: string): boolean => {
    if (!id) {
      issue(file, 'entry without an id');
      return false;
    }
    if (source[id]) {
      issue(file, `duplicate id ${id} (also in ${source[id]})`);
      return false;
    }
    source[id] = file;
    return true;
  };

  const unitLessons: { unit: Unit; rel: string; skills: any[] }[] = [];

  for (const u of list<any>(meta.units)) {
    const rel = `${course}/units/${u.dir}`;
    const unitDir = path.join(dir, 'units', u.dir);
    const unit: Unit = {
      id: u.id,
      title: u.title,
      description: u.description ?? '',
      skills: [],
      optional: u.optional || undefined,
      dialect: u.dialect,
    };
    claim(unit.id, `${course}/course.yaml`);
    bundle.units.push(unit);

    for (const w of list<any>(readYaml(path.join(unitDir, 'words.yaml')))) {
      const file = `${rel}/words.yaml`;
      if (!claim(w.id, file)) continue;
      bundle.words[w.id] = {
        id: w.id,
        text: String(w.text ?? ''),
        en: list<string>(typeof w.en === 'string' ? [w.en] : w.en),
        pos: w.pos ?? '',
        gender: w.gender,
        forms: w.forms,
        tags: list<string>(w.tags),
        note: w.note,
        review: review(w.review),
        gheg: variant(w.gheg),
      } satisfies Word;
    }

    for (const s of list<any>(readYaml(path.join(unitDir, 'sentences.yaml')))) {
      const file = `${rel}/sentences.yaml`;
      if (!claim(s.id, file)) continue;
      bundle.sentences[s.id] = {
        id: s.id,
        text: String(s.text ?? ''),
        en: String(s.en ?? ''),
        context: s.context,
        accept: list<string>(s.accept),
        acceptEn: list<string>(s.accept_en),
        words: list<string>(s.words),
        tags: list<string>(s.tags),
        feedback: s.feedback,
        review: review(s.review),
        gheg: variant(s.gheg),
      } satisfies Sentence;
    }

    const lessonsFile = readYaml<any>(path.join(unitDir, 'lessons.yaml'));
    if (!lessonsFile) issue(rel, 'missing lessons.yaml');
    unitLessons.push({ unit, rel, skills: list<any>(lessonsFile?.skills) });
  }

  // Word forms index, used to link sentences to vocabulary.
  const index = new Map<string, string>();
  for (const w of Object.values(bundle.words)) {
    const forms = [w.text, ...Object.values(w.forms ?? {}), w.gheg?.text ?? ''];
    for (const f of forms) {
      const key = normalize(f);
      if (key && !index.has(key)) index.set(key, w.id);
    }
  }
  for (const s of Object.values(bundle.sentences)) {
    if (!s.words.length) s.words = linkWords(s.text, index);
  }

  const seenWords: Word[] = [];
  for (const { unit, rel, skills } of unitLessons) {
    for (const sk of skills) {
      const file = `${rel}/lessons.yaml`;
      if (!claim(sk.id, file)) continue;
      const skill: Skill = { id: sk.id, title: sk.title, icon: sk.icon ?? 'star', tip: sk.tip, lessons: [] };
      bundle.skills[skill.id] = skill;
      unit.skills.push(skill.id);
      for (const l of list<RawLesson>(sk.lessons)) {
        if (!claim(l.id, file)) continue;
        rawLessons[l.id] = l;
        const words = list(l.words).map((id) => bundle.words[id]).filter(Boolean);
        const sentences = list(l.sentences).map((id) => bundle.sentences[id]).filter(Boolean);
        for (const id of [...list(l.words), ...list(l.sentences)]) {
          if (!bundle.words[id] && !bundle.sentences[id]) issue(`${file} ${l.id}`, `unknown item ${id}`);
        }
        const exercises = planLesson({
          seed: l.id,
          words,
          sentences,
          extra: list(l.exercises),
          pool: seenWords.slice(-30),
          typing: Object.keys(bundle.lessons).length >= TAP_ONLY_LESSONS,
        });
        bundle.lessons[l.id] = { id: l.id, skill: skill.id, exercises } satisfies Lesson;
        skill.lessons.push(l.id);
        seenWords.push(...words);
      }
    }
  }

  for (const t of list<any>(readYaml(path.join(dir, 'grammar', 'tips.yaml')))) {
    const file = `${course}/grammar/tips.yaml`;
    if (!claim(t.id, file)) continue;
    bundle.tips[t.id] = {
      id: t.id,
      title: t.title,
      blocks: list(t.blocks),
      dialect: t.dialect,
      review: review(t.review),
    } satisfies GrammarTip;
  }

  for (const r of list<any>(readYaml(path.join(dir, 'grammar', 'reference.yaml')))) {
    const file = `${course}/grammar/reference.yaml`;
    if (!claim(r.id, file)) continue;
    bundle.reference.push({
      id: r.id,
      title: r.title,
      group: r.group ?? 'Other',
      note: r.note,
      head: list(r.head),
      rows: list(r.rows),
      review: review(r.review),
    } satisfies ReferenceTable);
  }

  for (const p of list<any>(readYaml(path.join(dir, 'dialect', 'patterns.yaml')))) {
    const file = `${course}/dialect/patterns.yaml`;
    if (!claim(p.id, file)) continue;
    bundle.patterns[p.id] = {
      id: p.id,
      title: p.title,
      summary: p.summary,
      examples: list(p.examples),
    } satisfies DialectPattern;
  }

  for (const n of list<any>(readYaml(path.join(dir, 'dialect', 'notes.yaml')))) {
    if (!claim(n.id, `${course}/dialect/notes.yaml`)) continue;
    bundle.notes.push({ id: n.id, title: n.title, body: n.body });
  }

  return { bundle, rawLessons, source, issues, allowedTags };
}

export function audioPaths(course: string, key: string, contentDir = CONTENT_DIR) {
  const name = `${audioName(key)}.mp3`;
  return {
    recording: path.join(contentDir, 'audio', 'recordings', course, name),
    tts: path.join(contentDir, 'audio', 'tts', course, name),
  };
}

export function findAudio(course: string, key: string, contentDir = CONTENT_DIR): string | null {
  const p = audioPaths(course, key, contentDir);
  if (fs.existsSync(p.recording)) return p.recording;
  if (fs.existsSync(p.tts)) return p.tts;
  return null;
}
