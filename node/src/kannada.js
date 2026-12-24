// Kannada text handling. Runs on the server and in the browser.
export const LETTERS = [
  'ಅ', 'ಆ', 'ಇ', 'ಈ', 'ಉ', 'ಊ', 'ಋ', 'ಎ', 'ಏ', 'ಐ', 'ಒ', 'ಓ', 'ಔ',
  'ಕ', 'ಖ', 'ಗ', 'ಘ', 'ಙ', 'ಚ', 'ಛ', 'ಜ', 'ಝ', 'ಞ', 'ಟ', 'ಠ', 'ಡ', 'ಢ', 'ಣ', 'ತ', 'ಥ', 'ದ', 'ಧ', 'ನ',
  'ಪ', 'ಫ', 'ಬ', 'ಭ', 'ಮ', 'ಯ', 'ರ', 'ಱ', 'ಲ', 'ವ', 'ಶ', 'ಷ', 'ಸ', 'ಹ', 'ಳ'];

/** The form in which words are compared: NFC, lower case, no zero-width joiners or marks. */
export const wordKey = (s) => String(s ?? '').normalize('NFC').replace(/[\u200b-\u200d\ufeff]/g, '').toLowerCase().trim();
export const hasLetter = (s) => /[\p{L}\p{N}]/u.test(s);
export const squish = (s) => String(s ?? '').trim().replace(/\s+/g, ' ');
/** First letter of the text, passing over opening quotes and brackets. */
export const firstLetter = (s) => String(s ?? '').match(/[\p{L}\p{N}]/u)?.[0] ?? null;

/** A word is a run of letters, vowel signs, digits and joiners. */
const WORD = /[\p{L}\p{M}\p{N}\u200b-\u200d]+/gu;
export function* tokens(text) {
  for (const m of String(text ?? '').matchAll(WORD)) {
    if (hasLetter(m[0])) yield { start: m.index, end: m.index + m[0].length, text: m[0] };
  }
}

const VOWELS = { ಅ: 'a', ಆ: 'ā', ಇ: 'i', ಈ: 'ī', ಉ: 'u', ಊ: 'ū', ಋ: 'r̥', ೠ: 'r̥̄', ಎ: 'e', ಏ: 'ē', ಐ: 'ai', ಒ: 'o', ಓ: 'ō', ಔ: 'au' };
const SIGNS = { 'ಾ': 'ā', 'ಿ': 'i', 'ೀ': 'ī', 'ು': 'u', 'ೂ': 'ū', 'ೃ': 'r̥', 'ೄ': 'r̥̄', 'ೆ': 'e', 'ೇ': 'ē', 'ೈ': 'ai', 'ೊ': 'o', 'ೋ': 'ō', 'ೌ': 'au' };
const CONSONANTS = {
  ಕ: 'k', ಖ: 'kh', ಗ: 'g', ಘ: 'gh', ಙ: 'ṅ', ಚ: 'c', ಛ: 'ch', ಜ: 'j', ಝ: 'jh', ಞ: 'ñ', ಟ: 'ṭ', ಠ: 'ṭh', ಡ: 'ḍ', ಢ: 'ḍh', ಣ: 'ṇ',
  ತ: 't', ಥ: 'th', ದ: 'd', ಧ: 'dh', ನ: 'n', ಪ: 'p', ಫ: 'ph', ಬ: 'b', ಭ: 'bh', ಮ: 'm', ಯ: 'y', ರ: 'r', ಱ: 'ṟ', ಲ: 'l', ಳ: 'ḷ', ೞ: 'ḻ',
  ವ: 'v', ಶ: 'ś', ಷ: 'ṣ', ಸ: 's', ಹ: 'h' };
const VIRAMA = '್';

