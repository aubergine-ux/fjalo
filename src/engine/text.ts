const PUNCTUATION = /[.,!?;:"“”„«»()\[\]…–—]/g;
const APOSTROPHES = /[’‘`´]/g;

const EN_CONTRACTIONS: Record<string, string> = {
  "i'm": 'i am',
  "you're": 'you are',
  "he's": 'he is',
  "she's": 'she is',
  "it's": 'it is',
  "we're": 'we are',
  "they're": 'they are',
  "what's": 'what is',
  "where's": 'where is',
  "who's": 'who is',
  "how's": 'how is',
  "that's": 'that is',
  "there's": 'there is',
  "isn't": 'is not',
  "aren't": 'are not',
  "don't": 'do not',
  "doesn't": 'does not',
  "didn't": 'did not',
  "can't": 'cannot',
  "won't": 'will not',
  "i'll": 'i will',
  "you'll": 'you will',
  "we'll": 'we will',
  "i've": 'i have',
  "you've": 'you have',
  "we've": 'we have',
  "i'd": 'i would',
  "let's": 'let us',
};

export function stripDiacritics(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').normalize('NFC');
}

/** Lowercase, drop punctuation and collapse whitespace. Diacritics are kept. */
export function normalize(s: string, lang?: string): string {
  let out = s
    .normalize('NFC')
    .replace(APOSTROPHES, "'")
    .replace(PUNCTUATION, ' ')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
  if (lang === 'en') {
    out = out
      .split(' ')
      .map((w) => EN_CONTRACTIONS[w] ?? w)
      .join(' ')
      .replace(/\bcan not\b/g, 'cannot');
  }
  return out;
}

export function tokens(s: string, lang?: string): string[] {
  const n = normalize(s, lang);
  return n ? n.split(' ') : [];
}

/** Splits display text into words, keeping the original casing and attached punctuation. */
export function displayTokens(s: string): string[] {
  return s.trim().split(/\s+/).filter(Boolean);
}

/** Damerau-Levenshtein distance (adjacent transpositions count as one edit). */
export function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  const d: number[][] = [];
  for (let i = 0; i <= m; i++) {
    d.push(new Array<number>(n + 1).fill(0));
    d[i][0] = i;
  }
  for (let j = 0; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[m][n];
}

/** Deterministic PRNG so shuffles are reproducible in tests. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(items: readonly T[], rand: () => number = Math.random): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
