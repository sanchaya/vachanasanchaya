import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { openDb } from '../src/db.js';
import { addDays, listIds, monday, seed, weeklyWord } from '../src/engage.js';
import { istDate, vachanaPath, vachanakaaraPath } from '../src/text.js';
import { eventually, seen, start } from './helper.js';

let s; let ask; let db;
before(async () => {
  s = await start(); ({ ask, db } = s);
  await db.insert('weekly_words', { week: monday(istDate()), word: 'ಕಾಯಕ' }); // the site's own list has weeks whose word is not in these few texts
});
after(() => s.stop());
const path = async (id) => vachanaPath(await db.get('SELECT * FROM vachanas WHERE id = ?', id));
const opened = (r) => r.body.match(/name="opened" value="([^"]+)"/)[1];
const NEW = 'ಕಾಯಕ ಸತ್ಯ ಶುದ್ಧವು\nಭಕ್ತನ ತೋರಾ ಗುಹೇಶ್ವರಾ.';

test('the pages for taking part answer in both languages', async () => {
  for (const p of ['/take-part', '/contributors', '/word-of-the-week', '/reading-lists', '/reading-lists/view?v=1,2', '/cited-by', '/theses', '/vachanas/1/suggest', '/glossaries/suggest', '/glossaries/suggest?word=ತೋರಾ']) for (const lang of ['', '/en']) {
    const r = await ask(lang + p);
    assert.equal(r.statusCode, 200, lang + p);
    assert.doesNotMatch(r.body, /undefined|\[object|null</, lang + p);
  }
});
test('the research section leads to the work of scholars, and those pages lead back to its tools', async () => {
  for (const p of ['/research', '/theses', '/cited-by', '/reading-lists', '/word-of-the-week', '/take-part']) {
    const tabs = (await ask(p)).body.match(/<nav class="side"[\s\S]*?<\/nav>/)[0];
    for (const to of ['/ngram', '/theses', '/cited-by', '/reading-lists', '/word-of-the-week', '/take-part']) assert.ok(tabs.includes(`href="${to}"`), `${p} to ${to}`);
    assert.match(tabs, new RegExp(`href="${p}"[^>]*aria-current`), p);
  }
  // The section stood at /researches before; each old address leads to the new one in a single step.
  for (const [from, to] of [['/researches', '/research'], ['/en/researches?start_letter=ಕ', '/en/research?start_letter=ಕ'], ['/researches/ಕಾಯಕ?locale=en&id=5', '/en/research/ಕಾಯಕ']]) {
    const r = await ask(encodeURI(from));
    assert.deepEqual([r.statusCode, r.headers.location], [301, encodeURI(to)], from);
  }
  assert.equal((await ask('/researches', { method: 'HEAD' })).statusCode, 301); // link checkers ask this way
  assert.match((await ask(encodeURI('/research/ಕಾಯಕ'))).body, new RegExp(`rel="canonical" href="[^"]*/research/${encodeURIComponent('ಕಾಯಕ')}"`));
});
test('a suggestion stays out of sight until it is accepted; then the text changes, the old one is kept and the person is named', async () => {
  const before = (await db.get('SELECT vachana FROM vachanas WHERE id = 4')).vachana;
  const form = { vachana_id: 4, text: NEW, source: 'ಸಂಪುಟ ೨, ಪುಟ ೧೦', name: 'ಸುಮಾ', affiliation: 'ಧಾರವಾಡ', email: 'suma@example.org', credit: '1', opened: opened(await ask('/vachanas/4/suggest')) };
  for (let i = 0; i < 2; i++) assert.equal((await ask('/suggestions', { form })).statusCode, 303);
  assert.equal(await db.value('SELECT COUNT(*) FROM suggestions'), 1, 'the same suggestion counts once');
  const everywhere = async () => (await Promise.all([await path(4), '/contributors', '/take-part'].map(async (p) => (await ask(p)).body))).join('');
  assert.doesNotMatch(await everywhere(), /ಸುಮಾ|ಶುದ್ಧವು|suma@/);
  const at = '/admin/suggestions/1';
  for (const as of [undefined, 'scholar', 'reviewer']) assert.notEqual((await ask(at, { as })).statusCode, 200, as);
  const page = await ask(at, { as: 'publisher' });
  assert.match(page.body, /suma@example\.org/);
  await ask(at, { as: 'reviewer', form: { to: 'accepted', text: NEW, seen: seen(page) } });
  assert.equal((await db.get('SELECT vachana FROM vachanas WHERE id = 4')).vachana, before);
  await ask(at, { as: 'publisher', form: { to: 'accepted', text: NEW, seen: 'old' } });
  assert.equal((await db.get('SELECT vachana FROM vachanas WHERE id = 4')).vachana, before, 'a text that changed meanwhile is not overwritten');
  await ask(at, { as: 'publisher', form: { to: 'accepted', text: NEW, seen: seen(page), credit: '1', name: 'ಸುಮಾ', affiliation: 'ಧಾರವಾಡ' } });
  assert.equal((await db.get('SELECT vachana FROM vachanas WHERE id = 4')).vachana, NEW);
  assert.equal(await db.value('SELECT old_vachana FROM old_vachanas WHERE vachana_id = 4'), before);
  assert.match((await ask(await path(4))).body, /ಸುಮಾ, ಧಾರವಾಡ/);
  assert.match((await ask('/en/contributors')).body, /1 correction</);
  assert.doesNotMatch(await everywhere(), /suma@/);
  await ask(`${at}/credit`, { as: 'admin', form: { x: 1 } });
  assert.doesNotMatch(await everywhere(), /ಸುಮಾ/, 'a name can be taken down again');
  await ask(`${at}/credit`, { as: 'admin', form: { credit: '1', name: 'ಅನಾಮಿಕೆ' } });
  assert.doesNotMatch(await everywhere(), /ಅನಾಮಿಕೆ/, 'nobody can be named without having agreed');
  assert.ok(await eventually(() => s.app.site.corpus.wordId('ಶುದ್ಧವು') >= 0));
});
test('someone who did not agree is never named, and declining changes nothing', async () => {
  const o = opened(await ask('/vachanas/2/suggest'));
  await ask('/suggestions', { form: { vachana_id: 2, text: 'ಉಳ್ಳವರು', comment: 'x', name: 'ಗುಟ್ಟು', opened: o } });
  await ask('/suggestions', { form: { vachana_id: 2, text: 'ಬೇರೆ ಪಠ್ಯ', opened: o } });
  const [a, b] = await db.all('SELECT id FROM suggestions WHERE vachana_id = 2 ORDER BY id');
  const page = await ask(`/admin/suggestions/${a.id}`, { as: 'admin' });
  await ask(`/admin/suggestions/${a.id}`, { as: 'admin', form: { to: 'accepted', text: 'ಉಳ್ಳವರು', seen: seen(page), credit: '1', name: 'ಗುಟ್ಟು' } });
  assert.doesNotMatch((await ask(await path(2))).body, /ಗುಟ್ಟು/);
  await ask(`/admin/suggestions/${b.id}`, { as: 'admin', form: { to: 'declined' } });
  assert.equal((await db.get('SELECT vachana FROM vachanas WHERE id = 2')).vachana, 'ಉಳ್ಳವರು');
});
test('readers are asked for a missing meaning, and it shows only once accepted, marked as theirs', async () => {
  const word = 'ಉಳ್ಳವರು';
  const q = encodeURIComponent(word);
  const link = `/glossaries/suggest?word=${q}`;
  const places = [`/en/glossaries?q=${q}`, `/en/research/${q}`, `/en/words/${q}`];
  const all = async () => (await Promise.all(places.map(async (p) => (await ask(p)).body)));
  assert.ok((await all()).slice(0, 2).every((b) => b.includes(link)));
  assert.deepEqual((await ask(places[2])).json().meanings, []);
  assert.ok(!(await ask(`/glossaries?q=${encodeURIComponent('ಕಾಯಕ')}`)).body.includes('/glossaries/suggest'), 'a word with a meaning needs none');
  const form = { word, meaning: 'ಸಿರಿವಂತರು <b>', note: 'ಅಜ್ಜಿಯ ಮಾತು', name: 'ರಮ್ಯಾ', affiliation: 'ಬೀದರ', email: 'ramya@example.org', credit: '1', opened: opened(await ask(link)) };
  for (const bad of [{ word: 'ullavaru' }, { word: '' }, { meaning: ' ' }, { opened: '' }]) assert.equal((await ask('/word-meanings', { form: { ...form, ...bad } })).statusCode, 422);
  assert.equal((await ask('/word-meanings', { form: { ...form, gotcha: 'x' } })).statusCode, 303);
  assert.equal(await db.value('SELECT COUNT(*) FROM word_meanings'), 0);
  for (let i = 0; i < 2; i++) assert.equal((await ask('/word-meanings', { form })).statusCode, 303);
  assert.equal(await db.value('SELECT COUNT(*) FROM word_meanings'), 1, 'the same meaning counts once');
  assert.doesNotMatch((await all()).join(''), /ಸಿರಿವಂತರು|ರಮ್ಯಾ/);
  const at = `/admin/word_meanings/${await db.value('SELECT id FROM word_meanings')}`;
  for (const as of [undefined, 'scholar', 'reviewer']) assert.notEqual((await ask(`${at}/edit`, { as })).statusCode, 200, as);
  const set = async (more) => ask(at, { as: 'admin', form: { ...form, status: 'accepted', ...more, seen: seen(await ask(`${at}/edit`, { as: 'admin' })) } });
  await set({});
  const [glossary, profile, popup] = await all();
  for (const b of [glossary, profile]) assert.match(b, /ಸಿರಿವಂತರು &lt;b&gt;[\s\S]*Meaning suggested by a reader: ರಮ್ಯಾ, ಬೀದರ/);
  assert.deepEqual(JSON.parse(popup).meanings, [{ word, meaning: 'ಸಿರಿವಂತರು <b>', source: 'Meaning suggested by a reader: ರಮ್ಯಾ, ಬೀದರ' }]);
  assert.match((await ask('/en/contributors')).body, /ರಮ್ಯಾ[\s\S]*1 meaning</);
  assert.doesNotMatch((await all()).join(''), /ramya@|ಅಜ್ಜಿಯ/);
  assert.doesNotMatch((await ask('/admin/glossaries.csv', { as: 'admin' })).body, /ಸಿರಿವಂತರು/);
  await set({ credit: '0' });
  assert.doesNotMatch((await all()).join(''), /ರಮ್ಯಾ/);
  await set({ status: 'declined' });
  assert.doesNotMatch((await all()).join(''), /ಸಿರಿವಂತರು/);
});
test('robots are refused, and nothing a person typed is lost', async () => {
  const count = () => db.value('SELECT COUNT(*) FROM suggestions');
  const n = await count();
  const o = opened(await ask('/vachanas/1/suggest'));
  assert.equal((await ask('/suggestions', { form: { vachana_id: 1, comment: 'x', gotcha: 'y', opened: o } })).statusCode, 303);
  for (const form of [{ comment: 'ನನ್ನ ಮಾತು' }, { comment: 'ನನ್ನ ಮಾತು', opened: s.app.site.seal({ opened: Date.now() - 25 * 36e5 }) }, { comment: 'ನನ್ನ ಮಾತು http://a http://b http://c http://d', opened: o }]) {
    const r = await ask('/suggestions', { form: { vachana_id: 1, ...form } });
    assert.equal(r.statusCode, 422);
    assert.match(r.body, /ನನ್ನ ಮಾತು/);
  }
  assert.equal((await ask('/suggestions', { form: { vachana_id: 1, opened: o, text: (await db.get('SELECT vachana FROM vachanas WHERE id = 1')).vachana } })).statusCode, 422, 'an unchanged text says nothing');
  assert.equal(await count(), n);
  const slow = await start({ formSeconds: 3 });
  try { assert.equal((await slow.ask('/suggestions', { form: { vachana_id: 1, comment: 'x', opened: opened(await slow.ask('/vachanas/1/suggest')) } })).statusCode, 422, 'too quick for a person'); } finally { await slow.stop(); }
});
test('the word of the week: planned, from the list, and never before its time', async () => {
  await db.run('DELETE FROM weekly_words');
  assert.equal(monday('2026-12-27'), '2026-12-21');
  assert.equal(monday('2026-12-28'), '2026-12-28');
  const week = monday(istDate());
  const site = { ...s.app.site, literature: { weeklyWords: ['ಭಕ್ತನ'] } };
  if (week >= '2026-12-21') assert.equal((await weeklyWord(site)).word, 'ಭಕ್ತನ');
  assert.equal(await weeklyWord(site, addDays(week, 7)), null);
  await ask('/admin/weekly_words', { as: 'admin', form: { week: addDays(week, 3), word: 'ತೋರಾ', note: 'ವಿವರಣೆ' } });
  const { body } = await ask('/word-of-the-week');
  assert.match(body, /<h1 lang="kn">ತೋರಾ<\/h1>/);
  assert.match(body, /ವಿವರಣೆ/);
  assert.equal((body.match(/<ol class="lines"[^]*?<\/ol>/)[0].match(/<li>/g)).length, 2, 'one line from each vachanakaara');
  const picture = await ask(body.match(/<img src="(\/share\/[^"]+)"/)[1]);
  assert.equal(picture.headers['content-type'], 'image/png');
  assert.equal((await ask(`/word-of-the-week/${addDays(week, 7)}`)).statusCode, 404);
  assert.equal((await ask(`/word-of-the-week/${addDays(week, 2)}`)).headers.location, `/word-of-the-week/${week}`);
  assert.equal((await ask('/word-of-the-week/2026-99-99')).statusCode, 404);
});
test('a reading list is shared by its link; a title waits for a reviewer', async () => {
  assert.deepEqual(listIds('3, 1;3 x -2'), [3, 1, 2]);
  const page = await ask('/en/reading-lists/view?v=3,1,999&title=ನನ್ನದು');
  assert.match(page.body, /2 vachanas/);
  assert.ok(page.body.indexOf('ಪೃಥ್ವಿಯ') < page.body.indexOf('ಕೈಲಾಸ'), 'in the order chosen');
  assert.doesNotMatch(page.body.match(/<main[^]*<\/main>/)[0], /ನನ್ನದು/, 'the address cannot put words on the page');
  await ask('/reading-lists', { form: { v: '3,1', title: 'ಕಾಯಕದ ಪಾಠ', email: 'teacher@example.org', name: 'ರವಿ', opened: opened(page) } });
  assert.equal((await ask('/reading-lists/1')).statusCode, 404);
  assert.doesNotMatch((await ask('/reading-lists')).body, /ಕಾಯಕದ ಪಾಠ/);
  const form = await ask('/admin/reading_lists/1/edit', { as: 'admin' });
  await ask('/admin/reading_lists/1', { as: 'admin', form: { status: 'accepted', title: 'ಕಾಯಕದ ಪಾಠ', vachana_ids: '3,1', name: 'ರವಿ', email: 'teacher@example.org', credit: '0', seen: seen(form) } });
  const both = (await ask('/reading-lists')).body + (await ask('/reading-lists/1')).body;
  assert.match(both, /ಕಾಯಕದ ಪಾಠ/);
  assert.doesNotMatch(both, /teacher@|ರವಿ/);
});
test('reviews and partners do not exist until a real one is shown', async () => {
  assert.equal((await ask('/reviews')).statusCode, 404);
  assert.doesNotMatch((await ask('/take-part')).body, /\/reviews/);
  const form = { status: 'pending', kind: 'review', name: 'ಪರೀಕ್ಷೆ', text: 'ಮಾತು' };
  assert.equal((await ask('/admin/voices', { as: 'admin', form })).statusCode, 422, 'permission has to be recorded');
  await ask('/admin/voices', { as: 'admin', form: { ...form, permission: 'ಗುಟ್ಟಿನ ಪತ್ರ' } });
  assert.equal((await ask('/reviews')).statusCode, 404);
  const edit = await ask('/admin/voices/1/edit', { as: 'admin' });
  await ask('/admin/voices/1', { as: 'admin', form: { ...form, status: 'accepted', permission: 'ಗುಟ್ಟಿನ ಪತ್ರ', seen: seen(edit) } });
  const r = await ask('/reviews');
  assert.match(r.body, /ಮಾತು/);
  assert.doesNotMatch(r.body, /ಗುಟ್ಟಿನ/);
  assert.match((await ask('/take-part')).body, /\/reviews/);
});
test('research that came with the site can be changed, and does not come back', async () => {
  assert.match((await ask('/en/cited-by')).body, /10\.1016\/j\.dib\.2026\.112983/);
  assert.doesNotMatch((await ask('/cited-by')).body, /\.\. /, 'one full stop after initials');
  assert.equal(await db.value('SELECT COUNT(*) FROM citing_works'), s.app.site.literature.citedBy.length);
  const count = () => db.value('SELECT COUNT(*) FROM citing_works');
  const works = s.app.site.literature.citedBy;
  await db.run('DELETE FROM citing_works WHERE id = 1');
  await seed(db, 'citing_works', works, 'cited_by');
  assert.equal(await count(), works.length - 1, 'one that was deleted stays away');
  await seed(db, 'citing_works', [...works, { title: 'ಹೊಸದು' }], 'cited_by');
  assert.equal(await count(), works.length, 'one added to the settings later comes in alone');
});
test('theses are listed by subject, in either script, and open in the reader', async () => {
  const { theses } = s.app.site.literature;
  assert.equal(new Set(theses.map((t) => t.read_url)).size, theses.length, 'each thesis is listed once');
  const one = theses.find((t) => t.topics === 'ಅಮುಗೆ ರಾಯಮ್ಮ, ವಚನಕಾರ್ತಿಯರು');
  const scan = one.read_url.split('/').pop();
  const listed = async (query) => (await ask(`/theses?${new URLSearchParams(query)}`)).body.match(/data-look/g)?.length ?? 0;
  assert.equal(await listed({}), theses.length);
  assert.equal(await listed({ topic: 'ಅಮುಗೆ ರಾಯಮ್ಮ' }), 1);
  assert.equal(await listed({ degree: 'PhD', about: '0' }), theses.filter((t) => t.degree === 'PhD' && !t.about).length);
  assert.equal(await listed({ q: 'ಇಲ್ಲದಪದ' }), 0);
  const found = (await ask('/en/theses?q=amuge')).body;
  assert.ok(found.includes(one.title), 'Latin letters find a Kannada title');
  const look = found.match(/href="(\/en\/theses\/\d+)"/)[1];
  for (const r of [await ask(look), await ask(`${look}?part=1`)]) assert.ok(r.body.includes(`/books/read/${scan}`) && r.body.includes(`${scan}/page/n1_`) && r.body.includes(one.title));
  assert.doesNotMatch((await ask(`${look}?part=1`)).body, /<html/);
  for (const id of ['0', '99999', 'x']) assert.equal((await ask(`/theses/${id}`)).statusCode, 404);
  const reader = (await ask(`/books/read/${scan}`)).body;
  assert.ok(reader.includes(one.title) && reader.includes('href="/theses"') && reader.includes('data-listed'));
  assert.match((await ask(vachanakaaraPath({ id: 1, name: 'ಬಸವಣ್ಣ' }))).body, /\/theses\?topic=/);
  assert.match((await ask('/books')).body, /href="\/theses"/);
  assert.equal((await ask('/admin/theses', { as: 'admin' })).statusCode, 200);
});
test('a preview keeps suggestions in a file of its own, and a script brings them over once', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'inbox-'));
  const inbox = join(dir, 'inbox.sqlite3');
  const other = await start({ preview: true, inbox });
  try {
    const o = opened(await other.ask('/vachanas/1/suggest'));
    assert.equal((await other.ask('/suggestions', { form: { vachana_id: 1, comment: 'ತಪ್ಪಿದೆ', opened: o } })).statusCode, 303);
    assert.equal((await other.ask('/reading-lists', { form: { v: '1', title: 'x', opened: o } })).statusCode, 303);
    assert.equal((await other.ask('/word-meanings', { form: { word: 'ತೋರಾ', meaning: 'ತೋರಿಸು', opened: o } })).statusCode, 303);
    assert.equal((await other.ask('/removal-request', { form: { item: 'x', reason: 'other', details: 'x', name: 'x', email: 'x@example.org', opened: o } })).statusCode, 303);
    for (const t of ['suggestions', 'word_meanings', 'removal_requests']) assert.equal(await other.db.value(`SELECT COUNT(*) FROM ${t}`), 0, t);
  } finally { await other.stop(); }
  const target = join(dir, 'real.sqlite3');
  const script = (...args) => execFileSync(process.execPath, ['--disable-warning=ExperimentalWarning', 'scripts/suggestions.js', ...args], { encoding: 'utf8', cwd: new URL('..', import.meta.url) });
  assert.match(script(inbox), /ತಪ್ಪಿದೆ/);
  for (let i = 0; i < 2; i++) script(inbox, target);
  const real = await openDb(target);
  for (const t of ['suggestions', 'word_meanings', 'reading_lists', 'removal_requests']) assert.equal(await real.value(`SELECT COUNT(*) FROM ${t} WHERE status = 'pending'`), 1, t);
  await real.close();
  rmSync(dir, { recursive: true });
});

test('the About page shows what the site can do, with links that work, and dated articles', async () => {
  for (const lang of ['', '/en']) {
    const { body } = await s.ask(`${lang}/about_us`);
    const features = body.split('class="features"')[1].split('class="about"')[0];
    const links = [...new Set([...features.matchAll(/href="([^"]+)"/g)].map((m) => m[1].replaceAll('&amp;', '&')))];
    assert.ok(links.length > 15);
    for (const link of links) assert.ok([200, 302].includes((await s.ask(link)).statusCode), link);
    assert.doesNotMatch(body, /Invalid Date|undefined|class="versions"/);
    assert.match(body, /diff\.wikimedia\.org\/2014\/03\/12/);
  }
});
