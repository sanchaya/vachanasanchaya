// Load test: reading, searching, research and editors saving, all at once.
//   node bench/load.js COPY_OF_DATABASE http://127.0.0.1:3001 [seconds per step] [requests per second,...]
// Work on a copy: it adds an administrator and edits texts. Start the server on that same copy, with SITE_URL set to the address above.
import http from 'node:http';
import { openDb } from '../src/db.js';
import { hashPassword } from '../src/routes/account.js';
import { vachanaPath, vachanakaaraPath } from '../src/text.js';

const [file, base, seconds = 20, rates = '6,60,300,max'] = process.argv.slice(2);
if (!file || !base) throw new Error('Usage: node bench/load.js COPY_OF_DATABASE http://127.0.0.1:3001 [seconds] [rates]');
const db = await openDb(file);
const vachanas = await db.all("SELECT id, vachana FROM vachanas WHERE vachana > ''");
const poets = await db.all('SELECT id, name FROM vachanakaaras');
const words = [...new Set(vachanas.slice(0, 4000).flatMap((v) => v.vachana.split(/[^\u0c80-\u0cff]+/).filter((w) => w.length > 2)))];
const email = 'load-test@example.org';
if (!await db.get('SELECT id FROM users WHERE email = ?', email)) await db.insert('users', { name: 'Load test', email, role_id: 1, status: 'active', encrypted_password: await hashPassword('load test password') });
await db.close();

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const word = () => encodeURIComponent(pick(words));
// Share of visits, kind, address. Addresses are spread over the whole collection so that few answers come from the cache.
const MIX = [
  [62, 'vachana page', () => vachanaPath(pick(vachanas))],
  [8, 'vachanakara page', () => vachanakaaraPath(pick(poets))],
  [5, 'home and lists', () => pick(['/', '/en', '/vachanakaaras', `/word_lists?page=${1 + Math.floor(Math.random() * 50)}`, `/glossaries?page=${1 + Math.floor(Math.random() * 50)}`])],
  [12, 'search', () => `/vachanas?vachana=${word()}${pick(['', '', '&search_type=like_search'])}`],
  [5, 'word page', () => `/researches/${word()}`],
  [5, 'research: lines and neighbours', () => `/vachanas?vachana=${word()}&view=${pick(['kwic', 'near', 'spread'])}`],
  [3, 'research: compare and phrases', () => pick([`/compare?a=${pick(poets).id}&b=${pick(poets).id}`, `/ngram?words=${word()},${word()}`, `/phrases?n=${pick([2, 3, 4])}&page=${pick([1, 2, 3])}`])],
];
const agent = new http.Agent({ keepAlive: true, maxSockets: 256 });
const { hostname, port, host, origin } = new URL(base);
function send(path, { method = 'GET', headers = {}, body } = {}) {
  return new Promise((resolve) => {
    const from = performance.now();
    // Each visit comes from another address, as the limits per visitor are not what is measured.
    const ip = `10.${Math.random() * 255 | 0}.${Math.random() * 255 | 0}.${Math.random() * 255 | 0}`;
    const req = http.request({ hostname, port, path: encodeURI(decodeURI(path)), method, agent, headers: { host, 'user-agent': 'Mozilla/5.0', 'accept-encoding': body || headers.cookie ? 'identity' : 'gzip, br', 'x-forwarded-for': ip, ...headers, ...(body && { 'content-length': Buffer.byteLength(body) }) } }, (res) => {
      const parts = [];
      res.on('data', (d) => parts.push(d)).on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(parts), ms: performance.now() - from }));
    });
    req.on('error', () => resolve({ status: 0, ms: performance.now() - from, body: '' }));
    req.end(body);
  });
}
const form = (path, fields, cookie) => send(path, { method: 'POST', body: new URLSearchParams(fields).toString(), headers: { 'content-type': 'application/x-www-form-urlencoded', origin, 'sec-fetch-site': 'same-origin', ...(cookie && { cookie }) } });
const signedIn = await form('/users/sign_in', { email, password: 'load test password' });
const cookie = String(signedIn.headers['set-cookie']).match(/session=[^;]+/)?.[0];
if (!cookie) throw new Error(`Could not sign in: ${signedIn.status}. Is the server running on ${file}?`);

