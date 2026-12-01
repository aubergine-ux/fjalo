import { checkAnswer, checkChoice, type AnswerSpec } from '../check';
import { editDistance, normalize, stripDiacritics } from '../text';

const lexicon = new Set(['kniha', 'knihu', 'knihy', 'mam', 'citam', 'dobry', 'den', 'emri', 'emrin', 'emer']);

const sk: AnswerSpec = {
  lang: 'sk',
  primary: 'Čítam knihu.',
  alternatives: ['Ja čítam knihu.'],
  feedback: [{ when: ['kniha'], say: 'Use the accusative here: knihu, not {given}.' }],
  lexicon,
};

const sq: AnswerSpec = {
  lang: 'sq',
  primary: 'Si e ke emrin?',
  alternatives: ['Si quhesh?'],
  otherDialect: ['Si e ki emnin?'],
  lexicon,
};

describe('text helpers', () => {
  test('strips diacritics for both alphabets', () => {
    expect(stripDiacritics('ëç áäčďľĺňôŕšťžý')).toBe('ec aacdllnorstzy');
    expect(stripDiacritics('Ďakujem')).toBe('Dakujem');
  });

  test('normalizes case, punctuation and apostrophes', () => {
    expect(normalize('  Mirëdita!  Si   je? ')).toBe('mirëdita si je');
    expect(normalize('S’kam')).toBe("s'kam");
  });

  test('expands English contractions', () => {
    expect(normalize("What's your name?", 'en')).toBe('what is your name');
    expect(normalize("I don't know", 'en')).toBe('i do not know');
  });

  test('edit distance counts transpositions once', () => {
    expect(editDistance('knihu', 'kinhu')).toBe(1);
    expect(editDistance('knihu', 'knihy')).toBe(1);
    expect(editDistance('dobry', 'dobre rano')).toBeGreaterThan(1);
  });
});

describe('checkAnswer', () => {
  test('exact answer, ignoring case and punctuation', () => {
    const r = checkAnswer('čítam knihu', sk);
    expect(r).toMatchObject({ correct: true, verdict: 'exact' });
  });

  test('listed alternative is accepted', () => {
    expect(checkAnswer('Ja čítam knihu', sk)).toMatchObject({ correct: true, verdict: 'alternative' });
    expect(checkAnswer('si quhesh', sq)).toMatchObject({ correct: true, verdict: 'alternative' });
  });

  test('missing diacritics are accepted and the right spelling is flagged', () => {
    const r = checkAnswer('citam knihu', sk);
    expect(r.correct).toBe(true);
    expect(r.verdict).toBe('diacritics');
    expect(r.diff).toEqual([
      { text: 'Čítam', changed: true },
      { text: 'knihu.', changed: false },
    ]);
  });

  test('wrong diacritics are treated the same as missing ones', () => {
    expect(checkAnswer('čitám knihu', sk)).toMatchObject({ correct: true, verdict: 'diacritics' });
  });

  test('a small typo is accepted', () => {
    const r = checkAnswer('čítam knihuu', sk);
    expect(r).toMatchObject({ correct: true, verdict: 'typo' });
    expect(r.diff?.[1]).toEqual({ text: 'knihu.', changed: true });
  });

  test('another real form of the word is a mistake, not a typo', () => {
    const r = checkAnswer('čítam kniha', sk);
    expect(r.correct).toBe(false);
    expect(r.explanation).toBe('Use the accusative here: knihu, not kniha.');
  });

  test('a known word form is rejected even without a feedback rule', () => {
    expect(checkAnswer('čítam knihy', sk).correct).toBe(false);
  });

  test('short words get no typo tolerance', () => {
    const spec: AnswerSpec = { lang: 'sq', primary: 'Po, jam mirë.' };
    expect(checkAnswer('Pa, jam mirë', spec).correct).toBe(false);
    expect(checkAnswer('Po, jam mire', spec)).toMatchObject({ correct: true, verdict: 'diacritics' });
  });

  test('two typos in a short sentence are too many', () => {
    expect(checkAnswer('čítan knihuu', sk).correct).toBe(false);
  });

  test('missing or extra words are wrong', () => {
    expect(checkAnswer('knihu', sk).correct).toBe(false);
    expect(checkAnswer('čítam dobrú knihu', sk).correct).toBe(false);
    expect(checkAnswer('', sk).correct).toBe(false);
  });

  test('the other dialect is accepted with its own verdict', () => {
    const r = checkAnswer('Si e ki emnin', sq);
    expect(r).toMatchObject({ correct: true, verdict: 'other_dialect', expected: 'Si e ke emrin?' });
  });

  test('the other dialect is accepted without diacritics too', () => {
    const spec: AnswerSpec = { lang: 'sq', primary: 'është', otherDialect: ['âsht'] };
    expect(checkAnswer('asht', spec)).toMatchObject({ correct: true, verdict: 'other_dialect' });
  });

  test('English answers accept contractions either way', () => {
    const spec: AnswerSpec = { lang: 'en', primary: 'What is your name?', alternatives: ['What are you called?'] };
    expect(checkAnswer("what's your name", spec)).toMatchObject({ correct: true, verdict: 'exact' });
    expect(checkAnswer('What are you called', spec)).toMatchObject({ correct: true, verdict: 'alternative' });
  });

  test('fallback explanation is used when no specific rule matches', () => {
    const spec: AnswerSpec = {
      lang: 'sk',
      primary: 'Dobrý deň',
      feedback: [{ when: ['dobré'], say: 'Deň is masculine: dobrý.' }, { say: 'Dobrý deň is the formal daytime greeting.' }],
    };
    expect(checkAnswer('ahoj', spec).explanation).toBe('Dobrý deň is the formal daytime greeting.');
    expect(checkAnswer('dobré deň', spec).explanation).toBe('Deň is masculine: dobrý.');
    expect(checkAnswer('dobre den', spec).correct).toBe(true);
  });
});

describe('checkChoice', () => {
  test('compares the chosen option', () => {
    expect(checkChoice('knihu', 'knihu').correct).toBe(true);
    const r = checkChoice('kniha', 'knihu', 'Accusative: knihu, not {given}.');
    expect(r).toMatchObject({ correct: false, explanation: 'Accusative: knihu, not kniha.' });
  });
});
