// Puts right words that were damaged when old Kannada fonts (Nudi, Baraha) were turned into Unicode: ಜಾÕನ is ಜ್ಞಾನ.
// Each rule follows how the font drew the letter. A repair counts only when the same letters stand together in undamaged text.
const C = '[\u0c95-\u0cb9\u0cde]';
const SIGN = '[\u0cbe-\u0ccc]';
/** The bare letters of the font that were left as they were. */
const BASE = { P: 'ಕ', U: 'ಗ', Z: 'ಚ', v: 'ತ', z: 'ದ', g: 'ರ', '£': 'ನ', '¥': 'ಪ', '¨': 'ಬ', '¯': 'ಲ', 'ª': 'ವ', '±': 'ಶ', 'µ': 'ಷ', '¸': 'ಸ', '¨s': 'ಭ', zs: 'ಧ', 'ವರಿ': 'ಮ' };
const base = (s) => BASE[s];
const r = (source, to, strict = false) => [new RegExp(source, 'gu'), to, strict];
// The third value asks for the letters on both sides to be found in undamaged text, not only on one.
const RULES = [
  r('ಜ(' + SIGN + '?)[ÕÐ]', 'ಜ್ಞ$1'),
  r('ಿø', '್ರಿ', true), r(`(${C})ø`, '$1ೃ'),
  r('(ವರಿ|¨s|zs|[PUZvzg£¥¨¯±µ¸])õ್ಞ', (m, b) => `${base(b)}ೌ`), r('(¨s|zs|[PUZvzg£¥¨¯±µ¸])õ್ರ್ಞ', (m, b) => `ರ್${base(b)}ೌ`, true),
  r('ಙõï', 'ಙ್'), r('ವರಿï', 'ಮ್'), r('ಙÂ್ತೀ', 'ಙ್ತೀ'), r('ಙÂ್ತ', 'ಙ್ತಿ'), r('ಱÂ', 'ಱಿ'),
  r('(?<=[ಾೇೊೋ])[sSý](?=\\p{L})', 'ಽ'),
  r('([ದಬಡ])್ಥ', (m, b) => ({ ದ: 'ಧ', ಬ: 'ಭ', ಡ: 'ಢ' })[b]), r('ಡಿs', 'ಢಿ'), r('(?<=[ಧಭಢ]ಿ)s', ''),
  r('ರೆುsುೀ', 'ಝೇ'), r('ರೆುsುೂ', 'ಝೊ'), r('ರುsು', 'ಝ'),
  r('(?<=[\u0c82-\u0ccc])À+', '', true), r(`(${C})Å`, '$1ು', true), r('[£¨¯ª]|µ(?=\\p{L})', base, true),
  r('ವಿೂ', 'ಮೀ'), r('(' + SIGN + ')\\1+', '$1'), r('ೈೀ', 'ೈ', true), r('ೇೀ', 'ೇ', true), r('ೂೀ', 'ೋ', true), r('ಿೃ', '್ರಿ', true), r('ೆೃ', 'ೈ', true), r('ುೃ', 'ೃ', true), r('ುೂ', 'ೂ', true),
  r('(ಾ|[ಿೆೇೊೋ](?=ು[\\p{L}ಂ]))ು', '$1ಯಿ', true), r(`([ಾೆೊು])್(?=${C})`, '$1ಯ್', true),
];
/** A letter cut from its sign by a space. */
const CUT = [
  r('ೆ ೈ', 'ೈ'), r('ೆ ೀ$', 'ೇ'), r(`(?<=್${C}) (?=[್ೃ])`, ''), r(`(?<=${C}) (?=[್ೃ])`, '', true),
  r(`ಿ (್${C})ೀ`, '$1ೀ'), r(`ೆ (್${C})ೀ`, '$1ೇ'), r(`([ಾಿೆ]) (್${C})(?!${SIGN})`, '$2$1', true),
];
const CHUNK = /[\u0c80-\u0cff\u200b-\u200dA-Za-z\u00a1-\u00ff]*(?:(?<=[\u0c95-\u0ccc]) (?=[\u0cc3\u0cc8\u0ccd]|\u0cc0)[\u0c80-\u0cff\u200b-\u200dA-Za-z\u00a1-\u00ff]*)*/gu;
const DAMAGED = new RegExp(`[\\u0c80-\\u0cff][A-Za-z\\u00a1-\\u00ff]|[A-Za-z\\u00a1-\\u00ff][\\u0c80-\\u0cff]|${SIGN}[\\u0cbe-\\u0ccd]|(?:^|\\s)[\\u0cbe-\\u0ccd]|[ದಬಡ]್ಥ|^[\\u00c0-\\u00ff]+$`, 'u');
const SYLLABLE = new RegExp(`(?:${C}್)*${C}(?:${SIGN}|್)?[ಂಃಽ]*|.`, 'gu');

export const isDamaged = (word) => DAMAGED.test(word);

/** words: undamaged words to compare with. */
export function repairer(words) {
  const known = new Set([...words].map((w) => w.normalize('NFC').replace(/[\u200b-\u200d]/g, '')).filter((w) => w && !isDamaged(w)));
  const all = ` ${[...known].join(' ')} `;
  const memo = new Map();

  /** { to, sure } for a damaged word. When it is not sure, `to` is only a suggestion. */
  function word(from) {
    if (memo.has(from)) return memo.get(from);
    let to = from.normalize('NFC');
    let strict = false;
    for (const [find, put, both] of [...CUT, ...RULES]) {
      const next = to.replace(find, put);
      if (next !== to) { to = next; strict ||= both; }
    }
    const answer = { to, sure: to !== from && !isDamaged(to) && !/[A-Za-z\u00a1-\u00ff]/.test(to) && attested(from.normalize('NFC'), to, strict) };
    memo.set(from, answer);
    return answer;
  }

  function attested(from, to, strict) {
    const plain = (s) => s.replace(/[\u200b-\u200d]/g, '');
    if (known.has(plain(to))) return true;
    if (/[ಽ]/.test(to) && to.replaceAll('ಽ', '') === from.replace(/[sSý]/g, '')) return true; // only the mark for a dropped vowel
    let a = 0;
    while (a < from.length && from[a] === to[a]) a++;
    let z = 0;
    while (z < Math.min(from.length, to.length) - a && from.at(-1 - z) === to.at(-1 - z)) z++;
    const parts = [...to.matchAll(SYLLABLE)].map((m) => ({ s: m[0], start: m.index, end: m.index + m[0].length }));
    const i = parts.findIndex((p) => p.end > Math.min(a, to.length - 1));
    const j = Math.max(i, parts.findLastIndex((p) => p.start < to.length - z));
    const has = (x, y) => all.includes(plain(parts.slice(Math.max(0, x), y + 1).map((p) => p.s).join('')));
    const left = i > 0 && has(i - 1, j);
    const right = j < parts.length - 1 && has(i, j + 1);
    return strict ? has(i - 1, j + 1) && (i > 0 || j < parts.length - 1) : left || right;
  }

  return function repair(text) {
    const changes = [];
    const out = String(text ?? '').replace(CHUNK, (from) => {
      if (!from || !isDamaged(from)) return from;
      const { to, sure } = word(from);
      changes.push({ from, to, sure });
      return sure ? to : from;
    });
    return { text: out, changes };
  };
}