/** Kannada in Latin letters by ISO 15919. */
export function romanize(text) {
  const s = String(text ?? '').normalize('NFC').replace(/[\u200b-\u200d]/g, '');
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (CONSONANTS[c]) {
      out += CONSONANTS[c];
      const next = s[i + 1];
      if (next === VIRAMA) i++;
      else if (SIGNS[next]) { out += SIGNS[next]; i++; }
      else if (next !== '಼') out += 'a';
    } else if (VOWELS[c]) out += /a$/.test(out) && 'ಇಉ'.includes(c) ? `:${VOWELS[c]}` : VOWELS[c];
    else if (c === 'ಂ') out += 'ṁ';
    else if (c === 'ಃ') out += 'ḥ';
    else if (c === 'ಽ') out += '’';
    else if (c === '಼') continue;
    else if (c >= '೦' && c <= '೯') out += String(c.charCodeAt(0) - 0x0ce6);
    else out += c;
  }
  return out;
}

/** The scripts a vachana can be read in: value, name in that script, language tag. */
export const SCRIPTS = [['kn', 'ಕನ್ನಡ', 'kn'], ['iso', 'ISO 15919', 'kn-Latn'], ['deva', 'देवनागरी', 'kn-Deva'], ['telu', 'తెలుగు', 'kn-Telu'], ['taml', 'தமிழ்', 'kn-Taml'], ['mlym', 'മലയാളം', 'kn-Mlym']];

// Unicode gives the scripts of India one order, so most letters are a fixed distance apart. ೞ is the exception.
const BLOCKS = { deva: [0x0900, 'ऴ'], telu: [0x0c00, 'ఴ'], mlym: [0x0d00, 'ഴ'] };
/** Kannada words in another script, letter by letter. The language stays Kannada. */
export function inScript(text, script) {
  if (script === 'iso') return romanize(text);
  const s = String(text ?? '').normalize('NFC').replace(/[\u200b-\u200d]/g, '');
  if (script === 'taml') return tamil(s);
  if (!BLOCKS[script]) return text;
  const [block, zha] = BLOCKS[script];
  const out = s.replace(/[\u0c82-\u0cef]/g, (c) => (c === 'ೞ' ? zha : c === '\u0cbc' && script !== 'deva' ? '' : String.fromCharCode(c.charCodeAt(0) - 0x0c80 + block)));
  if (script !== 'mlym') return out;
  // Malayalam has letters of their own for a consonant that closes a word, and for r before a consonant.
  return out.replace(/([ണനരലള])\u0d4d(?![\u0d00-\u0d7f])/g, (_, c) => 'ൺൻർൽൾ'['ണനരലള'.indexOf(c)]).replace(/ര\u0d4d(?=[ക-ഹ])(?![യരവ])/g, 'ർ');
}

const TAMIL = {
  ಕ: 'க', ಖ: 'க²', ಗ: 'க³', ಘ: 'க⁴', ಙ: 'ங', ಚ: 'ச', ಛ: 'ச²', ಜ: 'ஜ', ಝ: 'ஜ²', ಞ: 'ஞ', ಟ: 'ட', ಠ: 'ட²', ಡ: 'ட³', ಢ: 'ட⁴', ಣ: 'ண', ತ: 'த', ಥ: 'த²', ದ: 'த³', ಧ: 'த⁴', ನ: 'ன',
  ಪ: 'ப', ಫ: 'ப²', ಬ: 'ப³', ಭ: 'ப⁴', ಮ: 'ம', ಯ: 'ய', ರ: 'ர', ಱ: 'ற', ಲ: 'ல', ಳ: 'ள', ೞ: 'ழ', ವ: 'வ', ಶ: 'ஶ', ಷ: 'ஷ', ಸ: 'ஸ', ಹ: 'ஹ' };
