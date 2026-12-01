import type { CourseBundle, Dialect, ExerciseSpec, Sentence, Word } from '../content/types';
import type { AnswerSpec } from './check';
import { displayTokens, normalize, shuffle, stripDiacritics, tokens } from './text';

export interface ItemForm {
  id: string;
  text: string;
  accept: string[];
  /** Valid forms in the dialect the learner is not studying. */
  other: string[];
  /** The other dialect's main form, for "show both" mode. Undefined when both dialects agree. */
  otherText?: string;
  audio: string;
  dialect: Dialect;
  /** True when this item differs between dialects. */
  varies: boolean;
  note?: string;
  patterns: string[];
}

export interface Option {
  id: string;
  label: string;
  audio?: string;
}

interface Base {
  spec: ExerciseSpec;
  /** Item ids whose memory cards are updated by this exercise. */
  cards: string[];
  /** Learner-facing id of the main item, used for reporting and review state. */
  itemId?: string;
  form?: ItemForm;
  /** Set when a listening exercise was swapped for a text one because no recording exists yet. */
  audioMissing?: boolean;
}

export type Resolved =
  | (Base & {
      kind: 'translate';
      prompt: string;
      promptIsTarget: boolean;
      audio?: string;
      input: 'tiles' | 'type';
      tiles: string[];
      answer: AnswerSpec;
    })
  | (Base & {
      kind: 'choice';
      prompt: string;
      promptIsTarget: boolean;
      audio?: string;
      options: Option[];
      correct: string;
    })
  | (Base & { kind: 'match'; pairs: { id: string; target: string; en: string; audio?: string }[] })
  | (Base & { kind: 'listen_type'; audio: string; en: string; answer: AnswerSpec; tiles: string[] })
  | (Base & { kind: 'listen_choose'; audio: string; options: Option[]; correct: string })
  | (Base & {
      kind: 'fill_blank';
      before: string;
      after: string;
      en: string;
      options: string[] | null;
      answer: AnswerSpec;
      ending: boolean;
      explain?: string;
      audio?: string;
    })
  | (Base & { kind: 'reorder'; en: string; tiles: string[]; answer: AnswerSpec; audio?: string })
  | (Base & { kind: 'speak'; text: string; en: string; audio?: string; answer: AnswerSpec });

export interface ResolveContext {
  bundle: CourseBundle;
  dialect: Dialect;
  hasAudio: (key: string) => boolean;
  rand?: () => number;
}

const lexicons = new WeakMap<CourseBundle, Set<string>>();

/** Every known word form in the course, lowercased and without diacritics. */
export function lexiconOf(bundle: CourseBundle): Set<string> {
  let set = lexicons.get(bundle);
  if (set) return set;
  set = new Set<string>();
  const add = (text: string) => tokens(text).forEach((t) => set!.add(stripDiacritics(t)));
  for (const w of Object.values(bundle.words)) {
    add(w.text);
    Object.values(w.forms ?? {}).forEach(add);
    if (w.gheg) add(w.gheg.text);
  }
  for (const s of Object.values(bundle.sentences)) {
    add(s.text);
    s.accept.forEach(add);
    if (s.gheg) {
      add(s.gheg.text);
      s.gheg.accept?.forEach(add);
    }
  }
  lexicons.set(bundle, set);
  return set;
}

export function getItem(bundle: CourseBundle, id: string): Word | Sentence {
  const item = bundle.words[id] ?? bundle.sentences[id];
  if (!item) throw new Error(`Unknown item ${id}`);
  return item;
}

export function isSentence(item: Word | Sentence): item is Sentence {
  return typeof (item as Sentence).en === 'string';
}

export function englishOf(item: Word | Sentence): { primary: string; alternatives: string[] } {
  if (isSentence(item)) return { primary: item.en, alternatives: item.acceptEn };
  return { primary: item.en[0], alternatives: item.en.slice(1) };
}

/** The form of an item in the learner's dialect, with the other dialect's forms kept as accepted answers. */
export function formOf(item: Word | Sentence, dialect: Dialect): ItemForm {
  const standardAccept = isSentence(item) ? item.accept : [];
  const g = item.gheg;
  if (!g) {
    return {
      id: item.id,
      text: item.text,
      accept: standardAccept,
      other: [],
      audio: item.id,
      dialect: 'standard',
      varies: false,
      patterns: [],
    };
  }
  if (dialect === 'gheg') {
    return {
      id: item.id,
      text: g.text,
      accept: g.accept ?? [],
      other: [item.text, ...standardAccept],
      otherText: item.text,
      audio: `${item.id}.gheg`,
      dialect: 'gheg',
      varies: true,
      note: g.note,
      patterns: g.patterns,
    };
  }
  return {
    id: item.id,
    text: item.text,
    accept: standardAccept,
    other: [g.text, ...(g.accept ?? [])],
    otherText: g.text,
    audio: item.id,
    dialect: 'standard',
    varies: true,
    note: g.note,
    patterns: g.patterns,
  };
}

