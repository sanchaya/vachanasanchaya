// Loads a printed glossary into ಪದಕೋಶ and the meanings shown while reading.
//   npm run import-glossary -- entries.json data/vachana.sqlite3
// The file is a list of { word, meaning, source, page }. Running it again replaces everything from the same source.
// Name the source in `dictionaries` of the site's settings, with its credit. Load only text that may be published.
import { readFileSync } from 'node:fs';
import { openDb } from '../src/db.js';
import { squish } from '../src/text.js';

const [file, address] = process.argv.slice(2);
if (!file || !address) throw new Error('Usage: npm run import-glossary -- FILE DATABASE');
const entries = JSON.parse(readFileSync(file, 'utf8')).map((e) => [squish(e.word).normalize('NFC'), String(e.meaning ?? '').trim().normalize('NFC'), squish(e.source), Number.isSafeInteger(e.page) ? e.page : null]);
const bad = entries.findIndex(([word, meaning, source]) => !word || word.length > 255 || !meaning || !source || source.length > 50);
if (!entries.length || bad >= 0) throw new Error(entries.length ? `Entry ${bad + 1} needs a word, a meaning and a source of at most 50 letters. Nothing was changed.` : 'The file has no entries.');
const db = await openDb(address);
for (const name of ['content', 'texts']) if (await db.value('SELECT value FROM meta WHERE name = ?', name) === undefined) await db.run('INSERT INTO meta (name, value) VALUES (?, 1)', name);
const done = await db.batch([
  ["UPDATE meta SET value = value + 1 WHERE name IN ('content', 'texts')"], // a running site forgets its old pages and looks up its words again
  ...[...new Set(entries.map((e) => e[2]))].map((source) => ['DELETE FROM dictionary WHERE source = ?', source]),
  ...entries.map((e) => ['INSERT INTO dictionary (word, meaning, source, page) VALUES (?, ?, ?, ?)', ...e]),
]);
await db.close();
if (!done) throw new Error('Nothing was changed.');
console.log(`${entries.length} entries loaded.`);
