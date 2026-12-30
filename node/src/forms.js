// The forms of a Kannada noun or verb: which words of the texts are the word itself with a case, number, tense or person.
// Endings are compared in ISO 15919 letters, where a vowel sign is a letter like any other.
import { candidates } from './lexicon.js';
import { isKannada, romanize, wordKey } from './text.js';

/** The headings under which forms are shown: Kannada and English, in this order. */
export const GROUPS = {
  noun: {
    ...Object.fromEntries(Object.entries({ // the vibhaktis in their usual order, each with its endings, for one and for many
      nominative: ['ಪ್ರಥಮಾ, ಸಂಬೋಧನೆ (-ಉ, -ನು, -ಏ)', 'Subject, address (-ಉ, -ನು, -ಏ)'], accusative: ['ದ್ವಿತೀಯಾ (-ಅನ್ನು, -ಅನು, -ಅಂ, -ಅ)', 'Object (-ಅನ್ನು, -ಅನು, -ಅಂ, -ಅ)'],
      instrumental: ['ತೃತೀಯಾ, ಪಂಚಮೀ (-ಇಂದ, -ಇಂ)', 'By, from (-ಇಂದ, -ಇಂ)'], dative: ['ಚತುರ್ಥೀ (-ಗೆ, -ಇಗೆ, -ಕ್ಕೆ)', 'To, for (-ಗೆ, -ಇಗೆ, -ಕ್ಕೆ)'],
      genitive: ['ಷಷ್ಠೀ (-ಅ, -ಇನ, -ದ)', 'Of (-ಅ, -ಇನ, -ದ)'], locative: ['ಸಪ್ತಮೀ (-ಅಲ್ಲಿ, -ಅಲು, -ಒಳಗೆ)', 'In, within (-ಅಲ್ಲಿ, -ಅಲು, -ಒಳಗೆ)'],
    }).flatMap(([id, [kn, en]]) => [[id, [kn, en]], [`${id}-plural`, [`${kn}, ಬಹುವಚನ`, `${en}, plural`]]])),
    negative: ['ನಿಷೇಧ (ಇಲ್ಲ, ಅಲ್ಲ)', 'Negative (ಇಲ್ಲ, ಅಲ್ಲ)'], joined: ['ಮುಂದಿನ ಪದದೊಂದಿಗೆ ಸಂಧಿ', 'Joined to the next word'] },
  verb: {
    base: ['ಧಾತು, ಆಜ್ಞೆ', 'Stem and command'], past: ['ಭೂತಕಾಲ', 'Past'], participle: ['ಭೂತ ಕೃದಂತ', 'Past participles'], present: ['ವರ್ತಮಾನಕಾಲ', 'Present'], future: ['ಭವಿಷ್ಯತ್ಕಾಲ', 'Future and habitual'],
    negative: ['ನಿಷೇಧ', 'Negative'], infinitive: ['ಭಾವರೂಪ, ವಿಧಿ', 'To do, may, must'], condition: ['ಪಕ್ಷಾರ್ಥ', 'If, though'], reflexive: ['ಕೊಳ್ಳು ಸೇರಿದ ರೂಪ', 'With ಕೊಳ್ಳು'], joined: ['ಮುಂದಿನ ಪದದೊಂದಿಗೆ ಸಂಧಿ', 'Joined to the next word'] },
};