const unescape = (s) => s.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&#39;', "'").replaceAll('&amp;', '&');
/** Opens a vachana in the editor, adds a mark at the end, and saves it. */
async function edit(result) {
  const { id } = pick(vachanas);
  const page = await send(`/en/admin/vachanas/${id}/edit`, { headers: { cookie } });
  const fields = {};
  const text = String(page.body);
  const inner = text.slice(text.indexOf(`action="/en/admin/vachanas/${id}"`));
  for (const [, tag] of inner.slice(0, inner.indexOf('</form>')).matchAll(/<input ([^>]*)>/g)) { const n = tag.match(/name="([^"]*)"/)?.[1]; if (n && !/type="checkbox"/.test(tag)) fields[n] = unescape(tag.match(/value="([^"]*)"/)?.[1] ?? ''); }
  for (const [, n, rest] of inner.slice(0, inner.indexOf('</form>')).matchAll(/<textarea name="([^"]*)"[^>]*>\n?([^<]*)/g)) fields[n] = unescape(rest);
  for (const [, n, rest] of inner.slice(0, inner.indexOf('</form>')).matchAll(/<select name="([^"]*)"[^>]*>(.*?)<\/select>/gs)) fields[n] = rest.match(/value="([^"]*)" selected/)?.[1] ?? '';
  const saved = await form(`/en/admin/vachanas/${id}`, { ...fields, vachana: `${fields.vachana} .` }, cookie);
  result('admin: open the editor', page);
  result('admin: save a vachana', saved, 303);
}

const at = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
const table = [];
for (const rate of rates.split(',')) {
  const kinds = new Map(); let failed = 0; let done = 0; let bytes = 0; const failures = new Map();
  const result = (kind, r, expected = 200) => {
    done++; bytes += r.body.length;
    if (r.status !== expected) { failed++; failures.set(`${kind} ${r.status}`, (failures.get(`${kind} ${r.status}`) ?? 0) + 1); }
    if (!kinds.has(kind)) kinds.set(kind, []);
    kinds.get(kind).push(r.ms);
  };
  const visit = async () => { let n = Math.random() * 100; const [, kind, path] = MIX.find(([share]) => (n -= share) < 0); result(kind, await send(path())); };
  const started = performance.now(); const until = started + seconds * 1000;
  const work = [];
  const editor = setInterval(() => work.push(edit(result)), 1000 / (process.env.SAVES ?? 1));
  if (rate === 'max') await Promise.all(Array.from({ length: 32 }, async () => { while (performance.now() < until) await visit(); }));
  else for (let i = 0; performance.now() < until; i++) {
    // Visits arrive on the clock whether or not the last one was answered, as they do on a real site.
    const due = started + i * 1000 / rate;
    if (due > performance.now()) await new Promise((r) => setTimeout(r, due - performance.now()));
    work.push(visit());
  }
  clearInterval(editor);
  await Promise.all(work);
  const took = (performance.now() - started) / 1000;
  const row = (kind, list) => { const s = list.toSorted((a, b) => a - b); return { step: rate, kind, requests: s.length, p50: +at(s, 0.5).toFixed(1), p95: +at(s, 0.95).toFixed(1), p99: +at(s, 0.99).toFixed(1), max: +s.at(-1).toFixed(0) }; };
  table.push({ ...row('everything', [...kinds.values()].flat()), 'per second': +(done / took).toFixed(0), failed, 'KB each': +(bytes / done / 1024).toFixed(1) });
  if (failures.size) console.log(Object.fromEntries(failures));
  for (const [kind, list] of [...kinds].sort()) table.push(row(kind, list));
}
console.table(table);
process.exit(0);
