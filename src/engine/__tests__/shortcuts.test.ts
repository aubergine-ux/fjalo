import { applyDiacriticShortcuts } from '../shortcuts';

const type = (text: string, lang: string, mode: 'suffix' | 'deadkey' | 'off') => {
  let value = '';
  for (const ch of text) value = applyDiacriticShortcuts(value + ch, value, lang, mode);
  return value;
};

describe('diacritic shortcuts', () => {
  test('suffix mode for Albanian', () => {
    expect(type('mire: se erdhe', 'sq', 'suffix')).toBe('mirë se erdhe');
    expect(type('c,aj', 'sq', 'suffix')).toBe('çaj');
    expect(type('E:shte:', 'sq', 'suffix')).toBe('Është');
  });

  test('suffix mode for Slovak', () => {
    expect(type("d^akujem", 'sk', 'suffix')).toBe('ďakujem');
    expect(type("dobry' den^", 'sk', 'suffix')).toBe('dobrý deň');
    expect(type('ma:so, sto^l', 'sk', 'suffix')).toBe('mäso, stôl');
    expect(type("C^i'tam", 'sk', 'suffix')).toBe('Čítam');
  });

  test('dead-key mode puts the marker first', () => {
    expect(type('mir:e', 'sq', 'deadkey')).toBe('mirë');
    expect(type(',caj', 'sq', 'deadkey')).toBe('çaj');
    expect(type('^caj', 'sk', 'deadkey')).toBe('čaj');
    expect(type("dobr'y", 'sk', 'deadkey')).toBe('dobrý');
  });

  test('ordinary punctuation is untouched', () => {
    expect(type('Po, faleminderit.', 'sq', 'suffix')).toBe('Po, faleminderit.');
    expect(type('Ahoj, Peter: tu', 'sk', 'suffix')).toBe('Ahoj, Peter: tu');
    expect(type('e:', 'sq', 'off')).toBe('e:');
  });

  test('pasting and deleting are left alone', () => {
    expect(applyDiacriticShortcuts('e: c,', '', 'sq', 'suffix')).toBe('e: c,');
    expect(applyDiacriticShortcuts('e', 'e:', 'sq', 'suffix')).toBe('e');
  });

  test('typing in the middle of the text works', () => {
    expect(applyDiacriticShortcuts('mire: dita', 'mire dita', 'sq', 'suffix')).toBe('mirë dita');
  });
});