/** Tamil has one letter where Kannada has up to four. A small number after the syllable tells them apart, as in printed Sanskrit hymns: க, க², க³, க⁴. */
function tamil(s) {
  const kannada = (c) => c >= '\u0c80' && c <= '\u0cff';
  return s.replace(/([ಕ-ಹೞ])([\u0cbe-\u0ccd]?)|[\u0c82-\u0cef]/g, (c, letter, sign, at) => {
    const next = s[at + c.length] ?? '';
    if (letter) {
      let [base, number = ''] = TAMIL[letter];
      if (letter === 'ನ' && (!kannada(s[at - 1] ?? '') || (sign === VIRAMA && /[ತ-ಧ]/.test(next)))) base = 'ந'; // the n that opens a word or stands before t
      if (sign === 'ೃ' || sign === 'ೄ') return `${base}\u0bcd${number}ரு`;
      return base + (sign && String.fromCharCode(sign.charCodeAt(0) - 0x0100)) + number;
    }
    if (c === 'ಂ') return /[ಕ-ಙ]/.test(next) ? 'ங்' : /[ಚ-ಞ]/.test(next) ? 'ஞ்' : /[ಟ-ಣ]/.test(next) ? 'ண்' : /[ತ-ನ]/.test(next) ? 'ந்' : 'ம்'; // the nasal of the consonant that follows
    if (c === 'ಃ') return 'ஃ';
    if (c === 'ಽ') return '’';
    if (c === 'ಋ' || c === 'ೠ') return 'ரு';
    if (c >= '೦') return String(c.charCodeAt(0) - 0x0ce6);
    return /[ಅ-ಔ]/.test(c) ? String.fromCharCode(c.charCodeAt(0) - 0x0100) : '';
  });
}

/** The everyday Latin spelling that people search for: ಬಸವಣ್ಣ gives "Basavanna", ಶಿವ gives "Shiva". */
export function latin(text) {
  return romanize(text).normalize('NFD').replace(/[ṣś]|s\u0323|s\u0301/g, 'sh').replace(/ch/g, 'chh').replace(/c(?!h)/g, 'ch')
    .replace(/r\u0325/g, 'ru').replace(/m\u0307(?=[pbm]|\P{L}|$)/gu, 'm').replace(/m\u0307/g, 'n').replace(/[\u0300-\u036f:]/g, '')
    .replace(/(^|[\s(,.-])(\p{Ll})/gu, (_, a, b) => a + b.toUpperCase());
}

/** One loose Latin spelling for every way of typing a word: "sanga", "saṅga", "sangha" and ಸಂಗ all give "sanga". */
export function fold(s) {
  return romanize(s).toLowerCase().normalize('NFD').replace(/ṣ|s\u0323|s\u0301/g, 'sh').replace(/[\u0300-\u036f:’]/g, '')
    .replace(/x/g, 'ks').replace(/q/g, 'k').replace(/w/g, 'v').replace(/z/g, 'j').replace(/f/g, 'p')
    .replace(/ee/g, 'i').replace(/oo/g, 'u')
    .replace(/([kgcjtdpbs])h/g, '$1').replace(/m(?=[pbkgcjtd])/g, 'n').replace(/(.)\1+/g, '$1');
}
export const isKannada = (s) => /[\u0c80-\u0cff]/.test(s);

const latinDigits = (s) => s.replace(/[೦-೯]/g, (d) => String(d.charCodeAt(0) - 0x0ce6));
export const kannadaDigits = (s) => String(s).replace(/\d/g, (d) => String.fromCharCode(0x0ce6 + Number(d)));

const ORDINALS = [['ಹನ್ನೊಂದ', 11], ['ಹನ್ನೆರಡ', 12], ['ಹದಿಮೂರ', 13], ['ಹದಿನಾಲ್ಕ', 14], ['ಹದಿನೈದ', 15], ['ಹದಿನಾರ', 16], ['ಹದಿನೇಳ', 17], ['ಹದಿನೆಂಟ', 18], ['ಹತ್ತೊಂಬತ್ತ', 19], ['ಹತ್ತನ', 10]];
/** Century from a free-text period such as "1160", "೧೧೬೦" or "ಹನ್ನೆರಡನೆಯ ಶತಮಾನ"; null when it cannot be told. */
export function century(period) {
  const s = latinDigits(String(period ?? ''));
  const year = s.match(/\d{3,4}/);
  if (year) return Math.floor((Number(year[0]) - 1) / 100) + 1;
  const n = s.match(/\d{1,2}/);
  if (n) return Number(n[0]);
  return ORDINALS.find(([w]) => s.includes(w))?.[1] ?? null;
}
