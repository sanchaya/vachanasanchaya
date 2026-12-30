import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { formsOf, verbOf } from '../src/forms.js';
import { romanize } from '../src/text.js';
import { start } from './helper.js';

const NEXT = new Set(['ಒಳಗಾಗಿ', 'ಇಲ್ಲ', 'ಅಯ್ಯಾ', 'ಎಂದು', 'ಆಗಿ', 'ಅಡಗಿ', 'ಅಹಿ', 'ಇ', 'ಅಣ'].map(romanize));
const group = (word, kind) => { const { groupOf } = formsOf(word, kind, (w) => NEXT.has(w)); return (w) => groupOf(romanize(w)); };

test('a noun in its cases', () => {
  const debt = group('ಹಂಗು', 'noun');
  for (const [w, g] of Object.entries({ ಹಂಗು: 'nominative', ಹಂಗ: 'accusative', ಹಂಗಿನ: 'genitive', ಹಂಗಿಗೆ: 'dative', ಹಂಗಿನಲ್ಲಿ: 'locative', ಹಂಗಿನಿಂದ: 'instrumental', ಹಂಗುಗಳು: 'nominative-plural', ಹಂಗುಗಳಿಂದ: 'instrumental-plural', ಹಂಗಿಗೊಳಗಾಗಿ: 'joined', ಹಂಗಿಲ್ಲ: 'negative', ಹಂಗಿಲ್ಲದವರ: 'negative', ಹಂಗಲ್ಲ: 'negative', ಹಂಗಿಗಿಲ್ಲ: 'negative', ಹಂಗಿಗ: null, ಹಂಗಿಸಿ: null })) assert.equal(debt(w), g, w);
  const devotee = group('ಭಕ್ತ', 'noun');
  for (const [w, g] of Object.entries({ ಭಕ್ತಂಗೆ: 'dative', ಭಕ್ತನಲ್ಲಿ: 'locative', ಭಕ್ತರಿಗೆ: 'dative-plural', ಭಕ್ತರನ್ನು: 'accusative-plural', ಭಕ್ತನಲ್ಲ: 'negative', ಭಕ್ತನಲ್ಲಾ: 'negative', ಭಕ್ತನಲ್ಲಡಗಿ: 'joined', ಭಕ್ತನಾಗಿ: 'joined', ಭಕ್ತಿ: null, ಭಕ್ತಿಯ: null, ಭಕ್ತಗಣ: null })) assert.equal(devotee(w), g, w);
  assert.equal(group('ಮನೆ', 'noun')('ಮನೆಯೊಳಗೆ'), 'locative');
  assert.equal(group('ಮನೆ', 'noun')('ಮನವನು'), null);
  assert.equal(group('ಕಾಯಕ', 'noun')('ಕಾಯಕಕ್ಕೆ'), 'dative');
  assert.equal(group('ಕಾಯಕ', 'noun')('ಕಾಯಕ್ಕೆ'), null, 'the dative of ಕಾಯ');
});

test('a verb in its tenses and persons', () => {
  const give = group('ಕೊಡು', 'verb');
  for (const [w, g] of Object.entries({ ಕೊಡು: 'base', ಕೊಟ್ಟೆ: 'past', ಕೊಟ್ಟು: 'participle', ಕೊಟ್ಟವರು: 'participle', ಕೊಡುತ್ತಾನೆ: 'present', ಕೊಡುತ್ತಾಳೆ: 'present', ಕೊಡುವುದು: 'future', ಕೊಡೆ: 'negative', ಕೊಡಳು: 'negative', ಕೊಡೆನು: 'negative', ಕೊಡಬೇಕು: 'infinitive', ಕೊಟ್ಟಡೆ: 'condition', ಕೊಟ್ಟುಕೊಂಡು: 'reflexive', ಕೊಟ್ಟನಯ್ಯಾ: 'joined', ಕೊಡಗೂಸು: null, ಕೊಡಹಿ: null, ಕೊಡಲಿಯ: null })) assert.equal(give(w), g, w);
  const come = group('ಬರು', 'verb');
  for (const [w, g] of Object.entries({ ಬಂದನು: 'past', ಬಾರದು: 'negative', ಬಪ್ಪುದು: 'future', ಬನ್ನಿ: 'base', ಬರಿ: null, ಬಾರಿ: null })) assert.equal(come(w), g, w);
  assert.equal(group('ಮಾಡು', 'verb')('ಮಾಡಿದೆನು'), 'past');
  assert.equal(group('ಅರಿ', 'verb')('ಅರಿಯರು'), 'negative');
  assert.equal(group('ಎನ್ನು', 'verb')('ಎನ್ನ'), null, 'my, not say');
  assert.equal(verbOf('ಕೊಟ್ಟೆ'), 'ಕೊಡು');
  assert.equal(verbOf('ಮಾಡು'), null);
});

let s;
before(async () => { s = await start(); });
after(() => s.stop());
test('the search counts every form, and leaves out what the reader leaves out', async () => {
  const times = async (query) => Number((await s.ask(`/en/vachanas?${query}`)).body.replace(/<\/?b>/g, '').match(/(\d+) times in/)?.[1] ?? 0);
  assert.equal(await times('vachana=ಮಾಡು&search_type=forms'), 3, 'ಮಾಡುವ, ಮಾಡುವರು, ಮಾಡುವೆ');
  assert.equal(await times('vachana=ಮಾಡುವೆ&search_type=forms&as=verb'), 3, 'an inflected word leads to its verb');
  assert.equal(await times('vachana=ಮಾಡು&search_type=forms&skip=ಮಾಡುವೆ'), 2);
  const none = (await s.ask('/en/vachanas?vachana=ಮಾಡು&search_type=forms&skip=%2Bfuture')).body;
  assert.match(none, /Count all again/, 'the forms stay, to bring them back');
  assert.match((await s.ask('/en/vachanas?vachana=ಕಾಯಕ')).body, /search_type=forms[^>]*>All forms of the word/);
  const verse = (await s.ask('/vachanas?vachana=ಮಾಡು&search_type=forms')).body.match(/href="(\/vachanas\/2-[^"]+)"/)[1].replaceAll('&amp;', '&');
  assert.match((await s.ask(verse)).body, /<mark>ಮಾಡುವರು<\/mark>/);
  assert.equal(JSON.parse((await s.ask('/api/search?q=ಮಾಡು&match=forms')).body).occurrences, 3);
});
