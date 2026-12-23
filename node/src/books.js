// Books about the literature: where to read them and where to buy them.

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
