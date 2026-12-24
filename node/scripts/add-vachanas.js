// Adds vachanas found in the printed volumes, each citing its book, number and page.
//   npm run add-vachanas -- vachanas.json data/vachana.sqlite3
// Copy the database first: that copy is the way back. src/add-vachanas.js describes the file.
import { readFileSync } from 'node:fs';
import { addVachanas } from '../src/add-vachanas.js';
import { openDb } from '../src/db.js';

const [file, address] = process.argv.slice(2);
if (!file || !address) throw new Error('Usage: npm run add-vachanas -- FILE DATABASE');
const db = await openDb(address);
try {
  const { added, moved, skipped } = await addVachanas(db, JSON.parse(readFileSync(file, 'utf8')));
  console.log(`${added} vachanas added, ${moved} moved to another vachanakaara, ${skipped} left as they were.`);
} finally { await db.close(); }
