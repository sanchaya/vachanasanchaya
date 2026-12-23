import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/** Encrypted, tamper-proof cookie values. */
export function sealer(secret) {
  const key = createHash('sha256').update(secret).digest();
  return {
    seal(value) {
      const iv = randomBytes(12);
      const c = createCipheriv('aes-256-gcm', key, iv);
      const body = Buffer.concat([c.update(JSON.stringify(value)), c.final()]);
      return Buffer.concat([iv, c.getAuthTag(), body]).toString('base64url');
    },
    open(text) {
      try {
        const b = Buffer.from(text, 'base64url');
        const d = createDecipheriv('aes-256-gcm', key, b.subarray(0, 12), { authTagLength: 16 });
        d.setAuthTag(b.subarray(12, 28));
        return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]));
      } catch {
        return null;
      }
    },
  };
}

export const sha256 = (s) => createHash('sha256').update(s).digest('hex');
export const token = () => randomBytes(32).toString('base64url');

export function validSignature(body, signature, secret) {
  const good = createHmac('sha256', secret).update(body).digest();
  const given = Buffer.from(String(signature ?? ''), 'hex');
  return given.length === good.length && timingSafeEqual(good, given);
}

export function parseCookies(header) {
  const out = {};
  for (const part of String(header ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}

/** Fixed-window counters. shortcut: one process only, use a shared store when running several. */
export function rateLimiter() {
  const windows = new Map();
  setInterval(() => { const t = Date.now(); for (const [k, w] of windows) if (w.until < t) windows.delete(k); }, 60000).unref();
  return (key, limit, seconds) => {
    const t = Date.now();
    let w = windows.get(key);
    if (!w || w.until < t) windows.set(key, (w = { n: 0, until: t + seconds * 1000 }));
    return ++w.n <= limit;
  };
}

export const BLOCKED_BOTS = /Amazonbot|Amzn-SearchBot|SemrushBot|AhrefsBot|MJ12bot|DotBot|BLEXBot|PetalBot|CCBot|AspiegelBot|Cliqzbot|Baiduspider|YandexBot|Sogou|GPTBot|ChatGPT-User|OAI-SearchBot/i;

/**
 * Pages per five minutes and address that are not already in memory. People share addresses at schools and offices,
 * search engines may read quickly, and other crawlers have to be slow. The names are only claims, so none is unlimited.
 */
export const crawlLimit = (agent = '') => (/googlebot|google-inspectiontool|bingbot|duckduckbot|applebot/i.test(agent) ? 3000 : /bot|crawl|spider|slurp|python|curl|wget|scrapy|headless/i.test(agent) || !agent ? 300 : 1500);

/** Meanings one address may look up in an hour. A class of students stays below it; a program that copies the glossary does not. */
export const MEANINGS_AN_HOUR = 1200;

export const ROLES = { admin: 1, reviewer: 2, publisher: 3, scholar: 4 };