/** Verbs that do not simply add -i or -du for the past. p: past participles; s: other stems; f: future relative participles; n: negative stem; w: single words; x: words that look like a form but nearly always are another word, with * for any ending. */
const IRREGULAR = {
  ಅಡು: { p: 'ಅಟ್ಟು' }, ಅಳು: { p: 'ಅತ್ತು' }, ಆಗು: { p: 'ಆಗಿ ಆದು ಆಯಿತು ಆಯಿತ್ತು ಆಯ್ತು', f: 'ಆಹ ಅಹ ಅಪ್ಪ', x: 'ಆಗ ಆಗಳು ಆಗಳೆ ಆಗಳೂ ಆಗಲೂ ಆಗಲೇ ಆಹಾ ಆಹಾರ* ಅಹಂ* ಅಪ್ಪಾ ಅಪ್ಪುವೆ* ಅಪ್ಪುವೇ ಅಪ್ಪಯ್ಯ* ಅಪ್ಪಣ್ಣ*' }, ಇಡು: { p: 'ಇಟ್ಟು' }, ಇರು: { p: 'ಇದ್ದು ಇರ್ದು', f: 'ಇಹ ಇಪ್ಪ ಇರ್ಪ', x: 'ಇಪ್ಪತ್ತ* ಇಹಪರ* ಇಹದ* ಇಹವಿಲ್ಲ' }, ಈ: { p: 'ಇತ್ತು', s: 'ಈಯು' }, ಉಗು: { p: 'ಒಕ್ಕು' }, ಉಡು: { p: 'ಉಟ್ಟು' },
  ಉಣ್ಣು: { p: 'ಉಂಡು', s: 'ಉಣು', f: 'ಉಂಬ' }, ಉಳು: { p: 'ಉತ್ತು' }, ಎನ್ನು: { p: 'ಎಂದು', s: 'ಎನು', f: 'ಎಂಬ', x: 'ಎನ್ನ ಎನ್ನನು ಎನ್ನನೆ ಎನ್ನನೂ ಎನ್ನವ*' }, ಏಳು: { p: 'ಎದ್ದು' }, ಒಯ್ಯು: { p: 'ಒಯ್ದು' }, ಒದೆ: { p: 'ಒದ್ದು' }, ಕದಿ: { p: 'ಕದ್ದು' }, ಕಳ್ಳು: { p: 'ಕದ್ದು', s: 'ಕಳು' }, ಕಾಣು: { p: 'ಕಂಡು', f: 'ಕಾಂಬ' }, ಕಾಯು: { p: 'ಕಾಯ್ದು ಕಾದು' }, ಕೀಳು: { p: 'ಕಿತ್ತು' }, ಕೆಡು: { p: 'ಕೆಟ್ಟು' },
  ಕೊಡು: { p: 'ಕೊಟ್ಟು' }, ಕುಡು: { p: 'ಕೊಟ್ಟು' }, ಕೊಯ್ಯು: { p: 'ಕೊಯ್ದು' }, ಕೊಲ್ಲು: { p: 'ಕೊಂದು', s: 'ಕೊಲು' }, ಕೊಳ್ಳು: { p: 'ಕೊಂಡು', s: 'ಕೊಳು', f: 'ಕೊಂಬ' }, ಗೆಯ್ಯು: { p: 'ಗೆಯ್ದು' }, ಗೆಲ್ಲು: { p: 'ಗೆದ್ದು', s: 'ಗೆಲು' }, ತರು: { p: 'ತಂದು', f: 'ತಪ್ಪ ತರ್ಪ', n: 'ತಾರು', w: 'ತಾ ತನ್ನಿ ತಾರಾ ತಾರೊ ತಾರೋ' }, ತಿನ್ನು: { p: 'ತಿಂದು', s: 'ತಿನು', f: 'ತಿಂಬ' }, ತೆರು: { p: 'ತೆತ್ತು' }, ತೇಯು: { p: 'ತೇದು ತೇಯ್ದು' }, ತೊಡು: { p: 'ತೊಟ್ಟು' },
  ನಗು: { p: 'ನಕ್ಕು' }, ನಡು: { p: 'ನಟ್ಟು' }, ನಿಲ್ಲು: { p: 'ನಿಂದು ನಿಂತು', s: 'ನಿಲು' }, ನೆಡು: { p: 'ನೆಟ್ಟು' }, ನೆಯ್ಯು: { p: 'ನೆಯ್ದು' }, ನೋಯು: { p: 'ನೊಂದು' }, ಪಡು: { p: 'ಪಟ್ಟು' }, ಪುಗು: { p: 'ಪೊಕ್ಕು' }, ಪೊಗು: { p: 'ಪೊಕ್ಕು' }, ಬಯ್ಯು: { p: 'ಬಯ್ದು' }, ಬರು: { p: 'ಬಂದು', f: 'ಬಪ್ಪ ಬರ್ಪ', n: 'ಬಾರು', w: 'ಬಾ ಬನ್ನಿ ಬಾರಾ ಬಾರೊ ಬಾರೋ ಬಾರೈ' }, ಬಿಡು: { p: 'ಬಿಟ್ಟು' }, ಬೀಳು: { p: 'ಬಿದ್ದು' }, ಬೇಯು: { p: 'ಬೆಂದು' },
  ಮಾಡು: { p: 'ಮಾಡಿ', f: 'ಮಾಳ್ಪ' }, ಮಿಗು: { p: 'ಮಿಕ್ಕು' }, ಮೀಯು: { p: 'ಮಿಂದು' }, ಮೆಲ್ಲು: { p: 'ಮೆದ್ದು', s: 'ಮೆಲು' }, ಮೇಯು: { p: 'ಮೇದು ಮೇಯ್ದು' }, ಸಲ್ಲು: { p: 'ಸಂದು', s: 'ಸಲು' }, ಸಾಯು: { p: 'ಸತ್ತು' }, ಸಿಗು: { p: 'ಸಿಕ್ಕು' }, ಸುಡು: { p: 'ಸುಟ್ಟು' }, ಸೋಲು: { p: 'ಸೋತು' },
  ಹಾಯು: { p: 'ಹಾಯ್ದು' }, ಹುಗು: { p: 'ಹೊಕ್ಕು' }, ಹೆರು: { p: 'ಹೆತ್ತು' }, ಹೊಗು: { p: 'ಹೊಕ್ಕು' }, ಹೊಯ್ಯು: { p: 'ಹೊಯ್ದು' }, ಹೊರು: { p: 'ಹೊತ್ತು' }, ಹೊರಡು: { p: 'ಹೊರಟು' }, ಹೋಗು: { p: 'ಹೋಗಿ ಹೋದು ಹೋಯಿತು ಹೋಯಿತ್ತು ಹೋಯ್ತು', f: 'ಹೋಹ' },
};
const list = (s) => (s ? s.split(' ') : []);
const cut = (s) => s.replace(/ು$/, '');
const either = (all) => `(?:${all.join('|')})`;

