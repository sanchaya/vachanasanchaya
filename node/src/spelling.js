import { wordKey } from './text.js';

const VOWEL_SIGN = /[\u0cbe-\u0ccc]$/u;

/** How a word may have stood before an ending was joined to it: ಮಾಡ + ಿದ comes from ಮಾಡು. */
function* forms(stem) {
  yield stem;
  if (VOWEL_SIGN.test(stem)) return;
  const open = stem.endsWith('್') ? stem.slice(0, -1) : stem;
  yield `${open}ು`; yield `${open}ೆ`; yield `${open}ಿ`; yield `${open}್`; yield open;
}
const LETTER = /[\u0c85-\u0cb9\u0cde]/gu;
/** Vowel signs do not count. */
const letters = (s) => (s.match(LETTER) ?? []).length;
/** Where a word can be cut into a word of its own and an ending. */
function* cuts(word) {
  for (let i = word.length - 1; i > 1; i--) {
    const stem = word.slice(0, i);
    if (letters(stem) < 2 || word.length - i > 16) return;
    yield [stem, word.slice(i)];
  }
}

/** Endings that many words of the texts take, learnt from the texts and the headwords of the dictionary. */
export function learnEndings(words, heads, least = 12) {
  const seen = new Map();
  for (const w of words) {
    if (heads.has(w)) continue;
    for (const [stem, ending] of cuts(w)) {
      for (const f of forms(stem)) if (heads.has(f)) { seen.set(ending, (seen.get(ending) ?? 0) + 1); break; }
    }
  }
  return [...seen].filter(([, n]) => n >= least).map(([e]) => e);
}

/** known(word) says if the texts have it; heads are dictionary words; endings come from learnEndings. */
export const isSpelt = (word, { known, heads, endings }) => {
  const w = wordKey(word);
  if (known(w) || heads.has(w)) return true;
  for (const [stem, ending] of cuts(w)) if (endings.has(ending)) for (const f of forms(stem)) if (heads.has(f)) return true;
  return false;
};
