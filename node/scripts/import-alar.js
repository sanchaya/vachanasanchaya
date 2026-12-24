// Fills word meanings from Alar, V. Krishna's Kannada-English dictionary: https://github.com/alar-dict/data (ODbL).
//   curl -LO https://raw.githubusercontent.com/alar-dict/data/master/alar.yml
//   npm run import-alar -- alar.yml data/vachana.sqlite3
// Safe to run again: it replaces what it put in before. Reads only the plain layout of that file, one field a line, and stops at any other.
import { readFileSync } from 'node:fs';
import { openDb } from '../src/db.js';
import { parseAlar } from '../src/alar.js';

const [file, address] = process.argv.slice(2);
if (!file || !address) throw new Error('Usage: npm run import-alar -- FILE DATABASE');
const SOURCE = 'V. Krishna, Alar';
const rows = parseAlar(readFileSync(file, 'utf8'));
if (!rows.length) throw new Error(`No entries found in ${file}.`);
const db = await openDb(address);
for (const name of ['content', 'texts']) if (await db.value('SELECT value FROM meta WHERE name = ?', name) === undefined) await db.run('INSERT INTO meta (name, value) VALUES (?, 1)', name);
const list = [["UPDATE meta SET value = value + 1 WHERE name IN ('content', 'texts')"], ['DELETE FROM dictionary WHERE source = ?', SOURCE]]; // a running site forgets its old pages and looks up its words again
for (let i = 0; i < rows.length; i += 200) {
  const part = rows.slice(i, i + 200);
  list.push([`INSERT INTO dictionary (word, meaning, source) VALUES ${part.map(() => '(?, ?, ?)')}`, ...part.flatMap(([word, meaning]) => [word, meaning, SOURCE])]);
}
const done = await db.batch(list);
await db.close();
if (!done) throw new Error('Nothing was changed.');
console.log(`${rows.length} entries added.`);