/** The verb that an irregular past belongs to: ಕೊಟ್ಟ and ಕೊಟ್ಟೆ lead to ಕೊಡು. */
export function verbOf(word) {
  const key = wordKey(word);
  return Object.keys(IRREGULAR).find((v) => list(IRREGULAR[v].p).some((p) => p.endsWith('ು') && cut(p).length > 2 && (key.replace(/[\u0cbe-\u0ccd]$/, '') === cut(p)))) ?? null;
}

const CASES = (g) => [ // g: the stem that takes the endings
  ['genitive', `${g}(?:a|aṁte|aṁt[ah]?a|aṁthā)`], ['locative', `${g}(?:al(?:li|liya|lige|lu|u)|oḷ(?:u|ag.*)?)`], ['instrumental', `${g}iṁ(?:d[ae](?:ṁ|li)?)?`]];

/** The cases of the plural. g: the stem, up to ರ್ or ಗಳ್. What else follows it is another word. */
const PLURAL = (g) => [...[['nominative', `${g}(?:u|irā)?`], ['accusative', `${g}(?:aṁ|anu|annu)`], ['dative', `${g}iṁ?ge`], ...CASES(g)].map(([id, re]) => [`${id}-plural`, re]), ['joined', `${g}.*`]];

function nounRules(l) {
  if (l.endsWith('a')) {
    // Both ಕಾಯಕದ and ಭಕ್ತನ: the texts tell which of the two a word takes.
    return [['nominative', `${l}(?:ṁ|vu|nu)?`], ['accusative', `${l}(?:va(?:ṁ|nu|nnu)?|m(?:aṁ|an)|n(?:aṁ|anu|annu))`],
      ['dative', `${l}(?:k?ke|k?kaṁ|ṁge|ge|ni(?:ṁ)?ge)`], ...CASES(`${l}[dn]`),
      ...PLURAL(`${l}(?:r|ṁdir)`).slice(0, -1), ...PLURAL(`${l}(?:ṁ|r|ṁdir)?gaḷ`)];
  }
  const u = l.endsWith('u');
  const s = u ? l.slice(0, -1) : l;
  const glide = /[ieīēy]$/.test(l) || l.endsWith('ai') ? `${l}y?` : `${l}v`; // ಮನೆಯ, ಗುರುವ, ಹೂವ
  const stems = either([...(u ? [s] : []), glide]);
  return [['nominative', `${l}(?:[yv]u)?`], ['dative', `(?:${l}|${stems}i)ṁ?ge`],
    ['genitive', `${u ? `(?:${stems}in|${s}(?=aṁt))` : `${stems}(?:in)?`}(?:a|aṁte|aṁt?ha|aṁthā)`], ['accusative', `${stems}(?:a|aṁ|anu|annu)`],
    ...CASES(`${stems}(?:in)?`), ...PLURAL(`${l}ṁ?gaḷ`)];
}

