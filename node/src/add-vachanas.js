import { firstLetter, now, squish } from './text.js';

/**
 * Adds vachanas found in printed books, each with its book, number, page and scan. All of the file goes in, or none of it.
 * books and people: rows for reference_books and vachanakaaras that may be missing; `book` in people is a book_volume.
 * vachanas: { book, number, page, url, poet, text }, or { …, move, from } for a vachana the site has under another name or number.
 * Running it again changes nothing: a number the vachanakaara already has from that book is left alone.
 */
export async function addVachanas(db, { books = [], people = [], vachanas = [] }) {
  const time = [now(), now()];
  const list = [];
  const insert = (table, row) => { const cols = [...Object.keys(row), 'created_at', 'updated_at']; list.push([`INSERT INTO ${table} (${cols}) VALUES (${cols.map(() => '?')})`, ...Object.values(row), ...time]); };
  const next = {};
  for (const t of ['reference_books', 'vachanakaaras', 'vachanas']) next[t] = await db.value(`SELECT COALESCE(MAX(id), 0) + 1 FROM ${t}`);
  const only = (map, name, what) => { const ids = map.get(squish(name)) ?? []; if (ids.length !== 1) throw new Error(`${ids.length ? 'More than one' : 'No'} ${what} "${name}". Nothing was changed.`); return ids[0]; };
  const named = (rows) => { const m = new Map(); for (const r of rows) m.set(squish(r.name), [...m.get(squish(r.name)) ?? [], r.id]); return m; };

  const bookIds = named(await db.all('SELECT id, book_volume AS name FROM reference_books'));
  for (const b of books) if (!bookIds.has(squish(b.book_volume))) { bookIds.set(squish(b.book_volume), [next.reference_books]); insert('reference_books', { id: next.reference_books++, ...b }); }
  const poetIds = named(await db.all('SELECT id, name FROM vachanakaaras'));
  for (const { book, ...p } of people) if (!poetIds.has(squish(p.name))) { poetIds.set(squish(p.name), [next.vachanakaaras]); insert('vachanakaaras', { id: next.vachanakaaras++, ...p, reference_book_id: only(bookIds, book, 'book') }); }

  const have = new Map((await db.all(`SELECT v.id, v.vachanaid, v.vachanakaara_id, COALESCE(v.source_book_id, p.reference_book_id) AS book, CASE WHEN v.vachana > '' THEN 1 ELSE 0 END AS filled
    FROM vachanas v JOIN vachanakaaras p ON p.id = v.vachanakaara_id ORDER BY filled`)).map((v) => [`${v.vachanakaara_id} ${v.book} ${v.vachanaid}`, v]));
  const done = { added: 0, moved: 0, skipped: 0 };
  for (const v of vachanas) {
    if (!Number.isSafeInteger(v.number) || !v.page || !/^https:\/\/archive\.org\//.test(v.url) || !(v.move ? v.from : v.text?.trim())) throw new Error(`Vachana ${v.number} of ${v.book} is not complete. Nothing was changed.`);
    const book = only(bookIds, v.book, 'book');
    const poet = only(poetIds, v.poet, 'vachanakaara');
    const source = { source_book_id: book, source_page: String(v.page), source_url: v.url };
    const key = `${poet} ${book} ${v.number}`;
    const old = have.get(key);
    if (v.move) {
      const there = await db.get('SELECT vachanakaara_id, vachanaid FROM vachanas WHERE id = ?', v.move);
      if (old || there?.vachanakaara_id !== only(poetIds, v.from, 'vachanakaara')) { done.skipped++; continue; }
      list.push(db.updating('vachanas', v.move, { ...source, vachanaid: v.number, vachanakaara_id: poet, reviewed: 0 }));
      have.delete(`${there.vachanakaara_id} ${book} ${there.vachanaid}`);
      done.moved++;
    } else if (old?.filled) { done.skipped++; continue; } else {
      const vachana = v.text.trim().normalize('NFC');
      const row = { vachana, vachana_first_letter: firstLetter(vachana), reviewed: 0, ...source };
      if (old) list.push(db.updating('vachanas', old.id, row));
      else insert('vachanas', { id: next.vachanas++, vachanaid: v.number, vachanakaara_id: poet, ...row });
      done.added++;
    }
    have.set(key, { filled: 1 });
  }
  if (!done.added && !done.moved) return done;
  for (const name of ['content', 'texts']) if (await db.value('SELECT value FROM meta WHERE name = ?', name) === undefined) await db.run('INSERT INTO meta (name, value) VALUES (?, 1)', name);
  // A running site forgets its old pages and counts the words again.
  await db.batch([["UPDATE meta SET value = value + 1 WHERE name IN ('content', 'texts')"], ...list]);
  return done;
}
