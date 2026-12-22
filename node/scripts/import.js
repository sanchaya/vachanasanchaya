// Copies one database into another, new one. Either side can be a SQLite file or a mysql:// address.
//   npm run import -- mysql://user:pass@host/vachana data/vachana.sqlite3      from the Rails site
//   npm run import -- data/vachana.sqlite3 mysql://user:pass@host/new_vachana   from SQLite to MySQL
//   SITE=dasa npm run import -- mysql://user:pass@host/dasa data/dasa.sqlite3   a site with other table names
// The source is only read. A target that already holds texts is refused.
import { existsSync } from 'node:fs';
import { openDb } from '../src/db.js';
import { firstLetter } from '../src/text.js';
import { loadSite } from '../src/sites.js';

const [from, to] = process.argv.slice(2);
if (!from || !to) throw new Error('Usage: npm run import -- FROM TO');
const isFile = (x) => !/^\w+:\/\//.test(x);
if (isFile(from) && !existsSync(from)) throw new Error(`${from} does not exist.`);
if (isFile(to) && existsSync(to)) throw new Error(`${to} already exists. Move it away first, or give another path.`);

const { importMap = {} } = await loadSite(process.env.SITE);
const source = await openDb(from, { readOnly: true });
const target = await openDb(to);
if (await target.value('SELECT COUNT(*) FROM vachanas')) throw new Error('The target already holds texts. Give an empty database.');
const started = Date.now();

// key_words and keyword_vachanas are left behind: the app counts words from the texts themselves.
const TABLES = ['vachanakaaras', 'vachanas', 'glossaries', 'word_lists', 'daily_vachanas', 'reference_books', 'static_pages', 'roles',
  'users', 'user_vachanakaaras', 'review_vachanas', 'review_comments', 'old_vachanas', 'user_feedbacks', 'activities', 'donations',
  'donation_reminders', 'annotations', 'dictionary'];
const REQUIRED = ['vachanakaaras', 'vachanas'];
const report = [];
let failed = false;

for (const table of TABLES) {
  // A site may describe a table as a SELECT over its own tables; `null` means it has no such data.
  const select = importMap[table] === undefined ? table : importMap[table] && `(${importMap[table]}) AS mapped`;
  const theirs = !select ? [] : importMap[table] ? Object.keys((await source.get(`SELECT * FROM ${select} LIMIT 1`)) ?? {}) : await source.columns(table);
  const cols = (await target.columns(table)).filter((c) => theirs.includes(c) || (theirs.length && /_at$/.test(c) && ['created_at', 'updated_at'].includes(c)));
  if (!theirs.length) {
    report.push({ table, source: 'none', target: 0 });
    if (REQUIRED.includes(table)) failed = true;
    continue;
  }
  if (table === 'vachanas' && !cols.includes('vachana_first_letter')) cols.push('vachana_first_letter');
  const names = cols.map((c) => `\`${c}\``);
  let read = 0;
  for (let last = -1; ;) {
    const rows = await source.all(`SELECT * FROM ${select} WHERE id > ? ORDER BY id LIMIT 1000`, last);
    if (!rows.length) break;
    last = rows.at(-1).id;
    read += rows.length;
    const statements = rows.map((r) => {
      if (table === 'vachanas') r.vachana_first_letter = firstLetter(r.vachana);
      if (table === 'users') r.email = r.email.trim().toLowerCase();
      r.created_at ??= r.updated_at ?? '2000-01-01 00:00:00';
      r.updated_at ??= r.created_at;
      return [`INSERT INTO ${table} (${names}) VALUES (${cols.map(() => '?')})`, ...cols.map((c) => r[c] ?? null)];
    });
    await target.batch(statements);
  }
  report.push({ table, source: read, target: await target.value(`SELECT COUNT(*) FROM ${table}`) });
}
if (target.kind === 'sqlite') target.raw.exec('ANALYZE; PRAGMA wal_checkpoint(TRUNCATE)');
await source.close();
await target.close();
console.table(report);
console.log(`Copied in ${((Date.now() - started) / 1000).toFixed(1)} s`);
if (failed || report.some((r) => r.source !== 'none' && r.source !== r.target)) {
  console.error('A required table was missing or the counts differ. Do not use this copy.');
  process.exitCode = 1;
}