function verbRules(l, { p, s, f, n, w }) {
  const front = !l.endsWith('u');
  const roots = either([front ? l : l.slice(0, -1), ...list(s).map((x) => romanize(x).slice(0, -1))]);
  const open = front ? `${l}y` : roots; // before a vowel
  const joint = front ? `${l}(?:yu)?` : `${roots}u`; // before v and t
  const pasts = p ? list(p).filter((x) => x.endsWith('ು')).map((x) => romanize(x).slice(0, -1)) : [];
  const withI = !front && (!p || list(p).some((x) => x.endsWith('ಿ')));
  if (front && !p) pasts.push(`${l}d`, `${l}t`);
  if (withI && !pasts.length) pasts.push(`${roots}id`);
  const past = either(pasts);
  const early = either([...(withI ? [roots] : []), ...pasts]); // ಮಾಡಿತ್ತು, ಮಾಡಿಹೆನು beside ಕೊಟ್ಟಿತ್ತು, ಕೊಟ್ಟಿಹೆನು
  const participle = either([...(withI ? [`${roots}i`] : []), ...pasts.map((x) => `${x}u`)]);
  const future = either([`${joint}v`, ...list(f).map((x) => romanize(x).slice(0, -1))]);
  const no = n ? either(list(n).map((x) => romanize(x).slice(0, -1))) : open;
  const person = '(?:e|enu|eṁ|evu|eya|anu|aṁ|aḷu|aḷ|aru|ar|iri|ir|avu|uvu)';
  // ಕೊಟ್ಟವನು, ಕೊಡುವಾತ, ಕೊಟ್ಟುದಕ್ಕೆ: the participle as a person or a thing.
  const who = '(?:a|av[aru].*|avaṁge|aṁge|an(?:a|alli|iṁda)|ar(?:a|alli|ige|iṁge)|āt(?:a|aṁ|an.*)|uda(?:ṁ|nu|nnu|kke|ra.*|riṁ.*)?|udu|ada|adu|annak?ka.*|annabara.*)';
  return [['condition', `(?:${past}|${future})(?:aḍ(?:e|ū|ey[uū]|uṁ)|oḍ(?:e|ū|aṁ)|are|arū)`],
    ['reflexive', `${participle}(?:ko(?:ṁḍ|ṁb|ḷ).*)`],
    ['participle', `(?:${participle}|${past}${who})`],
    ['base', either([l, `${open}(?:${w ? '' : 'i|'}iri|irō?|ā|ō|o)`, ...list(w).map(romanize)])],
    ['past', `${past}(?:${person}|[āīē](?:nu?|ne|ḷu?|ḷe|ru?|re|tu?|vu?|ve)?)|${early}(?:itt?u|[ie]h[aeu].*)|${either(pasts.filter((x) => x.endsWith('t')))}u`],
    ['present', `${front ? `${l}[yv]?u` : `${joint}(?:vu)?`}tt?(?:[aāeiīēuo].*)?`],
    ['future', `${future}(?:${person}|${who}|ū?du)|${open}ūdu`],
    ['negative', `${no}(?:ad(?:e|u|a|ale|udu|uda)|anu|aḷu|aru|ar|avu|e|enu|eṁ|evu${n ? '|a' : ''})|${open}ad(?:e|a|ale)`],
    ['infinitive', `${open}(?:a|al|alu|ali|alk?ke|ali?k?ke|alāg.*|alpaṭ.*|a(?:bēk|bēḍ|bār|bahu|ball|ballu|lār|takk|khaḍ).*)`]];
}

