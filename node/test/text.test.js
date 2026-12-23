import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isSpelt, learnEndings } from '../src/spelling.js';
import { load, transliterate } from '../assets/js/ime.js';
import { century, fold, latin, romanize } from '../src/kannada.js';
import { diff, seenHash } from '../src/edit.js';
import { esc, html, json } from '../src/html.js';
import { repairer } from '../src/repair.js';
import { parseCsv } from '../src/routes/admin.js';
import { locate } from '../src/routes/notes.js';
import { addresses, wording } from '../src/sites.js';
import { csv } from '../src/views/ui.js';

test('Latin letters: scholarly, everyday and loose', () => {
  assert.equal(romanize('ಬಸವಣ್ಣ ಶಿವಶರಣ'), 'basavaṇṇa śivaśaraṇa');
  assert.equal(latin('ಅಕ್ಕಮಹಾದೇವಿ ಚೆನ್ನ ಶಿವ ಸಂಗ'), 'Akkamahadevi Chenna Shiva Sanga');
  assert.equal(fold('ಕಾಯಕ'), fold('kaayaka'));
  assert.equal(fold('ಶಂಕರ'), fold('Shankara'));
});
test('centuries from free text', () => {
  assert.deepEqual(['1160', '೧೧೬೦', '12ನೇ ಶತಮಾನ', 'ಹನ್ನೆರಡನೆಯ ಶತಮಾನ', '', null, '1200'].map(century), [12, 12, 12, 12, null, null, 12]);
});
test('typing by sound', async () => {
  const method = await load('kn-transliteration');
  let text = ''; let context = '';
  for (const key of 'namaskAra basavaNNa') {
    text = text.slice(0, -method.maxKeyLength) + (transliterate(method, text.slice(-method.maxKeyLength) + key, context) ?? text.slice(-method.maxKeyLength) + key);
    context = (context + key).slice(-method.contextLength);
  }
  assert.equal(text, 'ನಮಸ್ಕಾರ ಬಸವಣ್ಣ');
});
test('a note finds its passage after the text was corrected', () => {
  const n = { quote: 'ಮಾಡುವ', start_at: 6, prefix: 'ಕಾಯಕ ', suffix: ' ಭಕ್ತ' };
  assert.equal(locate('ಕಾಯಕ ಮಾಡುವ ಭಕ್ತ', n), 5);
  assert.equal(locate('ಮಾಡುವ ಜನ, ಕಾಯಕ ಮಾಡುವ ಭಕ್ತ', n), 15, 'the surroundings decide between two');
  assert.equal(locate('ಬೇರೆ ಪಠ್ಯ', n), null);
});
test('differences and stale forms', () => {
  assert.deepEqual(diff('a b c', 'a x c'), [['same', 'a '], ['gone', 'b'], ['new', 'x'], ['same', ' c']]);
  assert.equal(seenHash({ a: 'x\r\ny' }, ['a']), seenHash({ a: 'x\ny' }, ['a']));
  assert.notEqual(seenHash({ a: 'x' }, ['a']), seenHash({ a: 'y' }, ['a']));
});
test('CSV in and out', () => {
  assert.deepEqual(parseCsv('\ufeffa,"b, ""c""\nd"\r\n\r\ne,f'), [['a', 'b, "c"\nd'], ['e', 'f']]);
  assert.equal(csv([['=1+1', 'a"b', -3]]), '\ufeff\'=1+1,"a""b",-3\r\n');
});
test('nothing typed becomes HTML', () => {
  assert.equal(String(html`<p title="${'"><script>'}">${['<b>', html`<i>${'&'}</i>`]}</p>`), '<p title="&quot;&gt;&lt;script&gt;">&lt;b&gt;<i>&amp;</i></p>');
  assert.equal(esc("'"), '&#39;');
  assert.ok(!String(json({ a: '</script>' })).includes('</script>'));
});
test('wording and addresses of another literature', () => {
  const t = wording([['ವಚನಗಳ', 'ಕೀರ್ತನೆಗಳ'], ['ವಚನ', 'ಕೀರ್ತನೆ']]);
  assert.equal(t('ವಚನಗಳು: \u0001ವಚನ\u0001 ವಚನ'), 'ಕೀರ್ತನೆಗಳು: ವಚನ ಕೀರ್ತನೆ');
  const { inward, outward } = addresses({ '/vachanas': '/poems' });
  assert.equal(outward('/vachanas/1?x=1'), '/poems/1?x=1');
  assert.equal(outward('/vachanasx'), '/vachanasx');
  assert.equal(inward('/poems'), '/vachanas');
});
test('words damaged by an old font are put right only when undamaged text supports it', () => {
  const repair = repairer(['ಜ್ಞಾನ', 'ಸುಜ್ಞಾನದ', 'ಚೌಡಯ್ಯ', 'ಸ್ಮೃತಿ', 'ಸೂಕ್ಷ್ಮ', 'ಹೋಯಿತ್ತು', 'ಸಾಧಿಸಿ', 'ಮೀರಿ', 'ತ್ರೈಜಗ']);
  assert.equal(repair('ಜಾÕನ, Zõ್ಞಡಯ್ಯ\nಸ್ಮøತಿ ಸೂಕ್ಷ ್ಮ ಹೋುತ್ತು. ಸಾದ್ಥಿಸಿ ವಿೂರಿ ತ್ರೆ ೈಜಗ').text, 'ಜ್ಞಾನ, ಚೌಡಯ್ಯ\nಸ್ಮೃತಿ ಸೂಕ್ಷ್ಮ ಹೋಯಿತ್ತು. ಸಾಧಿಸಿ ಮೀರಿ ತ್ರೈಜಗ');
  const doubtful = repair('ಕÀಠಪಾವಡ ಶWದಘೆ');
  assert.equal(doubtful.text, 'ಕÀಠಪಾವಡ ಶWದಘೆ', 'nothing is guessed');
  assert.deepEqual(doubtful.changes.map((c) => c.sure), [false, false]);
  const sound = 'ಕೂಡಲಸಂಗಮದೇವಾ (೧೨) "abc" ಶಾಂತಿ ಃ\r\nಬಸವಣ್ಣ — 423';
  assert.deepEqual(repair(sound), { text: sound, changes: [] });
});

test('a dictionary word is known with the endings the texts use', () => {
  const heads = new Set(['ಮಾಡು', 'ನೋಡು', 'ಹೇಳು', 'ಮನೆ']);
  const endings = new Set(learnEndings(['ಮಾಡಿದ', 'ನೋಡಿದ', 'ಮನೆಯಲ್ಲಿ'], heads, 2));
  const spelt = (w) => isSpelt(w, { known: () => false, heads, endings });
  assert.ok(endings.has('ಿದ') && !endings.has('ಯಲ್ಲಿ'));
  assert.ok(spelt('ಹೇಳು') && spelt('ಹೇಳಿದ'));
  assert.ok(!spelt('ಹೆಳಿದ') && !spelt('ಮನೆಯಲ್ಲಿ'));
});
