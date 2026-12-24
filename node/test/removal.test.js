import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { seen, start } from './helper.js';

let s; let ask; let db;
before(async () => { s = await start(); ({ ask, db } = s); });
after(() => s.stop());
const PATH = '/removal-request';
const ADMIN = '/admin/removal_requests';
const opened = async () => (await ask(PATH)).body.match(/name="opened" value="([^"]+)"/)[1];
const good = { item: 'https://example.org/books\nhttps://example.org/a\nhttps://example.org/b\nhttps://example.org/c', reason: 'rights', details: 'ನನ್ನ ಪುಸ್ತಕ', name: 'ಸುಮಾ', email: 'suma@example.org' };
const count = () => db.value('SELECT COUNT(*) FROM removal_requests');

test('a request is kept once and only administrators can read it', async () => {
  assert.match((await ask(`/en${PATH}`)).body, /15 to 20 days[^]*mailto:info@sanchaya\.org/);
  const form = { ...good, opened: await opened() };
  for (let i = 0; i < 2; i++) assert.equal((await ask(PATH, { form })).statusCode, 303);
  assert.equal(await count(), 1);
  for (const as of [undefined, 'scholar', 'reviewer', 'publisher']) assert.notEqual((await ask(`${ADMIN}/1/edit`, { as })).statusCode, 200, as);
  assert.match((await ask(`${ADMIN}/1/edit`, { as: 'admin' })).body, /suma@example\.org/);
  assert.match((await ask('/en/admin_panel', { as: 'admin' })).body, /Requests for removal<\/span><span class="badge">1</);
});
test('an incomplete request comes back with what was typed, and robots are ignored', async () => {
  const n = await count();
  const o = await opened();
  for (const wrong of [{ email: 'x' }, { reason: 'no such' }, { item: ' ' }, { name: '' }, { opened: '' }]) {
    const r = await ask(PATH, { form: { ...good, opened: o, ...wrong } });
    assert.equal(r.statusCode, 422, JSON.stringify(wrong));
    assert.match(r.body, /ನನ್ನ ಪುಸ್ತಕ/);
  }
  assert.equal((await ask(PATH, { form: { ...good, item: 'x', gotcha: 'y', opened: o } })).statusCode, 303);
  assert.equal(await count(), n);
});
test('an administrator records the decision, and deleting leaves no personal details behind', async () => {
  const page = await ask(`${ADMIN}/1/edit`, { as: 'admin' });
  await ask(`${ADMIN}/1`, { as: 'admin', form: { ...good, seen: seen(page), status: 'removed', decision: 'ತೆಗೆದಿದ್ದೇವೆ' } });
  assert.deepEqual({ ...await db.get('SELECT status, decision FROM removal_requests WHERE id = 1') }, { status: 'removed', decision: 'ತೆಗೆದಿದ್ದೇವೆ' });
  await ask(`${ADMIN}/1/delete`, { as: 'admin', form: { x: 1 } });
  assert.equal(await count(), 0);
  assert.equal(await db.value("SELECT COUNT(*) FROM activities WHERE parameters LIKE '%suma@%'"), 0);
});
test('the terms say whose the texts are, and exist only where a site has them', async () => {
  assert.match((await ask('/en/terms')).body, /Nobody owns the rights[^]*by-sa\/3\.0\/">CC BY-SA 3\.0<\/a>/);
  assert.equal((await ask('/terms')).statusCode, 200);
  const dasa = await start({ site: 'dasa' });
  try { assert.equal((await dasa.ask('/terms')).statusCode, 404); assert.doesNotMatch((await dasa.ask('/help')).body, /href="\/terms"/); } finally { await dasa.stop(); }
});
test('the foot says the project is non-commercial, asks for a citation and does not speak of commission', async () => {
  const shop = await start({ amazonTag: 'test-21' });
  try {
    const { body } = await shop.ask('/en/help');
    const foot = body.slice(body.indexOf('<footer'));
    assert.match(foot, /non-commercial project[^]*please cite[^]*\/en\/removal-request/);
    assert.doesNotMatch(foot + (await shop.ask('/en/terms')).body, /commission/i);
    assert.match((await shop.ask('/terms')).body, /As an Amazon Associate I earn from qualifying purchases\./);
    assert.doesNotMatch((await ask('/terms')).body, /Amazon Associate/);
  } finally { await shop.stop(); }
});