/**
 * How to know the forms of a word. isWord tells whether letters in ISO 15919 are a word of the texts.
 * prefixes: how the forms may begin, in Kannada; groupOf: the heading for a word in ISO 15919, or null when it is no form.
 */
export function formsOf(word, kind, isWord) {
  const key = wordKey(word);
  const l = romanize(key);
  const verb = kind === 'verb' ? IRREGULAR[key] ?? {} : null;
  const rules = (verb ? verbRules(l, verb) : nounRules(l)).map(([g, re]) => [g, new RegExp(`^(?:${re})$`)]);
  const others = list(verb?.x).map((x) => romanize(x));
  const other = (w) => others.some((x) => (x.endsWith('*') ? w.startsWith(x.slice(0, -1).replace(/a$/, '')) : w === x));
  const whole = (w) => (other(w) ? null : rules.find(([, re]) => re.test(w))?.[0] ?? null);
  const bare = l.endsWith('u') ? null : l; // ಭಕ್ತ and ಇ would make ಭಕ್ತಿ, another word
  /** A form whose last vowel gave way to the vowel of the next word, or that took ಯ or ವ before it. */
  const before = (head) => {
    if (!verb && /[^k]k$/.test(head)) return null; // ಭಕ್ತಕಾಯ is not ಭಕ್ತಕೆ and ಆಯ
    for (const v of 'uaei') if (head + v !== bare && whole(head + v)) return whole(head + v);
    const glided = head.slice(0, -1);
    return (head.endsWith('y') && /[ieīēa]$/.test(glided)) || (head.endsWith('v') && /[uaāoō]$/.test(glided)) ? whole(glided) : null;
  };
  const prefixes = [...new Set([key, ...(verb ? ['p', 's', 'f', 'n', 'w'].flatMap((k) => list(verb[k])) : [])].map(cut))];
  return {
    prefixes: prefixes.filter((a) => !prefixes.some((b) => b !== a && a.startsWith(b))),
    groupOf(w) {
      // ಹಂಗಿಲ್ಲದೆ, ಭಕ್ತನಲ್ಲ; not ಭಕ್ತನಲ್ಲಾದ and ಲಿಂಗದಲ್ಲಡಗಿ, where ಅಲ್ಲಿ is joined to the next word.
      if (!verb) for (const m of w.matchAll(/(?:ill|all)(?:a(?:$|[dvy]|ṇṇ)|ā$|eṁ[bd])/g)) if (before(w.slice(0, m.index))) return 'negative';
      const own = whole(w);
      if (own || other(w)) return own;
      // From the end, so that the longest form is the one that was joined.
      for (let i = w.length - 1; i > 1; i--) {
        if (!/[aāiīuūeēoō]/.test(w[i]) || /[aāiīuūeēoō]/.test(w[i - 1])) continue;
        const rest = w.slice(i);
        const emphasis = /^[eēoōūā]$/.test(rest); // ಕೊಟ್ಟನೇ, ಹಂಗೂ
        // Very short words, and ಅಕ್ಕೆ, turn up inside other words by chance.
        const group = (emphasis || (rest.length > (/^[āīūēō]/.test(rest) ? 2 : 3) && rest !== 'akke' && !/^u[^ṁḷṇ]/.test(rest) && isWord(rest))) && before(w.slice(0, i));
        if (group) return emphasis ? group : 'joined';
      }
      return null;
    },
  };
}

