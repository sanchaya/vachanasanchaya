// Books about the literature: where to read them and where to buy them.
import { now } from './text.js';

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
export const BOOK_COLUMNS = { title: 'title', author: 'author', publisher: 'publisher', year: 'published_year', language: 'language', isbn: 'isbn', read_url: 'read_url', cover_url: 'cover_url', buy_urls: 'buy_urls' };
/** Enters the rows of a CSV file whose first line names the columns: { added, replaced, skipped }, or null without a title column. */
export async function importBooks(db, [heads = [], ...rows], replace) {
  const names = heads.map((h) => BOOK_COLUMNS[h.trim().toLowerCase()]);
  if (!names.includes('title')) return null;
  // One free copy is one book. Without it, the edition tells books apart, and with nothing but a title, the stores.
  const same = (b) => b.read_url ?? [b.title, b.author, b.publisher, b.published_year, ...(b.author || b.publisher || b.published_year ? [] : [b.buy_urls])].join('|');
  const have = new Map((await db.all('SELECT * FROM books')).map((b) => [same(b), b]));
  const list = []; let added = 0; let replaced = 0; let skipped = 0;
  for (const r of rows) {
    // A column that the file lacks keeps its value.
    const book = Object.fromEntries(names.flatMap((n, i) => {
      const v = String(r[i] ?? '').trim();
      return n ? [[n, (/_urls?$/.test(n) ? addressesIn(v).map((u) => u.href).join('\n').slice(0, 20000) : v.slice(0, 250)) || null]] : [];
    }));
    const old = have.get(same(book));
    if (!book.title || (old && !(replace && old.id))) { skipped++; continue; }
    if (old) { list.push(db.updating('books', old.id, book)); replaced++; } else {
      list.push([`INSERT INTO books (${Object.keys(book)}, created_at, updated_at) VALUES (${Object.keys(book).map(() => '?')}, ?, ?)`, ...Object.values(book), now(), now()]); added++;
    }
    have.set(same(book), {});
  }
  if (list.length) await db.batch(list);
  return { added, replaced, skipped };
}
