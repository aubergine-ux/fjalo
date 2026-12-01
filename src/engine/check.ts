import type { FeedbackRule } from '../content/types';
import { displayTokens, editDistance, normalize, stripDiacritics, tokens } from './text';

export type Verdict = 'exact' | 'alternative' | 'diacritics' | 'typo' | 'other_dialect' | 'wrong';

export interface AnswerSpec {
  lang: 'sq' | 'sk' | 'en';
  /** The answer shown as the model solution. */
  primary: string;
  alternatives?: string[];
  /** Valid forms from the dialect the learner is not studying. Accepted, with a gentle note. */
  otherDialect?: string[];
  feedback?: FeedbackRule[];
  /** Diacritic-free forms of every known word. A typed word found here is never treated as a typo. */
  lexicon?: ReadonlySet<string>;
}

export interface DiffToken {
  text: string;
  /** True where the learner's spelling differed from the correct one. */
  changed: boolean;
}

export interface CheckResult {
  correct: boolean;
  verdict: Verdict;
  /** Model solution in the learner's dialect. */
  expected: string;
  /** The accepted answer that the input matched, when correct. */
  matched?: string;
  /** Correct spelling with the corrected words flagged (diacritics and typo verdicts). */
  diff?: DiffToken[];
  explanation?: string;
}

interface Candidate {
  text: string;
  kind: 'primary' | 'alternative' | 'other';
}

const MIN_TYPO_LENGTH = 4;

function verdictFor(kind: Candidate['kind'], base: Verdict): Verdict {
  if (kind === 'other') return 'other_dialect';
  if (base === 'exact' && kind === 'alternative') return 'alternative';
  return base;
}

function diffAgainst(candidate: string, given: string[]): DiffToken[] {
  const shown = displayTokens(candidate);
  const norm = shown.map((t) => normalize(t));
  // Contractions can change the token count for English, so only flag when counts line up.
  const aligned = norm.length === given.length;
  return shown.map((text, i) => ({ text, changed: aligned ? norm[i] !== given[i] : false }));
}

function typoMatch(
  given: string[],
  expected: string[],
  lexicon: ReadonlySet<string> | undefined,
): boolean {
  if (given.length !== expected.length) return false;
  const allowed = expected.length >= 6 ? 2 : 1;
  let typos = 0;
  for (let i = 0; i < expected.length; i++) {
    const g = stripDiacritics(given[i]);
    const e = stripDiacritics(expected[i]);
    if (g === e) continue;
    if (e.length < MIN_TYPO_LENGTH) return false;
    if (/\d/.test(e) || /\d/.test(g)) return false;
    if (editDistance(g, e) > 1) return false;
    // A different real word (another case form, another verb person) is a mistake, not a typo.
    if (lexicon?.has(g)) return false;
    typos++;
    if (typos > allowed) return false;
  }
  return typos > 0;
}

function explain(rules: FeedbackRule[] | undefined, given: string[]): string | undefined {
  if (!rules?.length) return undefined;
  const plain = given.map(stripDiacritics);
  for (const rule of rules) {
    if (!rule.when) continue;
    for (const form of rule.when) {
      const f = normalize(form);
      const idx = given.indexOf(f) >= 0 ? given.indexOf(f) : plain.indexOf(stripDiacritics(f));
      if (idx >= 0) return rule.say.replace('{given}', form);
    }
  }
  return rules.find((r) => !r.when)?.say;
}

function triggersRule(rules: FeedbackRule[] | undefined, given: string[]): boolean {
  if (!rules) return false;
  return rules.some((r) => r.when?.some((form) => given.includes(normalize(form))));
}

export function checkAnswer(input: string, spec: AnswerSpec): CheckResult {
  const lang = spec.lang;
  const given = tokens(input, lang);
  const givenNorm = given.join(' ');
  const candidates: Candidate[] = [
    { text: spec.primary, kind: 'primary' },
    ...(spec.alternatives ?? []).map((text) => ({ text, kind: 'alternative' as const })),
    ...(spec.otherDialect ?? []).map((text) => ({ text, kind: 'other' as const })),
  ];
  const wrong: CheckResult = { correct: false, verdict: 'wrong', expected: spec.primary };

  if (!givenNorm) return wrong;

  for (const c of candidates) {
    if (normalize(c.text, lang) === givenNorm) {
      return { correct: true, verdict: verdictFor(c.kind, 'exact'), expected: spec.primary, matched: c.text };
    }
  }

  const givenPlain = stripDiacritics(givenNorm);
  for (const c of candidates) {
    if (stripDiacritics(normalize(c.text, lang)) === givenPlain) {
      return {
        correct: true,
        verdict: verdictFor(c.kind, 'diacritics'),
        expected: spec.primary,
        matched: c.text,
        diff: diffAgainst(c.text, given),
      };
    }
  }

  // A form the content author listed as a known mistake must never slip through as a typo.
  if (!triggersRule(spec.feedback, given)) {
    for (const c of candidates) {
      const expected = tokens(c.text, lang);
      if (typoMatch(given, expected, spec.lexicon)) {
        return {
          correct: true,
          verdict: verdictFor(c.kind, 'typo'),
          expected: spec.primary,
          matched: c.text,
          diff: diffAgainst(c.text, given),
        };
      }
    }
  }

  return { ...wrong, explanation: explain(spec.feedback, given) };
}

/** For tap-to-choose exercises where the option either is or is not the answer. */
export function checkChoice(chosen: string, correct: string, explanation?: string): CheckResult {
  const ok = normalize(chosen) === normalize(correct);
  return {
    correct: ok,
    verdict: ok ? 'exact' : 'wrong',
    expected: correct,
    matched: ok ? correct : undefined,
    explanation: ok ? undefined : explanation?.replace('{given}', chosen),
  };
}