/** What was asked for as a dictionary word, and whether to decline or conjugate it. kind: what the reader chose, if anything. */
async function lemma({ db, corpus, lexicon }, term, kind) {
  const seen = isKannada(term) ? [wordKey(term)] : corpus.matchWords(term).sort((a, b) => corpus.freq[b] - corpus.freq[a]).map((i) => corpus.words[i]);
  if (!seen.length || term.includes('*')) return null;
  const { glossary, dictionary } = await lexicon();
  const has = (w) => w in IRREGULAR || glossary.has(w) || dictionary.has(w);
  /** Alar opens each meaning with the kind of word: (noun), (verb). */
  const kinds = async (w) => new Set((await db.all("SELECT DISTINCT substr(meaning, 1, 8) AS kind FROM dictionary WHERE word = ? AND meaning LIKE '(%'", w)).map((r) => r.kind.match(/\w+/)?.[0]).map((k) => (k === 'verb' || !k ? k : 'noun')));
  const typed = seen.find(has) ?? seen[0];
  const ofKind = (w, k) => formsOf(w, k, corpus.joins).groupOf(romanize(typed));
  const all = (w, k) => corpus.forms(w, k).filter((f) => corpus.words[f.id] !== w);
  const uses = (some) => some.reduce((n, f) => n + corpus.freq[f.id], 0);
  /** The negative of a noun is ಇಲ್ಲ or ಅಲ್ಲ joined to it. */
  const bySandhi = (g, k) => g === 'joined' || (k === 'noun' && g === 'negative');
  let word = typed;
  const verb = !(typed in IRREGULAR) && kind !== 'noun' && verbOf(typed);
  if (verb) {
    // ಬಂದ and ಕೊಟ್ಟೆ are also nouns in the dictionaries, ಹೊತ್ತು is a common one. A noun that is in use has forms that are not the verb's.
    const conjugated = new Set(corpus.forms(verb, 'verb').map((f) => f.id));
    const declined = has(typed) ? all(typed, 'noun').filter((f) => !bySandhi(f.group, 'noun')) : [];
    if (kind || uses(declined.filter((f) => conjugated.has(f.id))) >= uses(declined) * 0.9) return { word: verb, kind: 'verb' };
  }
  const irregular = Object.keys(IRREGULAR).filter((v) => list(IRREGULAR[v].p).some((x) => cut(x).length > 2 && typed.startsWith(cut(x))));
  const alone = has(typed) && !uses(all(typed, 'noun')) && !uses(all(typed, 'verb'));
  if (!has(typed) || alone) {
    // Of the dictionary words that it can be a form of, the one most in use: ಅರಿಯರು is from ಅರಿ, not ಅರಿಯ. One that explains it without sandhi goes first.
    let best = [false, 0];
    for (const w of new Set([...(alone ? [] : [...candidates(typed)].map(([f]) => f).filter(has)), ...irregular])) {
      for (const k of kind ? [kind] : w in IRREGULAR ? ['verb'] : ['noun', 'verb']) {
        const g = ofKind(w, k);
        const found = [!bySandhi(g, k), g ? uses(corpus.forms(w, k)) : 0];
        if (found[1] && (found[0] - best[0] || found[1] - best[1]) > 0) { best = found; word = w; }
      }
    }
  }
  if (kind) return { word, kind };
  if (word in IRREGULAR) return { word, kind: 'verb' };
  if (word !== typed && !ofKind(word, 'noun') !== !ofKind(word, 'verb')) return { word, kind: ofKind(word, 'verb') ? 'verb' : 'noun' };
  const known = await kinds(word);
  if (known.size === 1) return { word, kind: [...known][0] };
  return { word, kind: uses(all(word, 'verb')) > uses(all(word, 'noun')) ? 'verb' : 'noun' };
}

/**
 * The forms to search for, for each word of a query: { sets, asked }. sets goes to corpus.search;
 * asked: [{ word, kind, forms: [{ word, count, group, off }] }], the most used first.
 * as: noun or verb; skip: forms, and groups as "+past", that the reader left out, with commas between.
 */
export async function formSets(site, query, { as, skip } = {}) {
  const { corpus } = site;
  const kind = Object.hasOwn(GROUPS, as ?? '') ? as : undefined;
  const out = new Set(String(skip ?? '').split(',').slice(0, 300));
  const asked = await Promise.all(corpus.terms(query).map(async (term) => {
    const found = await lemma(site, term, kind);
    if (!found) return { word: term, kind: null, forms: corpus.matchWords(term).map((id) => ({ id, word: corpus.words[id], count: corpus.freq[id], off: false })) };
    return { ...found, forms: corpus.forms(found.word, found.kind).map(({ id, group }) => ({ id, group, word: corpus.words[id], count: corpus.freq[id], off: out.has(corpus.words[id]) || out.has(`+${group}`) })).sort((a, b) => b.count - a.count) };
  }));
  return { asked, sets: asked.map((a) => a.forms.filter((f) => !f.off).map((f) => f.id)) };
}
