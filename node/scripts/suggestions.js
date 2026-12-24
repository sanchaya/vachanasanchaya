// Shows what readers sent to a preview (its INBOX file), or moves it into the database where reviewers decide.
//   npm run suggestions -- data/inbox.sqlite3
//   npm run suggestions -- data/inbox.sqlite3 data/vachana.sqlite3
// Moved entries are marked in the file, so running it again brings over only the new ones.
import { existsSync } from 'node:fs';
import { openDb } from '../src/db.js';

const [file, address] = process.argv.slice(2);
if (!file || !existsSync(file)) throw new Error('Usage: npm run suggestions -- INBOX [DATABASE]');
const inbox = await openDb(file);
const db = address && await openDb(address);
for (const table of ['suggestions', 'word_meanings', 'reading_lists', 'removal_requests', 'name_answers']) {
  const rows = await inbox.all(`SELECT * FROM ${table} WHERE status = 'pending' ORDER BY id`);
  console.log(`\n${table}: ${rows.length} waiting`);
  for (const { id, ...row } of rows) {
    if (!db) { console.log(Object.entries({ id, ...row }).filter(([k, v]) => v !== null && !['status', 'updated_at', 'user_id'].includes(k)).map(([k, v]) => `  ${k}: ${v}`).join('\n'), '\n'); continue; }
    // The numbers of accounts belong to the other database.
    await db.insert(table, 'user_id' in row ? { ...row, user_id: null } : row);
    await inbox.run(`UPDATE ${table} SET status = 'moved' WHERE id = ?`, id);
  }
  if (db) console.log(`${rows.length} moved. ${table === 'name_answers' ? 'They show on the private review page.' : 'They wait for a reviewer in the admin.'}`);
}
await inbox.close();
await db?.close();
