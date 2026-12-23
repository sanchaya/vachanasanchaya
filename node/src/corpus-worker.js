import { parentPort, workerData } from 'node:worker_threads';
import { AUTHORS, TEXTS, indexTexts, openCorpus } from './corpus.js';
import { openDb } from './db.js';

const db = await openDb(workerData, { readOnly: true });
const index = indexTexts(await db.all(TEXTS), await db.all(AUTHORS));
await db.close();
// Repeated phrases take the longest to find, so they are found here, before anyone asks. Text crosses threads fastest.
const { phrases } = openCorpus(index);
index.phrases = [2, 3, 4, 5].map((n) => phrases(n).map((p) => `${p.words.join(' ')}\t${p.count}\t${p.docs}`).join('\n'));
parentPort.postMessage(index, Object.values(index).filter(ArrayBuffer.isView).map((a) => a.buffer));