/** Memory card key. Items that differ between dialects are tracked separately per dialect. */
export function cardKey(item: Word | Sentence, dialect: Dialect): string {
  return item.gheg && dialect === 'gheg' ? `${item.id}@gheg` : item.id;
}

export function tagCardKey(course: string, tag: string): string {
  return `${course}.tag.${tag}`;
}

function cardsFor(bundle: CourseBundle, dialect: Dialect, itemId: string, tag?: string): string[] {
  const item = getItem(bundle, itemId);
  const wordIds = isSentence(item) ? item.words : [item.id];
  const keys = wordIds.filter((id) => bundle.words[id]).map((id) => cardKey(bundle.words[id], dialect));
  if (tag) keys.push(tagCardKey(bundle.id, tag));
  return Array.from(new Set(keys));
}

function stripEdges(token: string): string {
  return token.replace(/^[.,!?;:"“”„«»()…–—]+|[.,!?;:"“”„«»()…–—]+$/g, '');
}

/** Sentence words as tiles. The first word loses its capital unless it is a name, so it gives nothing away. */
function ownTiles(answer: string, names: readonly string[]): string[] {
  return displayTokens(answer)
    .map(stripEdges)
    .filter(Boolean)
    .map((t, i) => (i === 0 && t !== 'I' && !t.startsWith("I'") && !names.includes(t) ? t.toLowerCase() : t));
}

/** Word tiles for a sentence: its own words plus a few distractors, shuffled. */
function tilesFor(answer: string, pool: string[], rand: () => number, names: readonly string[], extra: string[] = []): string[] {
  const own = ownTiles(answer, names);
  const taken = new Set(own.map((t) => normalize(t)));
  const distractors: string[] = [];
  for (const candidate of [...extra, ...shuffle(pool, rand)]) {
    const key = normalize(candidate);
    if (!key || taken.has(key)) continue;
    taken.add(key);
    distractors.push(candidate);
    if (distractors.length >= Math.min(4, Math.max(2, Math.ceil(own.length / 2)))) break;
  }
  return shuffle([...own, ...distractors], rand);
}

/**
 * Words that can serve as wrong tiles: only ones the learner has met by the time they
 * reach this item, plus a few that come right after it. Words are stored in course order.
 */
