import en from '../locales/en.json';
import sk from '../locales/sk.json';
import sq from '../locales/sq.json';

type Tree = { [key: string]: string | Tree };

function flatten(tree: Tree, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') out[path] = value;
    else Object.assign(out, flatten(value, path));
  }
  return out;
}

// Plural forms differ per language (Slovak has four), so compare keys without the plural suffix.
const base = (key: string) => key.replace(/_(zero|one|two|few|many|other)$/, '');
const placeholders = (text: string) => (text.match(/\{\{\w+\}\}/g) ?? []).sort().join(',');

const source = flatten(en as Tree);
const sourceKeys = new Set(Object.keys(source).map(base));

describe.each([
  ['sq', sq, ['one', 'other']],
  ['sk', sk, ['one', 'few', 'many', 'other']],
])('%s translation', (_name, file, plurals) => {
  const strings = flatten(file as Tree);
  const keys = new Set(Object.keys(strings).map(base));

  test('has every English string', () => {
    expect([...sourceKeys].filter((k) => !keys.has(k))).toEqual([]);
  });

  test('has no strings that English lacks', () => {
    expect([...keys].filter((k) => !sourceKeys.has(k))).toEqual([]);
  });

  test('has all plural forms of the language', () => {
    const pluralKeys = [...new Set(Object.keys(strings).filter((k) => base(k) !== k).map(base))];
    for (const key of pluralKeys) {
      for (const form of plurals) expect(strings).toHaveProperty([`${key}_${form}`]);
    }
  });

  test('keeps the placeholders of the English string', () => {
    for (const [key, text] of Object.entries(strings)) {
      const original = source[key] ?? source[`${base(key)}_other`];
      if (original === undefined) continue;
      // A plural form may leave out the count ("day streak"), but must not invent placeholders.
      for (const p of placeholders(text).split(',').filter(Boolean)) expect(original).toContain(p);
    }
  });

  test('has no empty strings', () => {
    expect(Object.entries(strings).filter(([, v]) => !v.trim())).toEqual([]);
  });
});
