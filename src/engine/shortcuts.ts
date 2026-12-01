/**
 * Diacritic shortcuts for physical keyboards.
 *
 * suffix:  type the base letter, then a marker: e: -> ë, c, -> ç, a' -> á, c^ -> č, o^ -> ô, a: -> ä
 * deadkey: type the marker first, then the letter: :e -> ë, ,c -> ç, 'a -> á, ^c -> č
 */
export type ShortcutMode = 'off' | 'suffix' | 'deadkey';

type Table = Record<string, Record<string, string>>;

const SQ: Table = {
  ':': { e: 'ë', E: 'Ë' },
  ',': { c: 'ç', C: 'Ç' },
};

const SK: Table = {
  "'": { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú', y: 'ý', l: 'ĺ', r: 'ŕ', A: 'Á', E: 'É', I: 'Í', O: 'Ó', U: 'Ú', Y: 'Ý', L: 'Ĺ', R: 'Ŕ' },
  '^': { c: 'č', d: 'ď', l: 'ľ', n: 'ň', s: 'š', t: 'ť', z: 'ž', o: 'ô', C: 'Č', D: 'Ď', L: 'Ľ', N: 'Ň', S: 'Š', T: 'Ť', Z: 'Ž', O: 'Ô' },
  ':': { a: 'ä', A: 'Ä' },
};

const TABLES: Record<string, Table> = { sq: SQ, sk: SK };

export function shortcutTable(lang: string): Table {
  return TABLES[lang] ?? {};
}

/**
 * Rewrites the text after a keystroke. Only a single typed character is ever
 * converted, so pasted text and deletions are left alone.
 */
export function applyDiacriticShortcuts(next: string, previous: string, lang: string, mode: ShortcutMode): string {
  if (mode === 'off' || next.length !== previous.length + 1) return next;
  const table = TABLES[lang];
  if (!table) return next;

  // Find the inserted character.
  let at = 0;
  while (at < previous.length && previous[at] === next[at]) at++;
  if (next.slice(at + 1) !== previous.slice(at)) return next;
  const typed = next[at];
  const before = next[at - 1];
  if (before === undefined) return next;

  if (mode === 'suffix') {
    const replacement = table[typed]?.[before];
    if (replacement) return next.slice(0, at - 1) + replacement + next.slice(at + 1);
    return next;
  }

  const replacement = table[before]?.[typed];
  if (replacement) return next.slice(0, at - 1) + replacement + next.slice(at + 1);
  return next;
}
