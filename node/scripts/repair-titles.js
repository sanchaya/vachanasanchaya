// Puts right eight titles of reference books, as the title pages and the series list printed in the books give them.
//   npm run repair-titles            changes the titles
//   npm run repair-titles -- --undo  puts the earlier titles back
// DATABASE names the database, as for the app. A title that someone has edited since is left alone.
import { config } from '../src/config.js';
import { openDb } from '../src/db.js';

const TITLES = [ // id, earlier title, title in the book
  [8, 'ಸಂಕೀರ್ಣ ವಚನ ಸಂಪುಟ ೪', 'ಸಂಕೀರ್ಣ ವಚನ ಸಂಪುಟ ೩'],
  [9, 'ಸಂಕೀರ್ಣ ವಚನ ಸಂಪುಟ ೫', 'ಸಂಕೀರ್ಣ ವಚನ ಸಂಪುಟ ೪'],
  [10, 'ಸಂಕೀರ್ಣ ವಚನ ಸಂಪುಟ ೬', 'ಸಂಕೀರ್ಣ ವಚನ ಸಂಪುಟ ೫'],
  [11, 'ಸಂಕೀರ್ಣ ವಚನ ಸಂಪುಟ ೭', 'ಸಂಕೀರ್ಣ ವಚನ ಸಂಪುಟ ೬'],
  [12, 'ಸಂಕೀರ್ಣ ವಚನ ಸಂಪುಟ ೮', 'ಸಂಕೀರ್ಣ ವಚನ ಸಂಪುಟ ೭'],
  [13, 'ಸಂಕೀರ್ಣ ವಚನ ಸಂಪುಟ ೯', 'ಸಂಕೀರ್ಣ ವಚನ ಸಂಪುಟ ೮'],
  [14, 'ವಚನ ಪರಿಭಾಷಾಕೋಶ', 'ಸಂಕೀರ್ಣ ವಚನ ಸಂಪುಟ ೯'],
  [15, 'ಸಮಗ್ರ ವಚನ ಸಂಪುಟ', 'ವಚನ ಪರಿಭಾಷಾಕೋಶ'],
];
const undo = process.argv[2] === '--undo';
const db = await openDb(config.database);
let changed = 0;
for (const [id, earlier, right] of TITLES) {
  const [from, to] = undo ? [right, earlier] : [earlier, right];
  const row = await db.get('SELECT book_name FROM reference_books WHERE id = ?', id);
  if (row?.book_name?.trim() !== from) { console.log(`${id}: left as it is, "${row?.book_name ?? 'not there'}"`); continue; }
  await db.update('reference_books', id, { book_name: to });
  changed += 1;
}
if (changed) await db.run("UPDATE meta SET value = value + 1 WHERE name = 'content'"); // a running site forgets its old pages
await db.close();
console.log(`${changed} titles changed.`);
