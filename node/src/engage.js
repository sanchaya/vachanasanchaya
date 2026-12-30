// What the public pages, the admin and the scripts share about taking part: the word of the week, credits and the check of a form.
import { html } from './html.js';
import { istDate, squish, wordKey } from './text.js';

const DAY = 864e5;
const START = '2026-12-21'; // the Monday of the first word
export const monday = (date) => { const t = Date.parse(`${date}T00:00:00Z`); return new Date(t - ((new Date(t).getUTCDay() + 6) % 7) * DAY).toISOString().slice(0, 10); };
export const addDays = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);

/**
 * The word of a week: the one planned in the admin, otherwise the next of the site's own list. Null before the first week,
 * for a week to come, and for a site without a list. The list starts again at its end; add new words there, so that past weeks keep theirs.
 */
export async function weeklyWord(site, date = istDate()) {
  const week = monday(date);
  if (week > monday(istDate())) return null;
  const planned = await site.db.get("SELECT word, note, note_en FROM weekly_words WHERE week >= ? AND week <= ? AND word > '' ORDER BY id DESC LIMIT 1", week, addDays(week, 6));
  const list = site.literature.weeklyWords ?? [];
  const n = (Date.parse(week) - Date.parse(START)) / (7 * DAY);
  const row = planned ?? (n >= 0 && list.length ? { word: list[n % list.length] } : null);
  return row && site.corpus.wordId(wordKey(row.word)) >= 0 ? { ...row, word: squish(row.word), week } : null;
}

/** People who agreed to be named, for one vachana. */
export const creditsFor = (db, id) => db.all("SELECT DISTINCT name, affiliation FROM suggestions WHERE vachana_id = ? AND status = 'accepted' AND credit = 1 AND name > ''", id);
/** The source of a meaning that a reader suggested. */
export const READER = 'reader';
export const byline = (p) => [p.name, p.affiliation].filter(Boolean).join(', ');

// ---- Forms that anyone may send

const OLDEST = 24 * 36e5;
/** Hidden fields: a trap that people do not see, and when the form was opened, sealed. */
export const guard = (site) => html`<label class="hp" aria-hidden="true">Leave empty <input name="gotcha" tabindex="-1" autocomplete="off"></label><input type="hidden" name="opened" value="${site.seal({ opened: Date.now() })}">`;
/** 'robot' for one that fell into the trap; a message for a form sent too soon, too late or full of links; null when all is well. */
export function suspicion(site, c, body, free) {
  if (body.gotcha) return 'robot';
  const age = Date.now() - (site.open(String(body.opened ?? ''))?.opened ?? 0);
  if (age < (site.config.formSeconds ?? 3) * 1000 || age > OLDEST) return c.t('ಖಚಿತಪಡಿಸಲು ಮತ್ತೊಮ್ಮೆ "ಕಳುಹಿಸು" ಒತ್ತಿ. ನೀವು ಬರೆದದ್ದು ಇಲ್ಲೇ ಇದೆ.', 'Please press Send once more to confirm. What you wrote is still here.');
  if ((free.join(' ').match(/https?:|www\./gi) ?? []).length > 3) return c.t('ಮೂರಕ್ಕಿಂತ ಹೆಚ್ಚು ಕೊಂಡಿಗಳನ್ನು ಕಳುಹಿಸಲು ಆಗುವುದಿಲ್ಲ.', 'Please send no more than three links.');
  if (!site.allow('sent by everyone', 300, 3600)) return c.t('ಈಗ ತುಂಬಾ ಸಂದೇಶಗಳು ಬರುತ್ತಿವೆ. ಸ್ವಲ್ಪ ಸಮಯ ಬಿಟ್ಟು ಮತ್ತೆ ಕಳುಹಿಸಿ.', 'Too many messages are arriving just now. Please send it again a little later.');
  return null;
}
export const sender = (b) => ({ name: squish(b.name).slice(0, 120) || null, affiliation: squish(b.affiliation).slice(0, 200) || null, email: squish(b.email).slice(0, 200) || null, credit: b.credit === '1' && squish(b.name) ? 1 : 0 });
/** Who is writing. `use` says when the name would be shown. */
export const senderFields = (c, b, use) => html`<div class="filters"><label class="field"><span>${c.t('ಹೆಸರು (ಬೇಕಿದ್ದರೆ)', 'Name (optional)')}</span><input name="name" maxlength="120" autocomplete="name" value="${b.name ?? c.user?.name}"></label>
  <label class="field"><span>${c.t('ಸಂಸ್ಥೆ ಅಥವಾ ಊರು (ಬೇಕಿದ್ದರೆ)', 'Institution or place (optional)')}</span><input name="affiliation" maxlength="200" autocomplete="organization" value="${b.affiliation}"></label>
  <label class="field"><span>${c.t('ಇಮೇಲ್ (ಬೇಕಿದ್ದರೆ)', 'Email (optional)')}</span><input type="email" name="email" maxlength="200" autocomplete="email" value="${b.email ?? c.user?.email}"></label></div>
  <label class="check"><input type="checkbox" name="credit" value="1"${b.credit === '1' ? html` checked` : ''}> <span>${use}</span></label>
  <p class="hint quiet">${c.t('ಇಮೇಲ್ ಪರಿಶೀಲಕರಿಗೆ ಮಾತ್ರ ಕಾಣುತ್ತದೆ. ಪ್ರಶ್ನೆ ಇದ್ದರೆ ಕೇಳಲು ಮಾತ್ರ ಬಳಸುತ್ತೇವೆ.', 'Only reviewers see your email. We use it only if we have a question about this.')}</p>`;

export const listIds = (s) => [...new Set(String(s ?? '').split(/[^\d]+/).filter(Boolean).map(Number).filter((n) => Number.isSafeInteger(n) && n > 0))].slice(0, 60);

/** Marks the women whom the site's settings name, once. After that the administrators decide. An empty database is left for later. */
export async function markWomen(db, names = []) {
  if (!names.length || await db.value("SELECT value FROM meta WHERE name = 'women'")) return;
  const them = (await db.all('SELECT id, name FROM vachanakaaras')).filter((p) => names.includes(p.name?.trim()));
  if (them.length) await db.batch([...them.map((p) => db.updating('vachanakaaras', p.id, { sex: 0 })), ["DELETE FROM meta WHERE name = 'women'"], ['INSERT INTO meta (name, value) VALUES (?, ?)', 'women', them.length]]);
}

/** Rows that come with the site are entered once each. After that they belong to the administrators. meta counts the ones entered. */
export async function seed(db, table, rows = [], key = table) {
  const done = await db.value('SELECT value FROM meta WHERE name = ?', key);
  if (rows.length <= (done ?? 0)) return;
  // Only one copy of the app gets to change the count, and that one enters the rows.
  if (done === undefined) { try { await db.run('INSERT INTO meta (name, value) VALUES (?, ?)', key, rows.length); } catch { return; } }
  else if (!(await db.run('UPDATE meta SET value = ? WHERE name = ? AND value = ?', rows.length, key, done)).changes) return;
  for (const r of rows.slice(done ?? 0)) await db.insert(table, r);
}
