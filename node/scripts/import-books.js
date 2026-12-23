// Adds a list of books to the books page. Books that are already there are left alone unless --replace is given.
//   npm run import-books -- sites/vachana-books.csv data/vachana.sqlite3 [--replace]
import { readFileSync } from 'node:fs';
import { importBooks } from '../src/books.js';
import { openDb } from '../src/db.js';
import { parseCsv } from '../src/routes/admin.js';

const [file, address, mode] = process.argv.slice(2);
if (!file || !address || (mode && mode !== '--replace')) throw new Error('Usage: npm run import-books -- FILE.csv DATABASE [--replace]');
const db = await openDb(address);
const done = await importBooks(db, parseCsv(readFileSync(file, 'utf8')), Boolean(mode));
if (done?.added || done?.replaced) await db.run("UPDATE meta SET value = value + 1 WHERE name = 'content'"); // a running site forgets its old pages
await db.close();
if (!done) throw new Error('The first line has no column named title.');
console.log(`${done.added} added, ${done.replaced} replaced, ${done.skipped} left as they were.`);
