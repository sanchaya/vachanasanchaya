import { parentPort, workerData } from 'node:worker_threads';
import { AUTHORS, TEXTS, indexTexts, openCorpus } from './corpus.js';
import { openDb } from './db.js';
import { learnEndings } from './spelling.js';
import { isKannada, tokens, wordKey } from './text.js';

const db = await openDb(workerData, { readOnly: true });
const index = indexTexts(await db.all(TEXTS), await db.all(AUTHORS));
// For the spell checker: dictionary and glossary words, words the texts use often, and the endings they take.
const heads = new Set();
for (const { word } of await db.all('SELECT word FROM dictionary UNION SELECT word FROM glossaries')) {
  const parts = [...tokens(word ?? '')];
  if (parts.length === 1 && isKannada(parts[0].text)) heads.add(wordKey(parts[0].text));
}
await db.close();
const words = index.words ? index.words.split('\n').filter(isKannada) : [];
index.words.split('\n').forEach((w, i) => { if (index.freq[i] >= 3 && w.length > 1 && w.length < 10 && isKannada(w)) heads.add(w); });
index.heads = [...heads].join('\n');
index.endings = learnEndings(words, heads).join('\n');
// Repeated phrases take the longest to find, so they are found here, before anyone asks. Text crosses threads fastest.
const { phrases } = openCorpus(index);
index.phrases = [2, 3, 4, 5].map((n) => phrases(n).map((p) => `${p.words.join(' ')}\t${p.count}\t${p.docs}`).join('\n'));
parentPort.postMessage(index, Object.values(index).filter(ArrayBuffer.isView).map((a) => a.buffer));
