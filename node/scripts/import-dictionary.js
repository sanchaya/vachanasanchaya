// Fills word meanings from Kittel's Kannada-English dictionary (1894), as prepared for classicalkannada.org.
//   npm run import-dictionary -- ../../classical-kannada/texts/lex data/vachana.sqlite3
// Safe to run again: it replaces what it put in before. Without it, meanings come from the site's own glossary.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { openDb } from '../src/db.js';
import { wordKey } from '../src/text.js';

const [folder, address] = process.argv.slice(2);
if (!folder || !address) throw new Error('Usage: npm run import-dictionary -- FOLDER DATABASE');
const SOURCE = 'Kittel, 1894';
const read = (name) => JSON.parse(readFileSync(join(folder, `${name}.json`), 'utf8'));
const entries = new Map();
for (let i = 0; i < read('keys').n; i++) {
  for (const list of Object.values(read(i))) for (const [word, meaning] of list) entries.set(`${word}\t${meaning}`, [wordKey(word), meaning, SOURCE]);
}
const rows = [...entries.values()].filter(([word, meaning]) => word && meaning);
if (!rows.length) throw new Error(`No entries found in ${folder}.`);
const db = await openDb(address);
await db.run('DELETE FROM dictionary WHERE source = ?', SOURCE);
for (let i = 0; i < rows.length; i += 200) {
  const part = rows.slice(i, i + 200);
  await db.run(`INSERT INTO dictionary (word, meaning, source) VALUES ${part.map(() => '(?, ?, ?)')}`, ...part.flat());
}
await db.run("UPDATE meta SET value = value + 1 WHERE name IN ('content', 'texts')"); // a running site looks up its words again
await db.close();
console.log(`${rows.length} entries added.`);
