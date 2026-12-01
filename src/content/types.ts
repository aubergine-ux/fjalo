export type CourseId = 'sq' | 'sk';
export type Dialect = 'standard' | 'gheg';
export type ReviewStatus = 'draft' | 'reviewed';

export interface ReviewInfo {
  status: ReviewStatus;
  by?: string;
  date?: string;
}

export interface FeedbackRule {
  /** Wrong forms that trigger this rule. Without `when` the rule is the fallback explanation. */
  when?: string[];
  /** Shown to the learner. `{given}` is replaced with the form they typed. */
  say: string;
}

export interface Variant {
  text: string;
  accept?: string[];
  patterns: string[];
  note?: string;
  review: ReviewInfo;
}

export interface Word {
  id: string;
  text: string;
  en: string[];
  pos: string;
  gender?: 'm' | 'f' | 'n';
  forms?: Record<string, string>;
  tags: string[];
  note?: string;
  review: ReviewInfo;
  gheg?: Variant;
}

export interface Sentence {
  id: string;
  text: string;
  en: string;
  /** Short label shown with the prompt, such as "formal" or "to a woman". */
  context?: string;
  accept: string[];
  acceptEn: string[];
  words: string[];
  tags: string[];
  feedback?: FeedbackRule[];
  review: ReviewInfo;
  gheg?: Variant;
}

export type Direction = 'to-target' | 'to-en';

export type ExerciseSpec =
  | { type: 'translate'; item: string; direction: Direction; input: 'tiles' | 'type'; distractors?: string[]; dialect?: Dialect }
  | { type: 'choice'; item: string; direction: Direction; options: string[]; dialect?: Dialect }
  | { type: 'match'; words: string[] }
  | { type: 'listen_type'; item: string; input?: 'tiles' | 'type'; dialect?: Dialect }
  | { type: 'listen_choose'; item: string; options: string[]; dialect?: Dialect }
  | { type: 'fill_blank'; item: string; blank: string; options?: string[]; tag?: string; explain?: string }
  | { type: 'choose_ending'; item: string; blank: string; options: string[]; tag: string; explain: string }
  | { type: 'reorder'; item: string }
  | { type: 'speak'; item: string };

/**
 * `dialect` on an exercise shows the item in that dialect whatever the learner studies.
 * The "understanding the other dialect" units use it.
 */
export type ExerciseType = ExerciseSpec['type'];

export interface Lesson {
  id: string;
  skill: string;
  exercises: ExerciseSpec[];
}

export interface Skill {
  id: string;
  title: string;
  icon: string;
  tip?: string;
  lessons: string[];
}

export interface Unit {
  id: string;
  title: string;
  description: string;
  skills: string[];
  /** Optional units (dialect listening units) are not required for the path. */
  optional?: boolean;
  /** Restricts the unit to learners of one dialect. */
  dialect?: Dialect;
}

/** Tip card body: paragraphs, example lines and small tables. Endings are marked as `libr{i}`. */
export type TipBlock =
  | { p: string }
  | { example: string; en: string }
  | { table: { head: string[]; rows: string[][] } };

export interface GrammarTip {
  id: string;
  title: string;
  blocks: TipBlock[];
  dialect?: Dialect;
  review: ReviewInfo;
}

export interface ReferenceTable {
  id: string;
  title: string;
  group: string;
  note?: string;
  head: string[];
  rows: string[][];
  review: ReviewInfo;
}

export interface DialectPattern {
  id: string;
  title: string;
  summary: string;
  examples: { standard: string; gheg: string; en: string }[];
}

export interface CultureNote {
  id: string;
  title: string;
  body: string;
}

export interface CourseBundle {
  id: CourseId;
  version: number;
  name: string;
  alphabetExtra: string[];
  /** Proper names that keep their capital letter on word tiles. */
  names: string[];
  units: Unit[];
  skills: Record<string, Skill>;
  lessons: Record<string, Lesson>;
  words: Record<string, Word>;
  sentences: Record<string, Sentence>;
  tips: Record<string, GrammarTip>;
  reference: ReferenceTable[];
  patterns: Record<string, DialectPattern>;
  notes: CultureNote[];
}
