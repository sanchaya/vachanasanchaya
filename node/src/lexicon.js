// Finds the dictionary headword for a word as it stands in a text. The rules are those of js/lex.js on classicalkannada.org.
import { wordKey } from './text.js';

const VIRAMA = '್';
const isConsonant = (c) => /[\u0c95-\u0cb9\u0cde]/.test(c ?? '');
const isSign = (c) => /[\u0cbe-\u0ccc\u0ce2\u0ce3]/.test(c ?? '');

/** One spelling for matching: Kittel writes ಎಮ್ಬನ್ತೆ where the texts have ಎಂಬಂತೆ, and often lost ಱ and ೞ. */
export const headKey = (word) => wordKey(word)
  .replace(/([\u0c99\u0c9e\u0ca3\u0ca8\u0cae])\u0ccd(?!\1)(?=[\u0c95-\u0cad])/g, 'ಂ')
  .replaceAll('ಱ', 'ರ').replaceAll('ೞ', 'ಳ');

/** A consonant cluster with its vowel sign and anusvara counts as one. */
export const syllables = (word) => word.match(/(?:[\u0c95-\u0cb9\u0cde]\u0ccd)*[\u0c95-\u0cb9\u0cde][\u0cbc]?[\u0cbe-\u0ccd\u0ce2\u0ce3]?[ಂಃ]*|[^][ಂಃ]*/g) ?? [];

/** How a word may have been written before an ending was joined to it. */
function* forms(stem) {
  yield stem;
  const last = stem.at(-1);
  const open = stem.slice(0, -1);
  if (last === 'ಂ') yield* [open, `${open}ಮ್`, `${open}ು`];
  else if (isSign(last)) yield* [open, `${open}ು`, `${open}${VIRAMA}`, `${open}ೆ`];
  else if (last === VIRAMA) yield* [`${open}ು`, open];
  else if (isConsonant(last)) yield* [`${stem}ು`, `${stem}${VIRAMA}`, `${stem}ೆ`];
}

/** The word itself, then with up to five syllables taken off the end, never leaving fewer than two: [form, syllables off]. */
export function* candidates(word) {
  const parts = syllables(headKey(word));
  for (let off = 0; off <= 5 && parts.length - off >= Math.min(2, parts.length); off++) {
    for (const f of forms(parts.slice(0, parts.length - off).join(''))) if (f) yield [f, off];
  }
}

/** An entry of Kittel that says nothing itself: "aṅgālu. see s. ಅಂ-". */
export const onlyPoints = (meaning) => /^\S+(?:etc|[^a-z])*\bsee\b.{0,40}$/.test(meaning.trim());

export function headword(word, has) {
  for (const [f] of candidates(word)) if (has(f)) return f;
  return null;
}

/** The headword in each dictionary: source -> headword. A large dictionary often has a longer form (ಶಿವನೆ for ಶಿವನ) where another
    has the plain word, so the others may be one syllable shorter, unless the word itself is a headword. The nearest comes first. */
export function headwords(word, sources) {
  const out = new Map();
  let limit = Infinity;
  for (const [f, off] of candidates(word)) {
    if (off > limit) break;
    for (const s of sources(f) ?? []) if (!out.has(s)) { out.set(s, f); limit = Math.min(limit, f === headKey(word) ? 0 : off + 1); }
  }
  return out;
}

/** The entries that the words of a text lead to, of rows { id, word, source }. Slow, so the corpus worker does it. */
export function inUse(words, rows) {
  const heads = new Map(); // headword -> source -> rows
  for (const r of rows) {
    const k = headKey(r.word);
    if (!heads.has(k)) heads.set(k, new Map());
    const m = heads.get(k);
    if (!m.has(r.source)) m.set(r.source, []);
    m.get(r.source).push(r);
  }
  const found = new Set();
  for (const w of words) for (const [s, k] of headwords(w, (f) => heads.get(f)?.keys())) for (const r of heads.get(k).get(s)) found.add(r);
  return [...found];
}

/** Terms of two to four words that stand in a text, inflected or not: { from, length, head }. The longest at each place. */
export function phrases(words, has) {
  const out = [];
  for (let from = 0; from < words.length; from++) {
    for (let length = Math.min(4, words.length - from); length > 1; length--) {
      const head = headword(words.slice(from, from + length).join(' '), (k) => k.split(' ').length === length && has(k));
      if (head) { out.push({ from, length, head }); break; }
    }
  }
  return out;
}