function lessonPool(ctx: ResolveContext, item: Word | Sentence, english: boolean): string[] {
  const all = Object.values(ctx.bundle.words);
  const own = new Set(isSentence(item) ? item.words : [item.id]);
  let last = 0;
  all.forEach((w, i) => {
    if (own.has(w.id)) last = i;
  });
  const out: string[] = [];
  for (const w of all.slice(0, last + 8)) {
    if (own.has(w.id)) continue;
    const text = english ? w.en[0] : formOf(w, ctx.dialect).text;
    if (!/[\s(]/.test(text)) out.push(text);
  }
  return out;
}

function targetAnswer(ctx: ResolveContext, item: Word | Sentence, form: ItemForm): AnswerSpec {
  return {
    lang: ctx.bundle.id,
    primary: form.text,
    alternatives: form.accept,
    otherDialect: form.other,
    feedback: isSentence(item) && form.dialect === 'standard' ? item.feedback : undefined,
    lexicon: lexiconOf(ctx.bundle),
  };
}

function englishAnswer(item: Word | Sentence): AnswerSpec {
  const en = englishOf(item);
  return { lang: 'en', primary: en.primary, alternatives: en.alternatives };
}

function option(ctx: ResolveContext, id: string, english: boolean): Option {
  const item = getItem(ctx.bundle, id);
  const form = formOf(item, ctx.dialect);
  return english
    ? { id, label: englishOf(item).primary }
    : { id, label: form.text, audio: ctx.hasAudio(form.audio) ? form.audio : undefined };
}

function splitBlank(text: string, blank: string): { before: string; after: string } | null {
  const lower = text.toLowerCase();
  const target = blank.toLowerCase();
  let from = 0;
  while (from <= lower.length) {
    const i = lower.indexOf(target, from);
    if (i < 0) return null;
    const prev = lower[i - 1];
    const next = lower[i + target.length];
    const boundary = (c: string | undefined) => c === undefined || !/[\p{L}\p{N}]/u.test(c);
    if (boundary(prev) && boundary(next)) {
      return { before: text.slice(0, i), after: text.slice(i + target.length) };
    }
    from = i + 1;
  }
  return null;
}

export function resolveExercise(spec: ExerciseSpec, ctx: ResolveContext): Resolved {
  const rand = ctx.rand ?? Math.random;
  const { bundle } = ctx;
  // Listening units for the other dialect pin the form shown, whatever the learner studies.
  const dialect = ('dialect' in spec && spec.dialect) || ctx.dialect;
  if (dialect !== ctx.dialect) ctx = { ...ctx, dialect };

  if (spec.type === 'match') {
    const pairs = spec.words.map((id) => {
      const w = getItem(bundle, id);
      const form = formOf(w, dialect);
      return {
        id,
        target: form.text,
        en: englishOf(w).primary,
        audio: ctx.hasAudio(form.audio) ? form.audio : undefined,
      };
    });
    return {
      kind: 'match',
      spec,
      pairs,
      cards: Array.from(new Set(spec.words.flatMap((id) => cardsFor(bundle, dialect, id)))),
    };
  }

  const item = getItem(bundle, spec.item);
  const form = formOf(item, dialect);
  const audio = ctx.hasAudio(form.audio) ? form.audio : undefined;
  const en = englishOf(item).primary;
  // Exercises in the other dialect train the ear; they do not move the learner's own word cards.
  const foreign = 'dialect' in spec && !!spec.dialect;
  const base = { spec, itemId: item.id, form, cards: foreign ? [] : cardsFor(bundle, dialect, item.id) };

  const asTranslate = (
    direction: 'to-target' | 'to-en',
    input: 'tiles' | 'type',
    distractors: string[] = [],
    audioMissing = false,
  ): Resolved => {
    const toTarget = direction === 'to-target';
    const answer = toTarget ? targetAnswer(ctx, item, form) : englishAnswer(item);
    return {
      ...base,
      kind: 'translate',
      prompt: toTarget ? en : form.text,
      promptIsTarget: !toTarget,
      audio: toTarget ? undefined : audio,
      input,
      tiles: input === 'tiles' ? tilesFor(answer.primary, lessonPool(ctx, item, !toTarget), rand, bundle.names, distractors) : [],
      answer,
      audioMissing,
    };
  };

  const asChoice = (direction: 'to-target' | 'to-en', ids: string[], audioMissing = false): Resolved => {
    const toTarget = direction === 'to-target';
    const all = ids.includes(item.id) ? ids : [item.id, ...ids];
    return {
      ...base,
      kind: 'choice',
      prompt: toTarget ? en : form.text,
      promptIsTarget: !toTarget,
      audio: toTarget ? undefined : audio,
      options: shuffle(all.map((id) => option(ctx, id, !toTarget)), rand),
      correct: item.id,
      audioMissing,
    };
  };

  switch (spec.type) {
    case 'translate':
      return asTranslate(spec.direction, spec.input, spec.distractors);
    case 'choice':
      return asChoice(spec.direction, spec.options);
    case 'listen_type':
      if (!audio) return asTranslate('to-target', spec.input ?? 'type', [], true);
      return {
        ...base,
        kind: 'listen_type',
        audio,
        en,
        answer: targetAnswer(ctx, item, form),
        tiles: spec.input === 'tiles' ? tilesFor(form.text, lessonPool(ctx, item, false), rand, bundle.names) : [],
      };
    case 'listen_choose': {
      if (!audio) return asChoice('to-en', spec.options, true);
      const all = spec.options.includes(item.id) ? spec.options : [item.id, ...spec.options];
      return {
        ...base,
        kind: 'listen_choose',
        audio,
        options: shuffle(all.map((id) => option(ctx, id, true)), rand),
        correct: item.id,
      };
    }
    case 'fill_blank':
    case 'choose_ending': {
      const parts = splitBlank(form.text, spec.blank);
      // The blank is written against the standard sentence; a Gheg variant may not contain it.
      if (!parts) return asTranslate('to-target', 'tiles');
      const tag = spec.tag;
      return {
        ...base,
        kind: 'fill_blank',
        before: parts.before,
        after: parts.after,
        en,
        options: spec.options ? shuffle(Array.from(new Set([spec.blank, ...spec.options])), rand) : null,
        answer: {
          lang: bundle.id,
          primary: spec.blank,
          lexicon: lexiconOf(bundle),
          feedback: spec.explain ? [{ say: spec.explain }] : undefined,
        },
        ending: spec.type === 'choose_ending',
        explain: spec.explain,
        audio,
        cards: cardsFor(bundle, dialect, item.id, tag),
      };
    }
    case 'reorder': {
      return {
        ...base,
        kind: 'reorder',
        en,
        tiles: shuffle(ownTiles(form.text, bundle.names), rand),
        answer: targetAnswer(ctx, item, form),
        audio,
      };
    }
    case 'speak':
      return { ...base, kind: 'speak', text: form.text, en, audio, answer: targetAnswer(ctx, item, form) };
  }
}
