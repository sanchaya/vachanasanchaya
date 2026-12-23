// Finds words damaged by an old font conversion and puts them right.
//   npm run repair-text -- report.csv            only lists them
//   npm run repair-text -- report.csv --apply    also saves the sure ones; each old text stays in the history of its vachana
// DATABASE names the database, as for the app. Restart the app afterwards, so that it reads the new texts.
import { writeFileSync } from 'node:fs';
import { config } from '../src/config.js';
import { openDb } from '../src/db.js';
import { repairer } from '../src/repair.js';
import { tokens } from '../src/text.js';

const [report, mode] = process.argv.slice(2);
if (!report || (mode && mode !== '--apply')) throw new Error('Usage: npm run repair-text -- REPORT.csv [--apply]');
const db = await openDb(config.database, { readOnly: !mode });
const rows = await db.all('SELECT * FROM vachanas ORDER BY id');
const words = new Set();
for (const { text } of [...rows.map((v) => ({ text: v.vachana })), ...await db.all('SELECT word AS text FROM glossaries'), ...await db.all('SELECT word AS text FROM dictionary')]) for (const t of tokens(text)) words.add(t.text);
const repair = repairer(words);
const cell = (s) => `"${String(s).replaceAll('"', '""')}"`;
const lines = [];
const count = { corrected: 0, left: 0, vachanas: 0 };
for (const v of rows) {
  const { text, changes } = repair(v.vachana);
  for (const { from, to, sure } of changes) {
    count[sure ? 'corrected' : 'left'] += 1;
    lines.push([v.id, v.vachanaid ?? '', sure ? 'corrected' : 'to check', from, to === from ? '' : to].map(cell).join(','));
  }
  if (text === (v.vachana ?? '')) continue;
  count.vachanas += 1;
  if (mode && !(await db.saveVachana(v.id, { vachana: text }, { old: v }))) throw new Error(`Vachana ${v.id} was changed by someone else meanwhile. Run this again.`);
}
writeFileSync(report, `\ufeff${['Vachana', 'Number', 'Status', 'Damaged', 'Corrected or suggested'].map(cell).join(',')}\n${lines.join('\n')}\n`);
await db.close();
console.log(`${count.corrected} words in ${count.vachanas} vachanas ${mode ? 'corrected' : 'can be corrected'}. ${count.left} words left as they are, to be checked by a person. See ${report}.`);
