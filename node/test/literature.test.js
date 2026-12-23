import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { start } from './helper.js';

let s;
before(async () => { s = await start({ site: 'dasa' }); });
after(() => s.stop());

test('another literature keeps its own name, words and addresses', async () => {
  const home = (await s.ask('/')).body;
  assert.match(home, /ದಾಸ ಸಂಚಯ/);
  assert.match(home, /href="\/poems"/);
  assert.doesNotMatch(home, /href="\/vachanas/);
  const list = await s.ask('/en/authors');
  assert.equal(list.statusCode, 200);
  assert.match(list.body, /<h1>Dasas<\/h1>/);
  const poem = await s.ask('/poems/1');
  assert.equal(poem.statusCode, 301);
  assert.match(poem.headers.location, /^\/poems\/1-[0-9a-f]{9}$/);
  assert.equal((await s.ask(poem.headers.location)).statusCode, 200);
  assert.equal((await s.ask('/key_words/ಕಾಯಕ')).statusCode, 200);
  assert.equal((await s.ask('/api/search?q=ಕಾಯಕ')).json().results[0].id, 'dasa:1');
  assert.match((await s.ask('/sitemaps/vachanas-1.xml')).body, /https:\/\/example\.org\/poems\/1-/);
  assert.equal((await s.ask('/support')).statusCode, 404, 'features that are not set are off');
});
test('what visitors type is never reworded', async () => {
  assert.match((await s.ask('/poems?vachana=ವಚನ')).body, /value="ವಚನ"/);
});
