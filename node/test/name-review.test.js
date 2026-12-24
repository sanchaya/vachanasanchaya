import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { loadSite } from '../src/sites.js';
import { reviewKey } from '../src/routes/name-review.js';
import { start } from './helper.js';

let s; let ask;
before(async () => { s = await start({ preview: true, analyticsId: 'G-TEST' }); ({ ask } = s); });
after(() => s.stop());
const base = `/name-review/${reviewKey('x'.repeat(40))}`;

test('every question is complete, and no vachana is asked about twice', async () => {
  const { nameQuestions: list } = await loadSite('vachana');
  assert.equal(list.length, 68);
  for (const q of list) assert.ok([1, 2, 3].includes(q.part) && q.where && q.portal && q.book && q.why && q.options.length > 1 && q.scan.startsWith('https://archive.org/details/') && q.vachanas.length, q.where);
  const ids = list.flatMap((q) => q.vachanas.map(([id]) => id));
  assert.equal(new Set(ids).size, 176);
});
test('only the private address opens the questions, and nothing outside learns it', async () => {
  for (const p of ['/name-review/x', `${base}x`, `/name-review/${'a'.repeat(24)}`, `/name-review/${'a'.repeat(24)}/1`, `${base}/0`, `${base}/69`]) assert.equal((await ask(p)).statusCode, 404, p);
  assert.equal((await ask(`/name-review/${'a'.repeat(24)}/1`, { form: { answer: 'ಬೇರೆ', note: 'x' } })).statusCode, 404);
  for (const p of [base, `/en${base}`, `${base}/1`, `${base}/57`]) {
    const r = await ask(p);
    assert.equal(r.statusCode, 200, p);
    assert.match(r.headers['cache-control'], /no-store/);
    assert.match(r.body, /<meta name="robots" content="noindex">/);
    assert.doesNotMatch(r.body, /data-analytics|undefined|\[object|null</);
  }
  for (const p of ['/', '/take-part', '/sitemap.xml', '/robots.txt']) assert.doesNotMatch((await ask(p)).body, /name-review/, p);
});
test('answers are kept, can be changed, lead to the next open question and change no vachana', async () => {
  const [yes, no] = s.app.site.literature.nameQuestions[0].options;
  const before = JSON.stringify(await s.db.all('SELECT * FROM vachanas'));
  for (const form of [{}, { answer: 'x' }]) assert.equal((await ask(`${base}/1`, { form: { note: 'ನನ್ನ ಮಾತು', ...form } })).statusCode, 422);
  assert.match((await ask(`${base}/1`, { form: { note: 'ನನ್ನ ಮಾತು' } })).body, /ನನ್ನ ಮಾತು/);
  assert.equal((await ask(`${base}/1`, { form: { answer: 'ಬೇರೆ' } })).statusCode, 422);
  assert.equal((await ask(`${base}/2`, { form: { answer: yes } })).headers.location, `${base}/3`);
  for (let i = 0; i < 2; i++) assert.equal((await ask(`${base}/1`, { form: { answer: yes } })).headers.location, `${base}/3`);
  await ask(`${base}/1`, { form: { answer: no, note: '<b>ಪುಟ ೨</b>' } });
  assert.deepEqual((await s.db.all('SELECT answer FROM name_answers WHERE question = 1 ORDER BY id')).map((a) => a.answer), [yes, no]);
  assert.match((await ask(`${base}/1`)).body, new RegExp(`value="${no}" required checked`));
  const list = (await ask(`/en${base}`)).body;
  assert.match(list, /2 of 68 questions answered/);
  assert.match(list, /&lt;b&gt;ಪುಟ ೨/);
  assert.equal(JSON.stringify(await s.db.all('SELECT * FROM vachanas')), before);
});
