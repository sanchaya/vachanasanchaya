import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { cover, stores } from '../src/books.js';
import { newTabs } from '../src/html.js';
import { onlyPoints } from '../src/lexicon.js';
import { vachanaPath, vachanakaaraPath } from '../src/text.js';
import { PEOPLE, eventually, seen, start } from './helper.js';
import { markWomen } from '../src/engage.js';

let s; let ask; let db;
before(async () => { s = await start({ razorpayWebhookSecret: 'hook' }); ({ ask, db } = s); });
after(() => s.stop());
const text = async (id) => (await db.get('SELECT * FROM vachanas WHERE id = ?', id));
const path = async (id) => vachanaPath(await text(id));

test('reading pages answer in both languages', async () => {
  for (const p of ['/', '/vachanas', '/vachanakaaras', '/research', '/ngram?words=ಕಾಯಕ,ಭಕ್ತಿ', '/phrases?n=2', '/compare?a=1&b=2', '/glossaries', '/reference_books', '/about_us', '/help', '/word_lists', '/support', '/vachanas/ai_search', '/vachanas/saved', await path(1), `${await path(1)}/cite`, vachanakaaraPath({ id: 1, name: 'ಬಸವಣ್ಣ' }), '/research/ಕಾಯಕ']) {
    for (const lang of ['', '/en']) {
      const r = await ask(lang + (p === '/' && lang ? '' : p));
      assert.equal(r.statusCode, 200, lang + p);
      assert.match(r.body, lang ? /<html lang="en"/ : /<html lang="kn"/);
      assert.doesNotMatch(r.body, /undefined|\[object/, lang + p);
    }
  }
});
test('search: whole word, part of a word, Latin letters, and views', async () => {
  const count = async (q) => Number((await ask(`/en/vachanas?${q}`)).body.match(/([\d,]+)<\/b> times in/)?.[1] ?? 0);
  assert.equal(await count('vachana=ಕಾಯಕ'), 2);
  assert.equal(await count('vachana=ಕಾಯಕ&search_type=like_search'), 3);
  const whole = (await ask('/en/vachanas?vachana=ಕಾಯಕ')).body;
  assert.match(whole, /search_type=like_search[^>]*>Any part of a word: 3 times in/, 'a search for the whole word also counts its longer forms');
  assert.match(whole, /<th scope="col" title="[^"]+">Any part<\/th>/);
  assert.doesNotMatch((await ask('/en/vachanas?vachana=ಕಾಯಕ&search_type=like_search')).body, /class="wider"/);
  assert.equal(await count('vachana=kayaka'), 2);
  assert.equal(await count('vachana=ಭಕ್ತನ ತೋರಾ'), 3);
  assert.equal(await count('vachana=ಭಕ್ತನ ತೋರಾ&vachanakaara=1'), 1);
  assert.equal(await count('vachana=ಭಕ್ತನ&vachanakaara=1&vachanakaara=2'), await count('vachana=ಭಕ್ತನ&vachanakaara=1,2'));
  assert.equal(await count('vachana=zzz'), 0);
  for (const view of ['kwic', 'spread', 'near']) assert.equal((await ask(`/vachanas?vachana=ಭಕ್ತನ&view=${view}`)).statusCode, 200, view);
});
test('a test address asks search engines to stay away, the real one does not', async () => {
  assert.equal((await ask('/')).headers['x-robots-tag'], undefined);
  const other = await start({ noindex: true });
  try {
    for (const p of ['/', '/', '/vachanas/1', '/nope']) assert.equal((await other.ask(p)).headers['x-robots-tag'], 'noindex, nofollow', p);
  } finally { await other.stop(); }
});
test('a preview takes no accounts or messages, and keeps no donors', async () => {
  const other = await start({ preview: true });
  try {
    const page = await other.ask('/en/vachanas/1', {});
    const { body } = await other.ask(page.headers.location ?? '/en/vachanas/1');
    assert.match(body, /ಕಾಯಕವೇ/);
    assert.doesNotMatch(body, /user_feedbacks/);
    const give = (await other.ask('/en/support')).body;
    assert.match(give, /data-razorpay="pl_\w+"/);
    assert.doesNotMatch(give, /donations\/reminder/);
    assert.match((await ask('/en/support')).body, /donations\/reminder/);
    for (const p of ['/en/login', '/users/sign_up', '/en/users/password/new']) assert.equal((await other.ask(p)).statusCode, 403, p);
    const people = await other.db.value('SELECT COUNT(*) FROM users');
    for (const [p, form] of Object.entries({
      '/user_feedbacks': { feedbackable_type: 'Vachana', feedbackable_id: 1, comment: 'x' }, '/donations/reminder': { name: 'x', email: 'x@example.org' },
      '/en/users/sign_up': { name: 'x', email: 'x@example.org', password: 'a good password' }, '/users/sign_in': { email: 'admin@example.org', password: 'a good password' },
      '/donations': { amount: 1 }, '/donations/webhook': { a: 1 }, '/notes': { a: 1 }, '/vachanas/ai_search': { q: 'x' },
    })) assert.equal((await other.ask(p, { form })).statusCode, 403, p);
    for (const t of ['user_feedbacks', 'donation_reminders', 'donations']) assert.equal(await other.db.value(`SELECT COUNT(*) FROM ${t}`), 0, t);
    assert.equal(await other.db.value('SELECT COUNT(*) FROM users'), people);
    assert.equal((await other.ask('/glossaries/search', { form: { q: 'ಕಾಯಕ' } })).statusCode, 303);
  } finally { await other.stop(); }
});
test('no JSON or TEI copies of a vachana', async () => {
  for (const ext of ['json', 'xml']) {
    const r = await ask(`/vachanas/1.${ext}`);
    assert.equal(r.statusCode, 301);
    assert.equal(decodeURI(r.headers.location), await path(1));
  }
  assert.doesNotMatch((await ask(await path(1))).body, /TEI|\.xml"/);
});
test('the words of a vachana, with meanings for inflected forms', async () => {
  const words = (await ask('/vachanas/1/words')).json();
  assert.deepEqual(words.slice(0, 2), [{ word: 'ಕಾಯಕವೇ', known: true }, { word: 'ಕೈಲಾಸ', known: false }]);
  assert.equal((await ask('/words/ಕಾಯಕವೇ')).json().meanings[0].word, 'ಕಾಯಕ');
  const other = await start();
  try {
    await other.db.insert('glossaries', { word: 'ಮಾಡ', meanings: 'ಮನೆ' });
    await other.db.run('INSERT INTO dictionary (word, meaning, source) VALUES (?, ?, ?)', 'ಮಾಡಿ', 'having done', 'x');
    assert.deepEqual((await other.ask('/words/ಮಾಡಿದಡೆ')).json().meanings.map((m) => m.word), ['ಮಾಡಿ']);
  } finally { await other.stop(); }
  assert.match((await ask(`${await path(1)}?part=1`)).body, /data-meanings="1"/);
});
test('long lists of vachanas come ten at a time, and none is lost between pages', async () => {
  const fresh = await start();
  try {
    for (let i = 10; i < 21; i++) await fresh.db.insert('vachanas', { id: i, vachana: `ಪರೀಕ್ಷೆ ${i}`, vachanaid: i, vachanakaara_id: 1, vachana_first_letter: 'ಪ' });
    const links = (r) => r.body.match(/class="verse-link" href="[^"]+"/g) ?? [];
    const [first, second] = [await fresh.ask('/vachanas'), await fresh.ask('/vachanas?page=2')];
    assert.equal(links(first).length, 10);
    assert.match(first.body, /rel="next" href="[^"]*page=2"/);
    assert.equal(new Set([...links(first), ...links(second)]).size, 15);
    assert.doesNotMatch(second.body, /rel="next"/);
  } finally { await fresh.stop(); }
});
test('books: stores, the affiliate tag, and import from a file', async () => {
  assert.deepEqual(stores('javascript:alert(1) https://www.flipkart.com/a https://www.amazon.in/dp/1?tag=other-21 https://notamazon.in/x https://www.amazon.com/dp/2', 'ours-21').map((s) => [s.name, s.href, s.paid]), [
    ['Amazon', 'https://www.amazon.in/dp/1?tag=ours-21', true], ['Amazon', 'https://www.amazon.com/dp/2', false], ['Flipkart', 'https://www.flipkart.com/a', false], ['notamazon.in', 'https://notamazon.in/x', false]]);
  assert.equal(cover({ read_url: 'https://archive.org/details/abc', cover_url: 'https://m.media-amazon.com/images/I/1.jpg' }), 'https://archive.org/services/img/abc');
  const fresh = await start({ amazonTag: 'ours-21' });
  try {
    const csv = 'title,author,year,read_url,buy_urls\nಹೊಸದು,ಅ,2001,,https://www.amazon.in/dp/1 https://shop.example.org/b\nಹಳೆಯದು,ಆ,1905,https://archive.org/details/abc,\nಅಂಗಡಿ,ಈ,1990,,https://shop.example.org/c https://www.totalkannada.com/c\n,ಇ,,,\n';
    await fresh.ask('/admin/books/import', { as: 'reviewer', form: { csv } });
    assert.equal(await fresh.db.value('SELECT COUNT(*) FROM books'), 0, 'only an administrator can import');
    for (let i = 0; i < 2; i++) await fresh.ask('/admin/books/import', { as: 'admin', form: { csv } });
    assert.equal(await fresh.db.value('SELECT COUNT(*) FROM books'), 3);
    const all = (await fresh.ask('/books')).body;
    assert.ok(all.indexOf('ಹಳೆಯದು') < all.indexOf('ಹೊಸದು'), 'the oldest first');
    assert.match(all, /href="\/books\?buy=1&q=[^"]+" aria-label="ಕೊಳ್ಳಿ: ಹೊಸದು"/);
    const shops = (await fresh.ask('/en/books?buy=1')).body;
    assert.match(shops, /amazon\.in\/s\?k=[^"]+&amp;tag=ours-21" title="Search Amazon" aria-label="Search Amazon: ಅಂಗಡಿ"><img src="\/icons\/store-amazon\.in\.png/);
    assert.match(shops, /title="totalkannada\.com" aria-label="totalkannada\.com: ಅಂಗಡಿ"><img src="\/icons\/store-totalkannada\.com\.png/, 'a store whose logo is kept is shown by it');
    assert.equal(shops.match(/amazon\.in\/s\?/g).length, 1, 'no search beside the address of the product');
    assert.match(shops, /rel="sponsored noopener" href="https:\/\/www\.amazon\.in\/dp\/1\?tag=ours-21"/);
    assert.doesNotMatch(shops, /Amazon Associate/);
    assert.doesNotMatch(shops, /ಹಳೆಯದು/);
    assert.match(all, /href="\/books\/read\/abc"/);
    const some = (await fresh.ask('/en/books?author=a&years=2000')).body;
    assert.match(some, /<b>1<\/b> book<\/span>/, 'the filters work together');
    assert.match(some, /<meta name="robots" content="noindex/);
    const id = (title) => fresh.db.value('SELECT id FROM books WHERE title = ?', title);
    await fresh.ask('/admin/books/chosen', { as: 'reviewer', form: { id: await id('ಹಳೆಯದು'), to: 'hide' } });
    assert.match((await fresh.ask('/books')).body, /ಹಳೆಯದು/, 'only an administrator can hide a book');
    await fresh.ask('/admin/books/chosen', { as: 'admin', form: { id: await id('ಹಳೆಯದು'), to: 'hide' } });
    await fresh.ask('/admin/books/chosen', { as: 'admin', form: { id: await id('ಹೊಸದು'), to: '=modern' } });
    await fresh.ask(`/admin/books/${await id('ಅಂಗಡಿ')}/delete`, { as: 'admin', form: { sure: '1' } });
    // A newer list: other categories, a free copy found for the deleted book, and one new book.
    const newer = 'title,author,year,read_url,category\nಹೊಸದು,ಅ,2001,https://archive.org/details/new,studies\nಹಳೆಯದು,ಆ,1905,https://archive.org/details/abc,vachanas\nಅಂಗಡಿ,ಈ,1990,https://archive.org/details/shop,other\nಮತ್ತೊಂದು,Dr. A. B. Cee; ಉ,1950,,poetry\n';
    await fresh.ask('/admin/books/import', { as: 'admin', form: { csv: newer, replace: '1' } });
    const after = await fresh.db.all('SELECT title, category, hidden, read_url FROM books ORDER BY id');
    assert.deepEqual(after.map((b) => [b.title, b.category, b.hidden]), [['ಹೊಸದು', 'modern', null], ['ಹಳೆಯದು', 'vachanas', 1], ['ಮತ್ತೊಂದು', 'poetry', null]]);
    assert.equal(after[0].read_url, 'https://archive.org/details/new');
    assert.match((await fresh.ask('/en/books?author=u')).body, /ಮತ್ತೊಂದು/, 'each author of a book finds it');
    const kinds = (await fresh.ask('/en/books?category=modern')).body;
    assert.match(kinds, /ಹೊಸದು/); assert.doesNotMatch(kinds, /ಮತ್ತೊಂದು|ಹಳೆಯದು/);
    await fresh.ask('/admin/books/chosen', { as: 'admin', form: { id: await id('ಹಳೆಯದು'), to: 'show' } });
    const book = await fresh.ask('/books/read/abc');
    assert.match(book.body, /<h1>ಹಳೆಯದು<\/h1>/);
    assert.match(book.headers['content-security-policy'], /frame-src [^;]*https:\/\/archive\.org/);
    assert.equal((await fresh.ask('/books/read/a%22b')).statusCode, 404);
  } finally { await fresh.stop(); }
});
test('a printed glossary: search, terms of several words, links to vachanas and pages', async () => {
  const fresh = await start();
  try {
    const source = 'ಮಹಾದೇವಪ್ಪ, ವಚನ ಪರಿಭಾಷಾಕೋಶ, ೨೦೦೧';
    await fresh.db.insert('reference_books', { id: 8, book_name: 'ಸಂಪುಟ', book_volume: 'ಸಮಗ್ರ ವಚನ ಸಂಪುಟ ೮' });
    await fresh.db.run('UPDATE vachanakaaras SET reference_book_id = 8 WHERE id = 1');
    await fresh.db.insert('vachanas', { id: 50, vachana: 'ಎನ್ನ ಅಂಗದ ಲಯವು', vachanaid: 889, vachanakaara_id: 1, vachana_first_letter: 'ಎ' });
    for (const [word, meaning] of [['ಅಂಗದ ಲಯ', 'ಪರಶಿವನಲ್ಲಿ ಒಂದಾಗುವುದು (೮:೮೮೯). (ನೋಡಿ: ಲಯ, ಐಕ್ಯ)'], ['ಉದ್ದ', `${'ವಾಕ್ಯ ಇದು. '.repeat(90)}`]]) await fresh.db.run('INSERT INTO dictionary (word, meaning, source, page) VALUES (?, ?, ?, ?)', word, meaning, source, 3);
    const found = (await fresh.ask('/glossaries?q=ಅಂಗದ ಲಯ')).body;
    assert.match(found, /<a href="\/vachanas\/50">೮:೮೮೯<\/a>/);
    assert.match(found, /q=%E0%B2%90%E0%B2%95%E0%B3%8D%E0%B2%AF">ಐಕ್ಯ<\/a>\)/);
    assert.match(found, /page\/n34">/);
    assert.match(found, /CC BY-SA 4\.0/);
    assert.match((await fresh.ask('/glossaries?q=ಉದ್ದ')).body, /<details class="rest">/);
    assert.equal((await fresh.ask('/words/ಲಯವು?near=ಎನ್ನ ಅಂಗದ ಲಯವು')).json().meanings[0].word, 'ಅಂಗದ ಲಯ');
    assert.deepEqual((await fresh.ask('/vachanas/50/words')).json()[0], { word: 'ಅಂಗದ ಲಯ', known: true });
  } finally { await fresh.stop(); }
});
test('the general dictionaries: words of the vachanas are in the glossary, others are not, and meanings of a word keep their order', async () => {
  const fresh = await start();
  try {
    const kittel = 'Kittel, 1894'; const alar = 'V. Krishna, Alar';
    for (const [word, meaning, source] of [['ಕಾಯಕ', 'work', kittel], ['ಕಾಯಕ', 'labour', alar], ['ಭಕ್ತ', 'a devotee', kittel], ['ಭಕ್ತನೆ', 'something else', alar], ['ಗಣಕಯಂತ್ರ', 'a computer', alar],
      ['ಸಮ್ಬನ್ಧ', 'union', kittel], ['ಅನು', 'fitness', kittel], ['ಅನುಭಾವ', 'experience', alar]]) await fresh.db.run('INSERT INTO dictionary (word, meaning, source) VALUES (?, ?, ?)', word, meaning, source);
    await fresh.db.insert('vachanas', { id: 60, vachana: 'ಸಂಬಂಧ ಅನುಭಾವ', vachanaid: 60, vachanakaara_id: 1, vachana_first_letter: 'ಸ' });
    await fresh.app.site.changed(true);
    assert.ok(await eventually(() => fresh.app.site.corpus.entries.length));
    const { body } = await fresh.ask('/glossaries?q=ಕಾಯಕ');
    assert.match(body, /ದುಡಿಮೆ[^]*work[^]*dsal\.uchicago\.edu[^]*labour[^]*alar\.ink[^]*ODbL/);
    // Only the other dictionaries stand apart, closed when there is a main meaning before them.
    const apart = (b) => b.match(/^([^]*?)<details class="disclosure"( open)?><summary>Additional meanings[^]*?<\/summary>([^]*?)<\/details>/).slice(1);
    for (const p of ['/en/glossaries?q=ಕಾಯಕ', '/en/research/ಕಾಯಕ']) {
      const [before, open, inside] = apart((await fresh.ask(encodeURI(p))).body);
      assert.ok(before.includes('ದುಡಿಮೆ') && before.includes('>work') && !before.includes('labour') && inside.includes('labour') && !open, p);
    }
    for (const p of ['/en/glossaries?q=ಅನುಭಾವ', '/en/research/ಅನುಭಾವ']) assert.ok(apart((await fresh.ask(encodeURI(p))).body)[1], `${p} has no main meaning, so the others are open`);
    assert.match((await fresh.ask('/en/glossaries')).body, /meanings of 3 words, and of 2 more from other dictionaries/);
    assert.deepEqual((await fresh.ask('/words/ಕಾಯಕ')).json().meanings.map((m) => Boolean(m.extra)), [false, false, true]);
    assert.match((await fresh.ask('/glossaries?q=ಸಂಬಂಧ')).body, /ಸಮ್ಬನ್ಧ<\/a>[^]*union/);
    assert.doesNotMatch((await fresh.ask('/glossaries?q=ಗಣಕಯಂತ್ರ')).body, /a computer/);
    const shown = async (w) => (await fresh.ask(`/words/${w}`)).json().meanings.map((m) => m.meaning);
    assert.deepEqual(await shown('ಕಾಯಕವೇ'), ['ದುಡಿಮೆ', 'work', 'labour']);
    assert.deepEqual(await shown('ಭಕ್ತನ'), ['a devotee', 'something else']);
    assert.deepEqual(await shown('ಅನುಭಾವ'), ['experience']);
    // A meaning that is not the ordinary one is found by the plain word and labelled, and leaves the others open. So does an entry that only points elsewhere.
    await fresh.db.insert('glossaries', { word: 'ಅನುಭಾವ (ಬೆ) ', meanings: 'ಶಿವಜೀವ ಸಂಬಂಧ' });
    await fresh.db.insert('glossaries', { word: 'ತೊಟ್ಟಿಲು (ಬೆ)', meanings: 'ದೇಹ' });
    for (const [word, meaning, source] of [['ತೋರಾ', 'tōrā. see s. ತೋರು', kittel], ['ತೋರಾ', 'show', alar], ['ತೊಟ್ಟಿ', 'a basket', kittel], ['ತೊಟ್ಟಿಲು', 'a cradle', alar]]) await fresh.db.run('INSERT INTO dictionary (word, meaning, source) VALUES (?, ?, ?)', word, meaning, source);
    await fresh.app.site.changed(true);
    assert.ok(await eventually(() => fresh.app.site.corpus.entries.some((e) => e[1] === 'ತೋರಾ')));
    const { meanings } = (await fresh.ask('/en/words/ಅನುಭಾವ')).json();
    assert.deepEqual(meanings.map((m) => [m.word, m.label, m.thin, m.extra]), [['ಅನುಭಾವ', 'Hidden meaning in bedagu vachanas', true, undefined], ['ಅನುಭಾವ', undefined, undefined, true]]);
    for (const w of ['ಅನುಭಾವ', 'ತೋರಾ']) for (const p of [`/en/glossaries?q=${w}`, `/en/research/${w}`]) assert.match((await fresh.ask(encodeURI(p))).body, /<details class="disclosure" open>/, p);
    // So does a nearby word, when another dictionary has the word itself.
    const thin = async (w) => (await fresh.ask(encodeURI(`/en/words/${w}`))).json().meanings.map((m) => [m.meaning, m.thin]);
    assert.deepEqual(await thin('ತೊಟ್ಟಿಲು'), [['ದೇಹ', true], ['a basket', true], ['a cradle', undefined]]);
    assert.deepEqual(await thin('ತೊಟ್ಟಿಯ'), [['a basket', undefined]]);
    assert.deepEqual(['aṅgāl. ಲು. see s. ಅಂ-', 'āya. 1. = ಆಯ್ 1, etc. see ಅನಲಾಯ.', 'maṇḍapa. = ಮಣ್ಟಪ an open hall. see Cpr. 1.', 'tanu-je. a daughter. see ಜನಕ'].map(onlyPoints), [true, true, false, false]);
    assert.match((await fresh.ask('/admin/glossaries.csv', { as: 'admin' })).body, /ಅನುಭಾವ \(ಬೆ\)/);
  } finally { await fresh.stop(); }
});
test('the home page offers every way to match, each once, with any part of a word chosen', async () => {
  const { body } = await ask('/en');
  assert.deepEqual([...body.matchAll(/name="search_type" value="(\w+)"( checked)?/g)].map((m) => m[1] + (m[2] ?? '')).sort(), ['all', 'ends', 'exact_search', 'forms', 'like_search checked', 'starts']);
  assert.match(body, /only <span lang="kn">ಹಂಗು<\/span>/);
});
test('the vachanas page and the page of a vachanakara have the same buttons, with the chosen one in sight', async () => {
  const ways = (body) => [...body.matchAll(/name="search_type" value="(\w+)"( checked)?/g)].map((m) => m[1] + (m[2] ?? ''));
  const browse = (await ask('/en/vachanas')).body;
  assert.deepEqual(ways(browse), ['like_search checked', 'exact_search', 'forms', 'starts', 'ends', 'all']);
  assert.match(browse, /<small>/);
  assert.ok(!browse.includes('name="start_letter"'), 'the letters below the search are enough');
  assert.match((await ask('/en/vachanas?start_letter=ಱ')).body, /class="letters"/, 'a letter without vachanas still offers the others');
  assert.match((await ask('/en/vachanas?view=kwic')).body, /<select name="start_letter"/, 'the concordance has no letters below');
  const results = (await ask('/en/vachanas?vachana=ಭಕ್ತನ&search_type=ends')).body;
  assert.deepEqual(ways(results), ['like_search', 'exact_search', 'forms', 'ends checked', 'starts', 'all'], 'a rarer way comes out of the list when it is chosen');
  const poet = (await ask((await ask('/vachanakaaras/1')).headers.location)).body;
  assert.equal(ways(poet)[0], 'like_search checked');
  assert.equal(ways(poet).length, 6);
});
test('the list of vachanakaras finds a person, or who uses a word', async () => {
  const people = (await ask('/en/vachanakaaras')).body;
  assert.match(people, /name="search_type" value="name" checked/);
  assert.equal(people.match(/name="search_type"/g).length, 7);
  const list = (body) => [...body.matchAll(/<li><a href="([^"]+)"><span lang="kn">/g)].map((m) => m[1].replaceAll('&amp;', '&'));
  const { body } = await ask('/en/vachanakaaras?q=ಭಕ್ತನ&search_type=exact_search');
  assert.ok(list(body).length);
  assert.ok(list(body).length <= list(people).length);
  assert.match(body, /"ಭಕ್ತನ"|&quot;ಭಕ್ತನ&quot;/);
  // The count beside a name is what the link then shows.
  const [, docs, uses] = body.match(/class="quiet">(\d+) vachanas?, (\d+) uses?</);
  assert.match((await ask(list(body)[0])).body, new RegExp(`<b>${uses}</b> times in <b>${docs}</b>`));
  assert.match((await ask('/en/vachanakaaras?q=ಭಕ್ತನ')).body, /search_type=like_search[^>]*>Who uses the word/, 'a word typed as a name leads on');
  assert.match((await ask('/en/vachanakaaras?q=ಭಕ್ತನ&search_type=forms&sort=name')).body, /aria-current="page">Name</);
});
test('the glossary answers searches and cannot be listed', async () => {
  const fresh = await start();
  try {
    for (let i = 0; i < 30; i++) await fresh.db.insert('glossaries', { word: `ಪರೀಕ್ಷೆ${i}`, meanings: 'ಗುಟ್ಟು' });
    const count = async (p) => ((await fresh.ask(p)).body.match(/<dd>/g) ?? []).length;
    for (const p of ['/glossaries', '/glossaries?page=2', '/glossaries?start_letter=ಪ', '/glossaries?q=ಪ']) assert.equal(await count(p), 0, p);
    assert.equal(await count('/glossaries?q=ಪರೀಕ್ಷೆ'), 20);
    assert.equal(await count('/glossaries?q=ಪರೀಕ್ಷೆ&page=2'), 20);
    assert.equal(await count('/glossaries?q=kayaka'), 1);
    assert.equal((await fresh.ask('/glossaries/1')).headers.location, '/glossaries');
    assert.doesNotMatch((await fresh.ask('/sitemap-index.xml')).body, /words/);
  } finally { await fresh.stop(); }
});
test('the concordance shows whole lines, and the aligned view stays', async () => {
  const { body } = await ask('/en/vachanas?vachana=ಕಾಯಕ&view=kwic');
  const items = body.match(/<ol class="lines"[^]*?<\/ol>/)[0].match(/<li>[^]*?<\/li>/g);
  assert.equal(items.length, 2);
  const lines = new Set((await db.all('SELECT vachana FROM vachanas')).flatMap((v) => v.vachana.split(/\r?\n/)));
  for (const li of items) assert.ok(lines.has(li.match(/<span>([^]*?)<\/span>/)[1].replace(/<\/?mark>/g, '')), 'the line is not cut');
  assert.match((await ask('/en/vachanas?vachana=ಕಾಯಕ&view=kwic&lines=aligned')).body, /<table class="kwic">/);
  assert.equal((body.match(/<nav class="bar-nav"[^]*?<\/nav>/)[0].match(/aria-current/g) ?? []).length, 1, 'one place in the menu is marked');
});
test('results show the word, count it by letter and poet, and open in place', async () => {
  const { body } = await ask('/en/vachanas?vachana=ಕಾಯಕ&search_type=like_search');
  const items = body.match(/<ul class="verses">[^]*?<\/ul>/)[0];
  const shown = items.match(/<li/g).length;
  assert.ok(items.match(/<mark/g).length >= shown, 'every result marks the word');
  const index = body.match(/<aside class="concord-index">[^]*?<\/aside>/)[0];
  const total = [...index.matchAll(/<small>(\d+)<\/small>/g)].reduce((n, m) => n + Number(m[1]), 0);
  assert.equal(total, shown, 'the letters add up to the results');
  const people = [...index.matchAll(/<td class="num">([\d,]+)<\/td><td class="num">([\d,]+)<\/td>/g)].map((m) => [Number(m[1]), Number(m[2])]);
  assert.equal(people[0][0], shown, 'everyone comes first, with all the vachanas');
  for (const k of [0, 1]) assert.equal(people.slice(1).reduce((n, p) => n + p[k], 0), people[0][k], 'the vachanakaras add up');
  assert.equal(people[0][1], items.match(/<mark/g).length, 'the whole text shows every use');
  const one = index.match(/href="([^"]*vachanakaara=\d+[^"]*)"/)[1].replaceAll('&amp;', '&');
  const narrowed = (await ask(one)).body;
  assert.match(decodeURIComponent(one), /vachana=ಕಾಯಕ/, 'the word is kept');
  assert.equal(narrowed.match(/<ul class="verses">[^]*?<\/ul>/)[0].match(/<li/g).length, people[1][0]);
  assert.equal(narrowed.match(/<td class="num">/g).length, people.length * 2, 'the others stay in the list');
  const link = items.match(/class="verse-link" href="([^"]+)"/)[1].replaceAll('&amp;', '&');
  const part = await ask(`${link}&part=1`);
  assert.equal(part.statusCode, 200);
  assert.match(part.body, /<mark/);
  assert.doesNotMatch(part.body, /<html/);
  assert.equal((await ask('/vachanas?vachana=ಕಾಯಕ&format=bib')).body.match(/^@/gm).length, 2);
});
test('citations open over the page, and a vachanakara can be read letter by letter', async () => {
  const cite = await ask(`${await path(1)}/cite?part=1`);
  assert.match(cite.body, /data-copy/);
  assert.doesNotMatch(cite.body, /<html/);
  const page = (await ask('/vachanakaaras/1')).headers.location;
  const { body } = await ask(page);
  const [, href, n] = body.match(/<nav class="letters"[^]*?<a href="([^"]+)"[^>]*>[^<]*<small>([^<]+)<\/small>/);
  const there = (await ask(decodeURIComponent(href.replaceAll('&amp;', '&').split('#')[0]))).body;
  assert.equal(there.match(/<li class="verse-item/g).length, [...n].reduce((x, d) => x * 10 + '೦೧೨೩೪೫೬೭೮೯'.indexOf(d), 0));
});
test('visitors cannot inject markup', async () => {
  const r = await ask(`/vachanas?vachana=${encodeURIComponent('"><script>alert(1)</script>')}`);
  assert.doesNotMatch(r.body, /<script>alert/);
  assert.match(r.headers['content-security-policy'], /script-src 'self'/);
});
test('the shared search format names its literature', async () => {
  const r = (await ask('/api/search?q=ಕಾಯಕ')).json();
  assert.equal(r.total, 2);
  assert.equal(r.results[0].id, 'vachana:1');
  assert.match(r.results[0].url, /^https:\/\/example\.org\/vachanas\/1-/);
});

test('every old address leads in one step to the one that is kept', async () => {
  const kept = await path(1);
  const poet = vachanakaaraPath({ id: 1, name: 'ಬಸವಣ್ಣ' });
  const to = async (url, headers) => { const r = await ask(url, { headers }); return [r.statusCode, r.headers.location]; };
  assert.deepEqual(await to('/vachanas/1'), [301, kept]);
  assert.deepEqual(await to(`/vachanas/1-${kept.split('/')[2]}?id=1`), [301, kept]);
  assert.deepEqual(await to(`${kept}?id=1&locale=en`), [301, `/en${kept}`]);
  assert.deepEqual(await to('/vachanakaaras/1?id=1&start_letter=ಬ', { host: 'www.example.org' }), [301, `https://example.org${poet}`]);
  assert.deepEqual(await to(poet, { 'x-forwarded-proto': 'http' }), [301, `https://example.org${poet}`]);
  assert.deepEqual(await to('/?locale=en'), [301, '/en']);
  assert.deepEqual(await to('/contact_us'), [301, '/about_us']);
  assert.equal((await ask(`${kept}?q=ಕಾಯಕ`)).statusCode, 200, 'other values stay');
  assert.equal((await ask('/vachanas/999')).statusCode, 404);
});
test('search engines get one address, titles in both scripts, and all sitemaps', async () => {
  const r = await ask(await path(1));
  assert.match(r.body, new RegExp(`rel="canonical" href="https://example.org${await path(1)}"`));
  assert.match(r.body, /<title>ಕಾಯಕವೇ ಕೈಲಾಸ: ಬಸವಣ್ಣ ವಚನ/);
  const data = JSON.parse(r.body.match(/ld\+json">(.*?)<\/script>/s)[1]);
  assert.deepEqual(data['@graph'].map((x) => x['@type']), ['CreativeWork', 'BreadcrumbList']);
  assert.match((await ask(`/en${await path(1)}`)).body, /<title>Kayakave Kailasa: vachana by Basavanna/);
  const index = (await ask('/sitemap-index.xml')).body;
  const urls = (await Promise.all([...index.matchAll(/<loc>https:\/\/example\.org(.*?)<\/loc>/g)].map(async ([, p]) => (await ask(p)).body))).join('');
  for (const id of [1, 2, 3, 4]) assert.ok(urls.includes(`${await path(id)}</loc>`));
  assert.ok(!urls.includes('/vachanas/5-'), 'empty texts are left out');
  assert.match((await ask('/robots.txt')).body, /Sitemap: https:\/\/example\.org\/sitemap-index\.xml/);
  assert.match((await ask('/robots.txt')).body, /Disallow: \/vachanas\/export_bibtex\n/, 'a download is no page');
  assert.equal((await ask('/sitemap.xml')).statusCode, 200, 'given directly, without a redirect');
});

test('the main lists and a vachanakara have titles in the words people search for, and descriptions of their own', async () => {
  const seen = new Set();
  for (const [address, title] of [['/vachanas', 'ಕನ್ನಡ ವಚನಗಳು'], ['/en/vachanas', 'Vachanas in Kannada'], ['/vachanakaaras', 'ವಚನಕಾರರು ಮತ್ತು ಅವರ ವಚನಗಳು'], ['/research', 'ವಚನಗಳ ಪದಗಳು'], ['/glossaries', 'ವಚನ ಪದಕೋಶ'], ['/about_us', 'ನಮ್ಮ ಬಗ್ಗೆ'], ['/help', 'ಸಹಾಯ'], ['/reference_books', 'ಆಧಾರ ಗ್ರಂಥಗಳು'], ['/', 'Vachana Sanchaya']]) {
    const { body } = await ask(address);
    assert.ok(body.includes(`<title>${title}`), address);
    seen.add(body.match(/<meta name="description" content="([^"]*)"/)[1]);
  }
  assert.equal(seen.size, 9, 'no two share a description');
  const poet = (await ask('/vachanakaaras/1')).headers.location;
  assert.match((await ask(`/en${poet}`)).body, /<h1>Basavanna<\/h1><p><span lang="kn">ಬಸವಣ್ಣ/);
});

test('the home page gives the name in both scripts, for people and for search engines', async () => {
  for (const [address, heading] of [['/', 'ವಚನ ಸಂಚಯ <span class="other-name" lang="en">Vachana Sanchaya'], ['/en', 'Vachana Sanchaya <span class="other-name" lang="kn">ವಚನ ಸಂಚಯ']]) {
    const { body } = await ask(address);
    assert.match(body, /<title>Vachana Sanchaya — ವಚನ ಸಂಚಯ \|/);
    assert.equal(body.match(/<h1/g).length, 1);
    assert.ok(body.includes(`<h1>${heading}</span></h1>`));
    for (const tag of ['name="description"', 'property="og:title"', 'property="og:site_name"', 'name="twitter:title"']) assert.match(body.match(new RegExp(`<meta ${tag} content="([^"]*)"`))[1], /(?=.*Vachana Sanchaya)(?=.*ವಚನ ಸಂಚಯ)/, tag);
    const site = JSON.parse(body.match(/ld\+json">(.*?)<\/script>/s)[1]);
    assert.deepEqual([site['@type'], site.name, site.alternateName[0], site.url], ['WebSite', 'Vachana Sanchaya', 'ವಚನ ಸಂಚಯ', 'https://example.org/']);
  }
});

test('who may open what', async () => {
  const admin = ['/admin_panel', '/admin/vachanas', '/admin/vachanas/1/edit', '/admin/vachanakaaras', '/admin/glossaries', '/admin/reference_books', '/admin/books', '/admin/books/import', '/admin/feedbacks', '/admin/annotations', '/admin/quality', '/admin/searches', '/admin/pages', '/admin/activities', '/admin/donation_reminders', '/admin/exports', '/admin/donation_reminders?format=csv'];
  for (const p of admin) {
    assert.equal((await ask(p)).statusCode, 303, `visitor ${p}`);
    for (const as of ['reviewer', 'publisher', 'scholar']) assert.equal((await ask(p, { as })).statusCode, 403, `${as} ${p}`);
    assert.equal((await ask(p, { as: 'admin' })).statusCode, 200, `admin ${p}`);
  }
  for (const p of ['/feedbacks/1/destroy', '/feedbacks/1/update', '/admin/vachanas/1/delete', '/admin/pages/about.kn', '/admin/glossaries/import']) {
    assert.equal((await ask(p, { form: { a: 1 } })).statusCode, 303, p);
    assert.equal((await ask(p, { as: 'reviewer', form: { a: 1 } })).statusCode, 403, p);
  }
  assert.equal((await ask('/admin/users', { as: 'publisher' })).statusCode, 200);
  assert.equal((await ask('/admin/users', { as: 'reviewer' })).statusCode, 403);
});
test('forms from other sites are refused', async () => {
  for (const headers of [{ 'sec-fetch-site': 'cross-site' }, { 'sec-fetch-site': '', origin: 'https://evil.example' }, { 'sec-fetch-site': '' }]) {
    assert.equal((await ask('/admin/vachanas/1/delete', { as: 'admin', form: { a: 1 }, headers })).statusCode, 403);
  }
  assert.ok(await text(1));
});
test('every icon has an address that changes with its content', async () => {
  const { body } = await ask('/');
  const found = [...body.matchAll(/"(?:https:\/\/example\.org)?(\/icons\/[^"]+)"/g)].map((m) => m[1]);
  found.push(...(await ask('/manifest.webmanifest')).json().icons.map((i) => i.src));
  assert.ok(found.length >= 7);
  for (const p of found) { assert.match(p, /\?v=[0-9a-f]{8}$/); assert.equal((await ask(p)).statusCode, 200, p); }
});
test('only administrators get CSV and ZIP files', async () => {
  const files = [...(await ask('/admin/exports', { as: 'admin' })).body.matchAll(/href="([^"]+\.(?:csv|zip))"/g)].map((m) => m[1]);
  assert.equal(files.length, 7);
  for (const p of files) {
    assert.equal((await ask(p)).statusCode, 303, p);
    assert.equal((await ask(p, { as: 'scholar' })).statusCode, 403, p);
    assert.match((await ask(p, { as: 'admin' })).headers['content-disposition'], /attachment/, p);
  }
  for (const p of ['/vachanas/download_vachana_csv', '/vachanakaaras/download_all_vachana_csv', '/word_lists/download_keyword_csv']) assert.equal((await ask(p)).statusCode, 301, p);
  for (const p of ['/vachanas?vachana=ಕಾಯಕ', '/research', '/phrases', '/vachanakaaras', '/word_lists']) {
    const r = await ask(`${p}${p.includes('?') ? '&' : '?'}format=csv`);
    assert.match(r.headers['content-type'], /html/, p);
    assert.doesNotMatch(r.body, />[^<]*(CSV|ZIP)/, p);
  }
});
test('publishers cannot make or touch administrators', async () => {
  const make = (role) => ask('/admin/users', { as: 'publisher', form: { name: 'x', email: `r${role}@example.org`, role_id: role, password: 'a long password' } });
  assert.equal((await make(1)).statusCode, 422);
  assert.equal((await make(3)).statusCode, 422);
  assert.equal((await make(2)).statusCode, 303);
  await ask(`/admin/users/${PEOPLE.admin}/status?to=suspended`, { as: 'publisher', form: { a: 1 } });
  await ask(`/admin/users/${PEOPLE.admin}/link`, { as: 'publisher', form: { a: 1 } });
  const page = await ask(`/admin/users/${PEOPLE.publisher}`, { as: 'publisher' });
  await ask(`/admin/users/${PEOPLE.publisher}`, { as: 'publisher', form: { name: 'publisher', email: 'publisher@example.org', role_id: 1, seen: seen(page) } });
  assert.deepEqual((await db.all('SELECT role_id, status FROM users WHERE id IN (1, 3) ORDER BY id')).map((u) => [u.role_id, u.status]), [[1, 'active'], [3, 'active']]);
  assert.equal(await db.value('SELECT COUNT(*) FROM users WHERE reset_password_token IS NOT NULL'), 0);
});
test('the last administrator stays', async () => {
  const page = await ask('/admin/users/1', { as: 'admin' });
  await ask('/admin/users/1', { as: 'admin', form: { name: 'admin', email: 'admin@example.org', role_id: 4, seen: seen(page) } });
  assert.equal(await db.value('SELECT role_id FROM users WHERE id = 1'), 1);
});

test('two editors: the second is warned and nothing is lost', async () => {
  const form = { vachanakaara_id: 1, vachanaid: 2, name: '', meaning: '', book_id: '', section: '', position: '' };
  const old = await text(2);
  const both = seen(await ask('/admin/vachanas/2/edit', { as: 'admin' }));
  assert.equal((await ask('/admin/vachanas/2', { as: 'admin', form: { ...form, vachana: 'ಮೊದಲ ತಿದ್ದುಪಡಿ', seen: both } })).statusCode, 303);
  const late = await ask('/admin/vachanas/2', { as: 'admin', form: { ...form, vachana: 'ಎರಡನೆಯ ತಿದ್ದುಪಡಿ', seen: both } });
  assert.equal(late.statusCode, 409);
  assert.match(late.body, /ಮೊದಲ/); assert.match(late.body, /ಎರಡನೆಯ/);
  assert.equal((await text(2)).vachana, 'ಮೊದಲ ತಿದ್ದುಪಡಿ');
  assert.equal((await ask('/admin/vachanas/2', { as: 'admin', form: { ...form, vachana: 'ಎರಡನೆಯ ತಿದ್ದುಪಡಿ', seen: seen(late) } })).statusCode, 303, 'their own choice is then saved');
  const history = (await db.all('SELECT old_vachana FROM old_vachanas WHERE vachana_id = 2 ORDER BY id')).map((o) => o.old_vachana);
  assert.deepEqual(history, [old.vachana, 'ಮೊದಲ ತಿದ್ದುಪಡಿ']);
  const first = await db.value('SELECT MIN(id) FROM old_vachanas WHERE vachana_id = 2');
  await ask(`/admin/vachanas/2/restore?version=${first}`, { as: 'admin', form: { a: 1 } });
  assert.equal((await text(2)).vachana, old.vachana);
});
test('of twenty saves in the same moment exactly one wins', async () => {
  const old = await text(4);
  const won = await Promise.all(Array.from({ length: 20 }, (_, i) => db.saveVachana(4, { vachana: `${old.vachana} ${i}` }, { userId: 1, old })));
  assert.equal(won.filter(Boolean).length, 1);
  assert.equal(await db.value('SELECT COUNT(*) FROM old_vachanas WHERE vachana_id = 4'), 1);
  await db.saveVachana(4, { vachana: old.vachana }, { userId: 1 });
});
test('an edit reaches readers at once and the search soon after', async () => {
  const before = await ask(await path(3));
  assert.match(before.body, /ಪೃಥ್ವಿಯ/);
  const page = await ask('/admin/vachanas/3/edit', { as: 'admin' });
  await ask('/admin/vachanas/3', { as: 'admin', form: { vachana: 'ಹೊಸಪದ ಬಂದಿದೆ', vachanakaara_id: 2, vachanaid: 3, seen: seen(page) } });
  assert.match((await ask(await path(3))).body, /ಹೊಸಪದ ಬಂದಿದೆ/);
  assert.ok(await eventually(() => s.app.site.corpus.search('ಹೊಸಪದ').hits.length === 1));
});

test('review, send back, correct, publish', async () => {
  const uid = PEOPLE.reviewer; const pub = `/users/${PEOPLE.publisher}/publishers`;
  assert.equal((await ask(`/users/${uid}/review_vachanas/new?vachana_id=4`, { as: 'reviewer' })).statusCode, 303, 'only assigned poets');
  await ask(`/users/${uid}/review_vachanas`, { as: 'reviewer', form: { vachana_id: 1, review_vachana: 'ಕಾಯಕವೇ ಕೈಲಾಸ\nತಿದ್ದಿದ್ದು', review_vachanaid: 1, comment: 'ನೋಡಿ' } });
  const id = await db.value('SELECT id FROM review_vachanas WHERE vachana_id = 1');
  const decide = async (commit) => ask(pub, { as: 'publisher', form: { reviewed_vachana: id, commit, comment: '', seen: seen(await ask(`${pub}/${id}`, { as: 'publisher' })) } });
  await decide('reject-review');
  assert.equal(await db.value('SELECT published FROM review_vachanas WHERE id = ?', id), 0);
  const again = await ask(`/users/${uid}/review_vachanas/${id}/edit`, { as: 'reviewer' });
  await ask(`/users/${uid}/review_vachanas/${id}`, { as: 'reviewer', form: { review_vachana: 'ಕಾಯಕವೇ ಕೈಲಾಸ\nಮತ್ತೆ ತಿದ್ದಿದ್ದು', review_vachanaid: 1, seen: seen(again) } });
  await decide('publish');
  assert.equal((await text(1)).vachana, 'ಕಾಯಕವೇ ಕೈಲಾಸ\nಮತ್ತೆ ತಿದ್ದಿದ್ದು');
  assert.equal(await db.value('SELECT publisher_id FROM review_vachanas WHERE id = ?', id), PEOPLE.publisher);
});

test('notes: private stays private, public waits for approval', async () => {
  const write = (visibility) => ask('/notes', { as: 'scholar', json: { vachana_id: 2, start: 0, end: 8, body: `note ${visibility}`, visibility } });
  assert.equal((await ask('/notes', { json: { vachana_id: 2, start: 0, end: 8 } })).statusCode, 401);
  assert.equal((await ask('/notes', { as: 'scholar', json: { vachana_id: 2, start: 5, end: 5000 } })).statusCode, 400);
  const secret = (await write('private')).json().id;
  const shared = (await write('public')).json().id;
  const list = async (as) => (await ask('/vachanas/2/notes', { as })).json().map((n) => n.body);
  assert.deepEqual(await list('scholar'), ['note private', 'note public']);
  assert.deepEqual(await list(), []);
  await ask(`/admin/annotations/${shared}?status=approved`, { as: 'admin', form: { a: 1 } });
  await ask(`/admin/annotations/${secret}?status=approved`, { as: 'admin', form: { a: 1 } });
  assert.deepEqual(await list(), ['note public']);
  assert.doesNotMatch((await ask('/admin/annotations?show=approved', { as: 'admin' })).body, /note private/);
  assert.equal((await ask(`/notes/${secret}`, { as: 'reviewer', json: { body: 'x' } })).statusCode, 404);
  const w3c = (await ask('/vachanas/2/annotations.jsonld')).json();
  assert.equal(w3c.first.items[0].target.selector[0].type, 'TextQuoteSelector');
});
test('glossary from a file', async () => {
  await ask('/admin/glossaries/import', { as: 'admin', form: { csv: 'word,meaning\nಭಕ್ತಿ,ನಿಷ್ಠೆ\nಕಾಯಕ,ಬೇರೆ' } });
  assert.deepEqual((await db.all('SELECT word, meanings FROM glossaries ORDER BY id')).map((g) => g.meanings), ['ದುಡಿಮೆ', 'ನಿಷ್ಠೆ']);
  await ask('/admin/glossaries/import', { as: 'admin', form: { csv: 'ಕಾಯಕ,ಬೇರೆ', replace: 1 } });
  assert.match((await ask('/glossaries?q=ಕಾಯಕ')).body, /ಬೇರೆ/);
});
test('a vachanakara with vachanas cannot be deleted; other deletions leave a copy', async () => {
  await ask('/admin/vachanakaaras/1/delete', { as: 'admin', form: { a: 1 } });
  assert.ok(await db.get('SELECT id FROM vachanakaaras WHERE id = 1'));
  await ask('/admin/vachanas/5/delete', { as: 'admin', form: { a: 1 } });
  assert.equal(await text(5), undefined);
  assert.equal(JSON.parse(await db.value("SELECT parameters FROM activities WHERE `key` = 'vachana.delete'")).id, 5);
});
test('a forgotten password: one link, once, and old sessions end', async () => {
  const { ask: ask2 } = s;
  const old = await ask2('/account', { as: 'scholar' });
  assert.equal(old.statusCode, 200);
  await ask('/users/password', { form: { email: 'scholar@example.org' } });
  assert.ok(await eventually(() => s.mail.length === 1));
  const link = s.mail[0].text.match(/https:\/\/example\.org(\S+)/)[1];
  const page = await ask(link);
  assert.equal(page.statusCode, 200);
  const action = page.body.match(/<form method="post" action="([^"]+)"/)[1];
  const hidden = Object.fromEntries([...page.body.matchAll(/type="hidden" name="([^"]+)" value="([^"]*)"/g)].map((m) => [m[1], m[2]]));
  const set = () => ask(action, { form: { ...hidden, password: 'another long password', password_confirmation: 'another long password' } });
  assert.equal((await set()).headers.location, '/login');
  assert.equal((await set()).headers.location, '/users/password/new', 'the link works once');
  assert.equal((await ask('/account', { as: 'scholar' })).statusCode, 303, 'the old session is over');
});
test('signing in never sends anyone to another site', async () => {
  for (const next of ['//evil.example', '/\\evil.example', '/\t/evil.example', 'https://evil.example']) {
    const r = await ask('/users/sign_in', { form: { email: 'admin@example.org', password: 'a good password', next } });
    assert.doesNotMatch(r.headers.location, /evil/, next);
  }
});
test('only a signed message completes a donation', async () => {
  const body = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_1', amount: 50000, currency: 'INR' } } } });
  const hook = (signature) => s.app.inject({ url: '/donations/webhook', method: 'POST', payload: body, headers: { host: 'example.org', 'user-agent': 'Razorpay', 'content-type': 'application/json', 'x-razorpay-signature': signature } });
  assert.equal((await ask('/donations', { json: { payment_id: 'pay_1', amount: 500, status: 'completed' } })).json().donation.status, 'pending');
  assert.equal((await hook('00')).statusCode, 400);
  assert.equal((await hook(createHmac('sha256', 'hook').update(body).digest('hex'))).statusCode, 200);
  assert.deepEqual({ ...await db.get('SELECT status, amount FROM donations') , amount: 0 }, { status: 'completed', amount: 0 });
});

test('the lines of a pasted biography flow together again', async () => {
  const { unwrap } = await import('../src/routes/public.js');
  assert.deepEqual(unwrap('ಒಂದು ಸಾಲು,\r\nಮುಂದಿನ ಸಾಲು.\r\nಹೊಸ ಭಾಗ\n\nಇನ್ನೊಂದು\n೧. ಕೃತಿ\n'), ['ಒಂದು ಸಾಲು, ಮುಂದಿನ ಸಾಲು.', 'ಹೊಸ ಭಾಗ', 'ಇನ್ನೊಂದು', '೧. ಕೃತಿ']);
});

test('a shared link has a picture of its page and keeps its settings', async () => {
  const meta = (r, name) => r.body.match(new RegExp(`property="${name}" content="([^"]*)"`))[1].replaceAll('&amp;', '&');
  const picture = (r) => new URL(meta(r, 'og:image')).pathname;
  const ngram = await ask('/ngram?words=ಕಾಯಕ,ಭಕ್ತಿ&fbclid=abc');
  assert.equal(new URL(meta(ngram, 'og:url')).search, `?${new URLSearchParams({ words: 'ಕಾಯಕ,ಭಕ್ತಿ' })}`);
  for (const r of [ngram, await ask(await path(1)), await ask('/en/vachanas?vachana=ಭಕ್ತನ'), await ask('/compare?a=1&b=2'), await ask('/help')]) {
    const p = await ask(picture(r));
    assert.equal(p.headers['content-type'], 'image/png');
    assert.equal(p.rawPayload.readUInt32BE(16), 1200);
  }
  // Words that are not in the texts are never drawn, and a changed address draws nothing.
  assert.match(picture(await ask('/ngram?words=ಯಾರದೋ ಮಾತು')), /^\/icons\//);
  const [, body, sign] = picture(ngram).match(/^\/share\/(.+)\.(.+)\.png$/);
  assert.equal((await ask(`/share/${body}A.${sign}.png`)).statusCode, 404);
  assert.equal((await ask(`/share/${body}.${'A'.repeat(22)}.png`)).statusCode, 404);
});

test('the site can be installed, and what it needs without a connection exists', async () => {
  for (const lang of ['', '/en']) {
    const m = (await ask(`${lang}/manifest.webmanifest`)).json();
    assert.equal(m.id, '/');
    assert.ok(m.icons.some((i) => i.sizes === '512x512' && i.purpose === 'any'));
    assert.match((await ask(`${lang}/offline`)).body, /data-read/);
  }
  const worker = await ask('/sw.js');
  assert.match(worker.headers['cache-control'], /max-age=0/);
  const files = JSON.parse(worker.body.match(/const SHELL = (\[.*\]);/)[1]);
  assert.ok(files.some((f) => f.endsWith('.css')) && files.some((f) => f.includes('logo')));
  for (const f of files) assert.equal((await ask(f)).statusCode, 200, f);
  // sw.js keeps only pages that say "public".
  assert.match((await ask(await path(1))).headers['cache-control'], /public/);
  assert.doesNotMatch((await ask(await path(1), { as: 'scholar' })).headers['cache-control'], /public/);
});

test('feedback goes to a file, also on a preview, and no page shows it', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'feedback-'));
  const file = join(dir, 'feedback.csv');
  const other = await start({ preview: true, feedbackFile: file });
  try {
    assert.match((await other.ask('/en/about_us')).body, /href="\/en\/feedback"/);
    assert.equal((await other.ask('/feedback', { form: { name: 'x' } })).statusCode, 400);
    assert.equal((await other.ask('/feedback', { form: { tried: 'spam', gotcha: 'x' } })).statusCode, 303);
    assert.equal((await other.ask('/feedback', { form: { tried: 'x' }, headers: { 'sec-fetch-site': 'cross-site' } })).statusCode, 403);
    assert.throws(() => readFileSync(file), /ENOENT/);
    assert.equal((await other.ask('/en/feedback', { form: { tried: '=1+1', worked: 'ಹುಡುಕಾಟ, "ಚೆನ್ನ"\nಎರಡು', name: 'ರೀಡರ್', quote: '1' } })).statusCode, 303);
    assert.equal((await other.ask('/feedback', { form: { wanted: 'ಇನ್ನಷ್ಟು' } })).statusCode, 303);
    const saved = readFileSync(file, 'utf8');
    assert.equal(saved.match(/date \(UTC\)/g).length, 1);
    assert.equal(saved.match(/\ufeff/g).length, 1);
    assert.match(saved, /,'=1\+1,"ಹುಡುಕಾಟ, ""ಚೆನ್ನ""\nಎರಡು",,,ರೀಡರ್,,,yes\r\n/);
    assert.match(saved, /,,,,ಇನ್ನಷ್ಟು,,,,no\r\n$/);
    assert.doesNotMatch((await other.ask('/feedback')).body, /ರೀಡರ್/);
  } finally { await other.stop(); rmSync(dir, { recursive: true }); }
  assert.equal((await ask('/feedback')).statusCode, 404);
});
test('hidden meanings are labelled and come after the ordinary ones', async () => {
  const fresh = await start();
  try {
    for (const [meaning, source] of [['ಮಾಯೆ', 'ವಿದ್ಯಾಶಂಕರ, ವಚನ ಪರಿಭಾಷಾಕೋಶ, ೧೯೯೩'], ['ಹಾಲು ಕೊಡುವ ಪ್ರಾಣಿ', 'ಮಹಾದೇವಪ್ಪ, ವಚನ ಪರಿಭಾಷಾಕೋಶ, ೨೦೦೧']]) await fresh.db.run('INSERT INTO dictionary (word, meaning, source, page) VALUES (?, ?, ?, ?)', 'ಎಮ್ಮೆ', meaning, source, 287);
    const { body } = await fresh.ask('/glossaries?q=ಎಮ್ಮೆ');
    assert.ok(body.indexOf('ಹಾಲು ಕೊಡುವ') < body.indexOf('ಬೆಡಗಿನ ಅರ್ಥ'));
    assert.match(body, /ಬೆಡಗಿನ ಅರ್ಥ<\/span> ಮಾಯೆ[^]*page\/n310"/);
    assert.deepEqual((await fresh.ask('/words/ಎಮ್ಮೆ')).json().meanings.map((m) => m.meaning), ['ಹಾಲು ಕೊಡುವ ಪ್ರಾಣಿ', 'ಮಾಯೆ']);
  } finally { await fresh.stop(); }
});
test('only the donation page lets Razorpay run', async () => {
  const rule = async (p) => (await ask(p)).headers['content-security-policy'];
  for (let i = 0; i < 2; i++) assert.match(await rule('/en/support'), /script-src [^;]*checkout\.razorpay\.com 'unsafe-eval'.*frame-src https:\/\/razorpay\.com/);
  assert.doesNotMatch(await rule('/en'), /razorpay|unsafe-eval/);
});
test('links that leave the site open in a new tab', async () => {
  const page = (await ask('/en/about_us')).body;
  const links = page.match(/<a [^>]*>/g);
  const out = links.filter((a) => /href="https?:/.test(a) && !a.includes(`href="${s.app.site.config.siteUrl}`));
  assert.ok(out.length > 2);
  assert.ok(out.every((a) => a.includes('target="_blank"') && a.includes('aria-describedby="new-tab"')));
  assert.ok(links.filter((a) => !out.includes(a)).every((a) => !a.includes('target=')));
  assert.match(page, /<span id="new-tab" hidden>Opens in a new tab</);
  assert.equal(newTabs('<a href="https://a.org/x"> <a class="b" href="https://b.org/x?u=https://a.org">', 'https://a.org'),
    '<a href="https://a.org/x"> <a target="_blank" aria-describedby="new-tab" class="b" href="https://b.org/x?u=https://a.org">');
});

test('a search and the research tools can keep to the women', async () => {
  const s = await start();
  try {
    assert.ok(!(await s.ask('/vachanas')).body.includes('name="women"'), 'no box where nobody is marked');
    await s.db.insert('vachanakaaras', { id: 3, name: 'ಅಕ್ಕಮಹಾದೇವಿ', sex: 0, time_period: '1160' });
    await s.db.insert('vachanas', { id: 9, vachana: 'ಭಕ್ತನ ತೋರಾ ಕಾಯಕ\nಚೆನ್ನಮಲ್ಲಿಕಾರ್ಜುನಾ.', vachanaid: 9, vachanakaara_id: 3, vachana_first_letter: 'ಭ' });
    await s.app.site.changed(true);
    assert.ok(await eventually(() => s.app.site.corpus.women.length));
    const count = async (q) => ((await s.ask(`/vachanas?${q}`)).body.match(/class="verse-item"/g) ?? []).length;
    assert.equal(await count('vachana=ಭಕ್ತನ'), 4);
    assert.equal(await count('vachana=ಭಕ್ತನ&women=1'), 1);
    assert.equal(await count('women=1'), 1);
    assert.equal(await count('vachana=ಭಕ್ತನ&women=1&vachanakaara=3'), 1);
    assert.equal(await count('vachana=ಭಕ್ತನ&women=1&vachanakaara=1'), 0, 'a man is not among them');
    assert.equal(await count('women=1&vachanakaara=1'), 0);
    const results = (await s.ask('/vachanas?vachana=ಭಕ್ತನ&women=1')).body;
    assert.match(results, /name="women" value="1" checked/);
    assert.ok(!results.match(/<table class="poets.*?<\/table>/s)[0].includes('ಬಸವಣ್ಣ'));
    const { corpus } = s.app.site;
    assert.deepEqual(corpus.women, [3]);
    const word = corpus.frequencies({ q: 'ಭಕ್ತನ', poet: corpus.women }).rows[0];
    assert.deepEqual([word.count, word.docs, word.rate], [1, 1, 2500]);
    assert.equal(corpus.vocabulary([1, 3]).tokens, corpus.vocabulary(1).tokens + 4);
    assert.equal(corpus.distribution(corpus.search('ಭಕ್ತನ', 'exact', { poet: [3] })).centuries[0].tokens, 4);
    const list = (await s.ask('/vachanakaaras?women=1')).body.match(/<div class="poets-list">.*?<\/div>/s)[0];
    assert.ok(list.includes('ಅಕ್ಕಮಹಾದೇವಿ') && !list.includes('ಬಸವಣ್ಣ'));
    for (const p of ['/', '/research?women=1', '/phrases?n=2&women=1', '/ngram?words=ಕಾಯಕ&women=1', '/vachanas?view=kwic&women=1', '/compare?women=1', '/compare?a=women&b=1', '/compare?a=3&b=women', '/vachanas?vachana=ಭಕ್ತನ&women=1&view=near', '/vachanas?vachana=ಭಕ್ತನ&women=1&view=spread']) assert.equal((await s.ask(p)).statusCode, 200, p);
    assert.match((await s.ask('/research?women=1')).body, /href="\/phrases\?women=1"/, 'the other tools keep to them');
  } finally { await s.stop(); }
});

test('the women of the settings are marked once', async () => {
  const s = await start();
  try {
    await markWomen(s.db, ['ಅಕ್ಕಮ್ಮ']);
    assert.equal(await s.db.value("SELECT value FROM meta WHERE name = 'women'"), undefined, 'waits for the names to arrive');
    await s.db.insert('vachanakaaras', { id: 3, name: 'ಅಕ್ಕಮ್ಮ\n', sex: 1 });
    await markWomen(s.db, ['ಅಕ್ಕಮ್ಮ']);
    assert.equal(await s.db.value('SELECT sex FROM vachanakaaras WHERE id = 3'), 0);
    assert.equal(await s.db.value('SELECT sex FROM vachanakaaras WHERE id = 1'), null);
    await s.db.update('vachanakaaras', 3, { sex: 1 });
    await markWomen(s.db, ['ಅಕ್ಕಮ್ಮ']);
    assert.equal(await s.db.value('SELECT sex FROM vachanakaaras WHERE id = 3'), 1, 'an administrator has the last word');
  } finally { await s.stop(); }
});
