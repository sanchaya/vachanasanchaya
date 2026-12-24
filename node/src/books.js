// Books about the literature: where to read them and where to buy them.
import { fold, now, squish } from './text.js';

/** Only web addresses, one per word or line. */
export const addressesIn = (text) => String(text ?? '').split(/\s+/).flatMap((s) => {
  try { const u = new URL(s); return /^https?:$/.test(u.protocol) ? [u] : []; } catch { return []; }
});

const NAMES = [[/(^|\.)(amazon\.[a-z.]+|amzn\.[a-z]+)$/, 'Amazon'], [/(^|\.)flipkart\.com$/, 'Flipkart']];
/**
 * The stores that sell a book, Amazon first: { name, href, paid }.
 * The Associates tag replaces any tag that came with an address. shortcut: a tag belongs to one country's Amazon, so only amazon.in gets it; add a tag per country when another one is needed.
 */
export function stores(text, tag) {
  return addressesIn(text).map((u) => {
    const host = u.hostname.replace(/^www\./, '');
    const paid = Boolean(tag) && host === 'amazon.in';
    if (paid) u.searchParams.set('tag', tag);
    return { name: NAMES.find(([re]) => re.test(host))?.[1] ?? host, href: u.href, paid };
  }).sort((a, b) => (b.name === 'Amazon') - (a.name === 'Amazon'));
}

export const readAddress = (book) => addressesIn(book.read_url)[0]?.href;
/** The book's name at the Internet Archive, when it is read there. */
export const archiveName = (book) => readAddress(book)?.match(/^https?:\/\/(?:www\.)?archive\.org\/(?:details|embed)\/([\w.-]+)/)?.[1];
/** The cover, or the first page of the scan at the Internet Archive. Amazon's own pictures may not be kept, so an address there is passed over. */
export function cover(book) {
  const own = addressesIn(book.cover_url)[0];
  if (own && !/(^|\.)(amazon\.[a-z.]+|media-amazon\.com|ssl-images-amazon\.com)$/.test(own.hostname)) return own.href;
  const scan = archiveName(book);
  return scan && `https://archive.org/services/img/${scan}`;
}

/** Amazon's own search for a book, for one that other stores sell. shortcut: it may find nothing; put the address of the product in the list where it is known. */
export const amazonSearch = (book, tag) => ({ name: 'Amazon', search: true, paid: true, href: `https://www.amazon.in/s?${new URLSearchParams({ k: [book.title, book.author].filter(Boolean).join(' '), i: 'stripbooks', tag })}` });

/** The columns of a list of books, and where each is kept. */
export const BOOK_COLUMNS = { title: 'title', author: 'author', publisher: 'publisher', year: 'published_year', language: 'language', isbn: 'isbn', read_url: 'read_url', cover_url: 'cover_url', buy_urls: 'buy_urls', category: 'category' };
// One free copy is one book. Without it, the edition tells books apart, and with nothing but a title, the stores.
const listKey = (b) => [b.read_url ?? '', [b.title, b.author, b.publisher, b.published_year, ...(b.author || b.publisher || b.published_year ? [] : [b.buy_urls])].join('|')].join('\n');
/**
 * Enters the rows of a CSV file whose first line names the columns: { added, replaced, skipped }, or null without a title column.
 * What administrators changed stays: a deleted book does not come back, a hidden one stays hidden, and the columns they set keep their values.
 */
