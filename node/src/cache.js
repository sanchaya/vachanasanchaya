import { brotliCompressSync, constants, gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';

const MAX_BYTES = 128 * 1024 * 1024;

export const compress = (body, encoding, quality) => (encoding === 'br'
  ? brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: quality, [constants.BROTLI_PARAM_SIZE_HINT]: body.length } })
  : encoding === 'gzip' ? gzipSync(body, { level: 6 }) : body);
export const pickEncoding = (accept) => (/\bbr\b/.test(accept ?? '') ? 'br' : /\bgzip\b/.test(accept ?? '') ? 'gzip' : '');

/** Finished pages for visitors who are not signed in, compressed once. Least recently used pages leave first. */
export function pageCache() {
  const pages = new Map();
  let bytes = 0;
  const drop = (k) => { bytes -= pages.get(k).size; pages.delete(k); };
  return {
    get(key) {
      const p = pages.get(key);
      if (p) { pages.delete(key); pages.set(key, p); }
      return p;
    },
    set(key, body, type) {
      const plain = Buffer.from(body);
      const page = { type, etag: `"${createHash('sha1').update(plain).digest('base64url')}"`, '': plain, br: compress(plain, 'br', 5) };
      page.size = plain.length + page.br.length + key.length + 200;
      if (pages.has(key)) drop(key);
      pages.set(key, page);
      bytes += page.size;
      while (bytes > MAX_BYTES) drop(pages.keys().next().value);
      return page;
    },
    clear() { pages.clear(); bytes = 0; },
    get bytes() { return bytes; },
    get count() { return pages.size; },
  };
}
