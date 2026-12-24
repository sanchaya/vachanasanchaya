import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import bcrypt from 'bcryptjs';
import { buildApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { loadSite } from '../src/sites.js';

const TEXTS = [
  [1, 'ಕಾಯಕವೇ ಕೈಲಾಸ\nಕಾಯಕ ಮಾಡುವ ಭಕ್ತನ ತೋರಾ\nಕೂಡಲಸಂಗಮದೇವಾ.', 1],
  [2, 'ಉಳ್ಳವರು ಶಿವಾಲಯವ ಮಾಡುವರು\nನಾನೇನ ಮಾಡುವೆ ಬಡವನಯ್ಯಾ\nಕೂಡಲಸಂಗಮದೇವಾ.', 1],
  [3, 'ಭಕ್ತಿ ಎಂಬ ಪೃಥ್ವಿಯ ಮೇಲೆ\nಭಕ್ತನ ತೋರಾ ಗುಹೇಶ್ವರಾ.', 2],
  [4, 'ಕಾಯಕ ಸತ್ಯ ಶುದ್ಧ\nಭಕ್ತನ ತೋರಾ ಗುಹೇಶ್ವರಾ.', 2],
  [5, '', 2],
];
export const PEOPLE = { admin: 1, reviewer: 2, publisher: 3, scholar: 4 };
const HASH = await bcrypt.hash('a good password', 4);

/** The app on a small, made-up collection. TEST_DATABASE may name an empty mysql:// database that is wiped each time. */
export async function start({ site = 'vachana', ...config } = {}) {
  const server = process.env.TEST_DATABASE;
  // Everything in it is deleted, so a mistyped address must not reach a real site.
  if (server && !/\/[^/]*test[^/]*$/.test(server)) throw new Error('TEST_DATABASE must name a database with "test" in its name.');
  const dir = server ? null : mkdtempSync(join(tmpdir(), 'vachana-'));
  const db = await openDb(server ?? join(dir, 'test.sqlite3'));
  if (server) for (const t of ['vachanas', 'vachanakaaras', 'glossaries', 'users', 'user_vachanakaaras', 'review_vachanas', 'review_comments', 'old_vachanas', 'annotations', 'activities', 'user_feedbacks', 'donations', 'donation_reminders', 'word_lists', 'daily_vachanas', 'static_pages', 'reference_books', 'books', 'suggestions', 'word_meanings', 'reading_lists', 'removal_requests', 'weekly_words', 'voices', 'citing_works', 'theses', 'name_answers', 'meta']) await db.run(`DELETE FROM ${t}`);
  await db.insert('vachanakaaras', { id: 1, name: 'ಬಸವಣ್ಣ', ankitha_naama: 'ಕೂಡಲಸಂಗಮದೇವ', time_period: '1160' });
  await db.insert('vachanakaaras', { id: 2, name: 'ಅಲ್ಲಮಪ್ರಭು', ankitha_naama: 'ಗುಹೇಶ್ವರ' });
  for (const [id, vachana, poet] of TEXTS) await db.insert('vachanas', { id, vachana, vachanaid: id, vachanakaara_id: poet, vachana_first_letter: vachana[0] ?? null });
  await db.insert('glossaries', { word: 'ಕಾಯಕ', meanings: 'ದುಡಿಮೆ' });
  for (const [name, id] of Object.entries(PEOPLE)) await db.insert('users', { id, name, email: `${name}@example.org`, role_id: id, status: 'active', encrypted_password: HASH });
  await db.insert('user_vachanakaaras', { user_id: PEOPLE.reviewer, vachanakaara_id: 1 });
  const mail = [];
  const app = await buildApp({ db, literature: await loadSite(site), mailer: { sendMail: async (m) => { mail.push(m); } },
    config: { secret: 'x'.repeat(40), siteUrl: 'https://example.org', trustProxy: 'loopback', mailFrom: 'a@example.org', recountAfter: 1, analyticsId: '', formSeconds: 0, ...config } });
  const cookies = {};
  let visitor = 0;
  /** ask('/path', { as: 'admin', form: {…}, json: {…}, headers }) */
  async function ask(url, { as, form, json, headers = {}, method } = {}) {
    if (as && !cookies[as]) {
      const r = await ask('/users/sign_in', { form: { email: `${as}@example.org`, password: 'a good password' } });
      cookies[as] = [r.headers['set-cookie']].flat().find((c) => c.startsWith('session=')).split(';')[0];
    }
    const body = form ? new URLSearchParams(Object.entries(form).flatMap(([k, v]) => (Array.isArray(v) ? v.map((x) => [k, x]) : [[k, v]]))).toString() : json && JSON.stringify(json);
    return app.inject({ url: encodeURI(decodeURI(url)), method: method ?? (body ? 'POST' : 'GET'), payload: body, headers: {
      host: 'example.org', 'user-agent': 'Mozilla/5.0', 'x-forwarded-for': `10.0.0.${visitor++ % 250}`, ...(as && { cookie: cookies[as] }),
      ...(body && { 'sec-fetch-site': 'same-origin', 'content-type': form ? 'application/x-www-form-urlencoded' : 'application/json' }), ...headers } });
  }
  return { app, db, ask, mail, async stop() { await app.close(); await db.close(); if (dir) rmSync(dir, { recursive: true }); } };
}
/** The value of a hidden field, to send a form as a browser would. */
export const seen = (r) => r.body.match(/name="seen" value="(\w+)"/)[1];
export const eventually = async (check) => { for (let i = 0; i < 100; i++) { if (await check()) return true; await new Promise((r) => setTimeout(r, 30)); } return false; };