export async function importBooks(db, [heads = [], ...rows], replace) {
  const names = heads.map((h) => BOOK_COLUMNS[h.trim().toLowerCase()]);
  if (!names.includes('title')) return null;
  // A column that the file lacks keeps its value.
  const books = rows.map((r) => Object.fromEntries(names.flatMap((n, i) => {
    const v = String(r[i] ?? '').trim();
    return n ? [[n, (/_urls?$/.test(n) ? addressesIn(v).map((u) => u.href).join('\n').slice(0, 20000) : v.slice(0, 250)) || null]] : [];
  })));
  const listed = new Set(books.map(listKey));
  const have = new Map(); const byCopy = new Map(); const byEdition = new Map();
  const know = (b) => {
    const key = b.list_key ?? listKey(b); const [copy, edition] = key.split('\n');
    if (!have.has(key)) have.set(key, b);
    if (copy && !byCopy.has(copy)) byCopy.set(copy, b);
    if (!byEdition.has(edition)) byEdition.set(edition, { key, copy, b });
  };
  for (const b of await db.all('SELECT * FROM books')) know(b);
  for (const a of await db.all("SELECT parameters FROM activities WHERE `key` = 'book.delete'")) know({ ...JSON.parse(a.parameters), id: null });
  // A free copy found later belongs to the same edition. Two different copies are two books.
  const find = (key) => {
    const [copy, edition] = key.split('\n'); const near = byEdition.get(edition);
    return have.get(key) ?? byCopy.get(copy) ?? (near && !(near.copy && copy) && !listed.has(near.key) ? near.b : undefined);
  };
  const list = []; let added = 0; let replaced = 0; let skipped = 0;
  for (const book of books) {
    const key = listKey(book);
    const old = find(key);
    if (!book.title || (old && !(replace && old.id))) { skipped++; continue; }
    book.list_key = key;
    if (old) {
      for (const name of (old.kept ?? '').split(',')) delete book[name];
      if (!book.read_url) delete book.read_url;
      list.push(db.updating('books', old.id, book)); replaced++;
    } else {
      list.push([`INSERT INTO books (${Object.keys(book)}, created_at, updated_at) VALUES (${Object.keys(book).map(() => '?')}, ?, ?)`, ...Object.values(book), now(), now()]); added++;
    }
    have.set(key, {}); know({ list_key: key });
  }
  if (list.length) await db.batch(list);
  return { added, replaced, skipped };
}

// ---- Filters and totals

/** ಡಾ. ಫ. ಗು. ಹಳಕಟ್ಟಿ and ಫ.ಗು.ಹಳಕಟ್ಟಿ are one person. */
const person = (name) => fold(squish(name).replace(/^((ಡಾ|ಪ್ರೊ|ಶ್ರೀ|dr|prof|sri|shri)(\.\s*|\s+))+/i, '').replace(/[.\s]+/g, ''));
const authors = (b) => squish(b.author).split(/\s*;\s*/).filter(Boolean);
// What a book is filed under. Only a book by several people has more than one value.
const FILTERS = {
  category: (b) => b.category ?? '',
  author: (b) => authors(b).map(person),
  publisher: (b) => fold(squish(b.publisher).split(',')[0]), // the place is often left out
  language: (b) => b.language ?? '',
  years: (b) => (/^\d{4}$/.test(b.published_year ?? '') ? `${b.published_year.slice(0, 3)}0` : ''),
};
export const filterNames = Object.keys(FILTERS);
export const narrow = (books, chosen, except) => books.filter((b) => filterNames.every((f) => f === except || !chosen[f] || [FILTERS[f](b)].flat().includes(chosen[f])));
/** The choices of one filter: [value, number of books, name as most books write it]. The other filters count, this one does not. */
export function choices(books, chosen, name) {
  const all = new Map();
  for (const b of narrow(books, chosen, name)) {
    for (const [i, key] of [FILTERS[name](b)].flat().entries()) {
      if (!key) continue;
      if (!all.has(key)) all.set(key, new Map());
      const label = name === 'author' ? authors(b)[i] : name === 'years' ? key : squish(b[name]);
      all.get(key).set(label, (all.get(key).get(label) ?? 0) + 1);
    }
  }
  return [...all].map(([key, labels]) => [key, [...labels.values()].reduce((a, n) => a + n, 0), [...labels].sort((a, b) => b[1] - a[1])[0][0]]);
}
