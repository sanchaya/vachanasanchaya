import { BOOK_COLUMNS, importBooks, addressesIn } from '../books.js';
import { Readable } from 'node:stream';
import yazl from 'yazl';
import { ROLES } from '../security.js';
import { conflict, seenHash, sideBySide } from '../edit.js';
import { html, icon } from '../html.js';
import { isKannada, now, squish, wordKey } from '../text.js';
import { layout } from '../views/layout.js';
import { VACHANAS, bars, csv, download, empty, firstLine, pageNumber, pager, poetOptions, segmented, select, shorten, sideMenu, vachanaPath, vachanakaaraPath, verse } from '../views/ui.js';
import { ENGAGE_ENTITIES, ENGAGE_NAV, suggestionRoutes } from './engage-admin.js';
import { MIN_PASSWORD, cleanEmail, hashPassword, passwordProblem, resetLink } from './account.js';

const ADMIN = [ROLES.admin];
const PER = 50;
const like = (q) => `%${q.replace(/[!%_]/g, '!$&')}%`;

const ENTITIES = {
  vachanas: {
    type: 'Vachana', name: ['ವಚನಗಳು', 'Vachanas'], one: ['ವಚನ', 'Vachana'], texts: true,
    fields: [
      { name: 'vachana', label: ['ವಚನ', 'Vachana'], kind: 'verse', required: true },
      { name: 'vachanakaara_id', label: ['ವಚನಕಾರ', 'Vachanakara'], kind: 'poet', required: true },
      { name: 'vachanaid', label: ['ವಚನ ಸಂಖ್ಯೆ', 'Vachana number'], kind: 'number' },
      { name: 'name', label: ['ಶೀರ್ಷಿಕೆ', 'Title'] },
      { name: 'meaning', label: ['ಅರ್ಥ', 'Meaning'], kind: 'area' },
      { name: 'book_id', label: ['ಕೃತಿ (ದೀರ್ಘ ಕೃತಿಗಳಿಗೆ)', 'Work (for longer works)'], kind: 'book', extra: true },
      { name: 'section', label: ['ಅಧ್ಯಾಯ', 'Chapter'], extra: true },
      { name: 'position', label: ['ಕೃತಿಯಲ್ಲಿ ಸ್ಥಾನ', 'Place in the work'], kind: 'number', extra: true },
    ],
    list: 'SELECT x.id, x.vachana AS title, p.name AS note, x.vachanaid AS number FROM vachanas x LEFT JOIN vachanakaaras p ON p.id = x.vachanakaara_id',
    find: ['x.vachana', 'p.name'], filter: 'vachanakaara_id', page: vachanaPath,
  },
  vachanakaaras: {
    type: 'Vachanakaara', name: ['ವಚನಕಾರರು', 'Vachanakaras'], one: ['ವಚನಕಾರ', 'Vachanakara'], texts: true,
    fields: [
      { name: 'name', label: ['ಹೆಸರು', 'Name'], required: true }, { name: 'ankitha_naama', label: ['ಅಂಕಿತನಾಮ', 'Signature name'] },
      { name: 'time_period', label: ['ಕಾಲ (ಉದಾ: ೧೧೬೦ ಅಥವಾ ೧೨ನೇ ಶತಮಾನ)', 'Period (for example 1160 or 12th century)'] }, { name: 'birth_place', label: ['ಊರು', 'Birth place'] },
      { name: 'parents', label: ['ತಂದೆ ತಾಯಿ', 'Parents'] }, { name: 'spouse', label: ['ಸಂಗಾತಿ', 'Spouse'] },
      { name: 'sex', label: ['ಲಿಂಗ', 'Woman or man'], kind: 'choice', options: [['', 'ದಾಖಲಾಗಿಲ್ಲ', 'Not recorded'], ['0', 'ಹೆಣ್ಣು', 'Woman'], ['1', 'ಗಂಡು', 'Man']] },
      { name: 'reference_book_id', label: ['ಆಧಾರ ಗ್ರಂಥ', 'Source book'], kind: 'book' }, { name: 'information', label: ['ಪರಿಚಯ', 'Introduction'], kind: 'area' },
    ],
    list: 'SELECT x.id, x.name AS title, x.ankitha_naama AS note, (SELECT COUNT(*) FROM vachanas v WHERE v.vachanakaara_id = x.id) AS number FROM vachanakaaras x',
    find: ['x.name', 'x.ankitha_naama'], page: vachanakaaraPath,
    inUse: (db, id) => db.value('SELECT COUNT(*) FROM vachanas WHERE vachanakaara_id = ?', id), inUseText: ['ವಚನಕಾರರ ಹೆಸರಿನಲ್ಲಿ ವಚನಗಳಿವೆ. ಮೊದಲು ಅವನ್ನು ಬೇರೆಯವರಿಗೆ ವರ್ಗಾಯಿಸಿ.', 'This vachanakara still has vachanas. Move them to someone else first.'],
  },
  glossaries: {
    type: 'Glossary', name: ['ಪದಕೋಶ', 'Glossary'], one: ['ಪದ', 'Word'],
    fields: [{ name: 'word', label: ['ಪದ', 'Word'], required: true }, { name: 'meanings', label: ['ಅರ್ಥ', 'Meaning'], kind: 'area', required: true }],
    list: 'SELECT x.id, x.word AS title, x.meanings AS note, NULL AS number FROM glossaries x', find: ['x.word', 'x.meanings'],
    page: (g) => `/glossaries?q=${encodeURIComponent(g.word ?? '')}`,
  },
  reference_books: {
    type: 'ReferenceBook', name: ['ಆಧಾರ ಗ್ರಂಥಗಳು', 'Sources and works'], one: ['ಗ್ರಂಥ', 'Book'],
    fields: [{ name: 'book_name', label: ['ಪುಸ್ತಕ', 'Book'], required: true }, { name: 'book_volume', label: ['ಸಂಪುಟ', 'Volume'] }, { name: 'author', label: ['ಲೇಖಕ', 'Author'] }, { name: 'publisher', label: ['ಪ್ರಕಾಶಕರು', 'Publisher'] }, { name: 'published_year', label: ['ವರ್ಷ', 'Year'] }, { name: 'isbn', label: ['ಐಎಸ್‌ಬಿಎನ್', 'ISBN'] }, { name: 'language', label: ['ಭಾಷೆ', 'Language'] }, { name: 'reference_type', label: ['ವಿಧ', 'Kind'] }],
    list: 'SELECT x.id, x.book_name AS title, x.author AS note, NULL AS number FROM reference_books x', find: ['x.book_name', 'x.author'], page: () => '/reference_books',
    inUse: async (db, id) => await db.value('SELECT COUNT(*) FROM vachanakaaras WHERE reference_book_id = ?', id) + await db.value('SELECT COUNT(*) FROM vachanas WHERE book_id = ?', id), inUseText: ['ಈ ಗ್ರಂಥವನ್ನು ವಚನ ಅಥವಾ ವಚನಕಾರರ ದಾಖಲೆಗಳು ಬಳಸುತ್ತಿವೆ.', 'Vachanas or vachanakaras still refer to this book.'],
  },
  books: {
    type: 'Book', name: ['ಪುಸ್ತಕಗಳು', 'Books to read and buy'], one: ['ಪುಸ್ತಕ', 'Book'],
    fields: [{ name: 'title', label: ['ಶೀರ್ಷಿಕೆ', 'Title'], required: true }, { name: 'category', label: ['ವರ್ಗ', 'Category'], kind: 'pick', choices: (c) => bookKinds(c) }, { name: 'hidden', label: ['ಪುಸ್ತಕಗಳ ಪುಟದಲ್ಲಿ', 'On the books page'], kind: 'pick', choices: (c) => [['', c.t('ಕಾಣಿಸು', 'Shown')], [1, c.t('ಮರೆಮಾಡು', 'Hidden')]] },
      { name: 'author', label: ['ಲೇಖಕ', 'Author'] }, { name: 'publisher', label: ['ಪ್ರಕಾಶಕರು', 'Publisher'] }, { name: 'published_year', label: ['ವರ್ಷ', 'Year'] }, { name: 'language', label: ['ಭಾಷೆ', 'Language'] }, { name: 'isbn', label: ['ಐಎಸ್‌ಬಿಎನ್', 'ISBN'] },
      { name: 'read_url', label: ['ಉಚಿತವಾಗಿ ಓದುವ ವಿಳಾಸ', 'Address to read it for free'], kind: 'url' }, { name: 'cover_url', label: ['ಮುಖಪುಟದ ಚಿತ್ರದ ವಿಳಾಸ (ಅಮೆಜಾನ್ ಚಿತ್ರ ಬೇಡ; ಆರ್ಕೈವ್ ಪುಸ್ತಕಕ್ಕೆ ಖಾಲಿ ಬಿಡಿ)', 'Address of the cover picture (not one from Amazon; leave empty for a book at the Internet Archive)'], kind: 'url' },
      { name: 'buy_urls', label: ['ಅಂಗಡಿಗಳ ವಿಳಾಸಗಳು, ಸಾಲಿಗೊಂದು (ಅಮೆಜಾನ್ ಟ್ಯಾಗ್ ತಾನಾಗಿ ಸೇರುತ್ತದೆ)', 'Addresses of stores, one per line (the Amazon tag is added by itself)'], kind: 'urls' }],
    list: 'SELECT x.id, x.title, x.author AS note, NULL AS number, x.category, x.hidden FROM books x', find: ['x.title', 'x.author'], page: () => '/books',
  },
  ...ENGAGE_ENTITIES,
};
const bookKinds = (c) => [['', c.t('ವರ್ಗವಿಲ್ಲ', 'No category')], ...Object.entries(c.site.literature.bookCategories ?? {}).map(([v, names]) => [v, c.t(...names)])];
const PAGES = [['about', 'ನಮ್ಮ ಬಗ್ಗೆ', 'About', '/about_us'], ['help', 'ಸಹಾಯ', 'Help', '/help'], ['terms', 'ಬಳಕೆಯ ನಿಯಮಗಳು', 'Terms of use', '/terms']];
const PAGE_FIELDS = ['title', 'body'];
const BROKEN = ['õ', 'ø', 'À', 'Õ', 'ý', '\ufffd'];

/** Rows of a CSV file with quoted fields. */
export function parseCsv(text) {
  const rows = [[]];
  let field = ''; let quoted = false;
  const s = text.replace(/^\ufeff/, '');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quoted) { if (ch !== '"') field += ch; else if (s[i + 1] === '"') { field += '"'; i++; } else quoted = false; }
    else if (ch === '"' && field === '') quoted = true;
    else if (ch === ',') { rows.at(-1).push(field); field = ''; }
    else if (ch === '\n') { rows.at(-1).push(field.replace(/\r$/, '')); field = ''; rows.push([]); }
    else field += ch;
  }
  rows.at(-1).push(field.replace(/\r$/, ''));
  return rows.filter((r) => r.some((x) => x.trim()));
}

export default async function adminRoutes(app, site) {
  const { db } = site;
  const only = { preHandler: app.only(...ADMIN) };
  const managers = { preHandler: app.only(ROLES.admin, ROLES.publisher) };
  const back = (c, reply, path, kn, en, kind) => reply.flash(c.t(kn, en), kind).go(path);

  const NAV = [
    ['/admin_panel', 'ಅವಲೋಕನ', 'Overview', 'home'], ['/admin/vachanas', 'ವಚನಗಳು', 'Vachanas', 'book'], ['/admin/vachanakaaras', 'ವಚನಕಾರರು', 'Vachanakaras', 'people'],
    ['/admin/glossaries', 'ಪದಕೋಶ', 'Glossary', 'text'], ['/admin/reference_books', 'ಆಧಾರ ಗ್ರಂಥಗಳು', 'Sources and works', 'list'], ['/admin/books', 'ಪುಸ್ತಕಗಳು', 'Books', 'book'], ['/admin/review', 'ಪ್ರಕಟಣೆ', 'Publishing', 'check'],
    ...ENGAGE_NAV, ['/admin/feedbacks', 'ಓದುಗರ ಸಂದೇಶಗಳು', 'Reader reports', 'note'], ['/admin/annotations', 'ಸಾರ್ವಜನಿಕ ಟಿಪ್ಪಣಿಗಳು', 'Public notes', 'edit'], ['/admin/quality', 'ದತ್ತಾಂಶದ ಗುಣಮಟ್ಟ', 'Data quality', 'shield'],
    ['/admin/users', 'ಬಳಕೆದಾರರು', 'People', 'person'], ['/admin/searches', 'ಹುಡುಕಾಟಗಳು', 'Searches', 'search'], ['/admin/pages', 'ಪುಟಗಳು', 'Pages', 'globe'],
    ['/admin/activities', 'ಚಟುವಟಿಕೆ', 'Activity', 'clock'], ['/admin/donation_reminders', 'ಕೊಡುಗೆಯ ನೆನಪುಗಳು', 'Donation reminders', 'heart'], ['/admin/exports', 'ಡೌನ್‌ಲೋಡ್', 'Downloads', 'download'],
  ];
  const page = (c, active, title, body) => layout(c, { title, noindex: true, wide: true, body: html`<div class="admin">${sideMenu(c, c.t('ನಿರ್ವಹಣೆ', 'Admin'), NAV.filter(([p]) => c.isAdmin || p === '/admin/users' || p === '/admin/suggestions'), active)}<div class="admin-main">${body}</div></div>` });
  const table = (heads, rows) => html`<div class="scroll"><table class="data"><thead><tr>${heads.map((h) => html`<th scope="col">${h}</th>`)}</tr></thead><tbody>${rows}</tbody></table></div>`;
  const post = (c, action, label, { confirm, plain = true, danger } = {}) => html`<form method="post" action="${c.href(action)}" class="inline"${confirm ? html` data-confirm="${confirm}"` : ''}><button class="button ${plain ? 'button-plain' : ''} ${danger ? 'button-danger' : ''}">${label}</button></form>`;
  const head = (title, ...tools) => html`<div class="results-head"><h1>${title}</h1><div class="actions">${tools}</div></div>`;

  // ---- Overview

  const ACTIONS = {
    create: ['ಸೇರಿಸಿದರು', 'added'], update: ['ತಿದ್ದಿದರು', 'edited'], delete: ['ಅಳಿಸಿದರು', 'deleted'], destroy: ['ಅಳಿಸಿದರು', 'deleted'], publish: ['ಪ್ರಕಟಿಸಿದರು', 'published'], publish_all: ['ಎಲ್ಲವನ್ನೂ ಪ್ರಕಟಿಸಿದರು', 'published all'],
    import: ['ಕಡತದಿಂದ ಸೇರಿಸಿದರು', 'imported'], ask: ['ಖಾತೆ ಕೇಳಿದರು', 'asked for an account'], approve: ['ಒಪ್ಪಿದರು', 'approved'], restore: ['ಹಿಂದಿನ ಆವೃತ್ತಿಗೆ ಮರಳಿಸಿದರು', 'restored'],
  };
  const TYPES = { ReviewVachana: ['ಪರಿಶೀಲನೆ', 'review'], OldVachana: ['ಹಳೆಯ ಆವೃತ್ತಿ', 'earlier version'], User: ['ಬಳಕೆದಾರ', 'person'], Annotation: ['ಟಿಪ್ಪಣಿ', 'note'], StaticPage: ['ಪುಟ', 'page'], UserFeedback: ['ಸಂದೇಶ', 'report'], Suggestion: ['ಸೂಚಿಸಿದ ತಿದ್ದುಪಡಿ', 'suggested correction'], ...Object.fromEntries(Object.values(ENTITIES).map((e) => [e.type, [e.one[0], e.one[1].toLowerCase()]])) };
  const LINKS = { Vachana: (id) => `/admin/vachanas/${id}/edit`, Vachanakaara: (id) => `/admin/vachanakaaras/${id}/edit`, Glossary: (id) => `/admin/glossaries/${id}/edit`, ReferenceBook: (id) => `/admin/reference_books/${id}/edit`, Book: (id) => `/admin/books/${id}/edit`, User: (id) => `/admin/users/${id}`, Suggestion: (id) => `/admin/suggestions/${id}`, ...Object.fromEntries(Object.entries(ENGAGE_ENTITIES).map(([key, e]) => [e.type, (id) => `/admin/${key}/${id}/edit`])) };
  const activity = (c, rows) => html`<ul class="log">${rows.map((a) => {
    const what = a.key?.split('.').at(-1);
    const type = TYPES[a.trackable_type] ? c.t(...TYPES[a.trackable_type]) : a.trackable_type;
    const thing = LINKS[a.trackable_type] && a.trackable_id && !/delete|destroy/.test(what) ? html`<a href="${c.href(LINKS[a.trackable_type](a.trackable_id))}">${type} ${a.trackable_id}</a>` : html`${type} ${a.trackable_id ?? ''}`;
    return html`<li><span>${a.who ?? c.t('ಯಾರೋ', 'Someone')} ${c.en ? html`${ACTIONS[what]?.[1] ?? what} ${thing}` : html`${thing} ${ACTIONS[what]?.[0] ?? what}`}</span><time class="quiet">${c.date(a.created_at)}</time></li>`;
  })}</ul>`;
  const recent = (limit, offset = 0, where = '', ...args) => db.all(`SELECT a.*, u.name AS who FROM activities a LEFT JOIN users u ON u.id = a.owner_id ${where} ORDER BY a.id DESC LIMIT ? OFFSET ?`, ...args, limit, offset);
  app.get('/admin_panel', only, async (req, reply) => {
    const { c } = req;
    const count = (sql) => db.value(sql);
    const waiting = [
      [await count('SELECT COUNT(*) FROM review_vachanas WHERE published IS NULL'), 'ಪ್ರಕಟಿಸಬೇಕಾದ ಪರಿಶೀಲನೆಗಳು', 'Reviews to publish', '/admin/review'],
      [await count("SELECT COUNT(*) FROM suggestions WHERE status = 'pending'"), 'ಸೂಚಿಸಿದ ತಿದ್ದುಪಡಿಗಳು', 'Suggested corrections', '/admin/suggestions'],
      [await count("SELECT COUNT(*) FROM word_meanings WHERE status = 'pending'"), 'ಸೂಚಿಸಿದ ಅರ್ಥಗಳು', 'Suggested meanings', '/admin/word_meanings'],
      [await count("SELECT COUNT(*) FROM removal_requests WHERE status = 'pending'"), 'ತೆಗೆದುಹಾಕಲು ಮನವಿಗಳು', 'Requests for removal', '/admin/removal_requests'],
      [await count("SELECT COUNT(*) FROM reading_lists WHERE status = 'pending'"), 'ಒಪ್ಪಬೇಕಾದ ಓದುವ ಪಟ್ಟಿಗಳು', 'Reading lists to approve', '/admin/reading_lists'],
      [await count("SELECT COUNT(*) FROM user_feedbacks WHERE status = 'pending'"), 'ಓದುಗರ ಸಂದೇಶಗಳು', 'Reader reports', '/admin/feedbacks'],
      [await count("SELECT COUNT(*) FROM users WHERE status = 'pending'"), 'ಖಾತೆ ಕೇಳಿದವರು', 'Requests for an account', '/admin/users?show=pending'],
      [await count("SELECT COUNT(*) FROM annotations WHERE visibility = 'public' AND status = 'pending'"), 'ಒಪ್ಪಬೇಕಾದ ಟಿಪ್ಪಣಿಗಳು', 'Notes to approve', '/admin/annotations'],
    ];
    const { size } = site.corpus;
    return reply.page(page(c, '/admin_panel', c.t('ಅವಲೋಕನ', 'Overview'), html`${head(c.t('ಅವಲೋಕನ', 'Overview'), html`<a class="button" href="${c.href('/admin/vachanas/new')}">${icon('plus')}${c.t('ಹೊಸ ವಚನ', 'New vachana')}</a>`)}
      <section><h2>${c.t('ನಿಮಗಾಗಿ ಕಾಯುತ್ತಿವೆ', 'Waiting for you')}</h2><ul class="group">${waiting.map(([n, kn, en, href]) => html`<li><a href="${c.href(href)}"><span>${c.t(kn, en)}</span><span class="${n ? 'badge' : 'quiet'}">${c.n(n)}</span>${icon('chevron')}</a></li>`)}</ul></section>
      <section><h2>${c.t('ಸಂಗ್ರಹ', 'The collection')}</h2><dl class="figures"><div><dt>${c.t('ವಚನಗಳು', 'Vachanas')}</dt><dd>${c.n(size.docs)}</dd></div><div><dt>${c.t('ವಚನಕಾರರು', 'Vachanakaras')}</dt><dd>${c.n(size.poets)}</dd></div><div><dt>${c.t('ಪದಗಳು', 'Words')}</dt><dd>${c.n(size.tokens)}</dd></div><div><dt>${c.t('ಪದಕೋಶದ ಪದಗಳು', 'Glossary words')}</dt><dd>${c.n(await count('SELECT COUNT(*) FROM glossaries'))}</dd></div></dl></section>
      <section><h2>${c.t('ಇತ್ತೀಚಿನ ಚಟುವಟಿಕೆ', 'Recent activity')}</h2>${activity(c, await recent(12))}</section>`));
  });
  suggestionRoutes(app, site, { page, post });
  app.get('/admin/review', only, (req, reply) => reply.go(`/users/${req.c.user.id}/publishers`));

  // ---- Vachanas, poets, glossary and books share one list and one form

  const options = async (c, kind) => (kind === 'poet' ? poetOptions(c, c.t('ಆರಿಸಿ', 'Choose')) : [['', c.t('ಯಾವುದೂ ಇಲ್ಲ', 'None')], ...(await db.all('SELECT id, book_name, book_volume FROM reference_books ORDER BY book_name, id')).map((b) => [b.id, [b.book_name, b.book_volume].filter(Boolean).join(', ')])]);
  const input = async (c, f, value) => {
    const label = html`<span>${c.t(...f.label)}${f.required ? html` <span class="quiet">${c.t('(ಅಗತ್ಯ)', '(required)')}</span>` : ''}</span>`;
    const must = f.required ? html` required` : '';
    if (f.kind === 'pick') return html`<label class="field">${label}<select name="${f.name}">${[...f.choices(c), ...(value && !f.choices(c).some(([v]) => String(v) === String(value)) ? [[value, value]] : [])].map(([v, t]) => html`<option value="${v}"${String(v) === String(value ?? '') ? html` selected` : ''}>${t}</option>`)}</select></label>`;
    if (f.kind === 'poet' || f.kind === 'book') return html`<label class="field">${label}<select name="${f.name}"${must}>${(await options(c, f.kind)).map(([v, t]) => html`<option value="${v}"${String(v) === String(value ?? '') ? html` selected` : ''}>${t}</option>`)}</select></label>`;
    if (f.kind === 'verse' || f.kind === 'area') return html`<label class="field">${label}<textarea name="${f.name}" lang="kn" rows="${f.kind === 'verse' ? 14 : 5}" class="${f.kind === 'verse' ? 'verse' : ''}" maxlength="20000" data-ime${must}>
${value}</textarea></label>`;
    if (f.kind === 'urls') return html`<label class="field">${label}<textarea name="${f.name}" rows="3" maxlength="20000" spellcheck="false">
${value}</textarea></label>`;
    if (f.kind === 'choice') return html`<label class="field">${label}<select name="${f.name}"${must}>${f.options.map(([v, kn, en]) => html`<option value="${v}"${v === String(value ?? '') ? html` selected` : ''}>${c.t(kn, en)}</option>`)}</select></label>`;
    if (f.kind === 'date') return html`<label class="field">${label}<input type="date" name="${f.name}" value="${value}"${must}></label>`;
    if (f.kind === 'url') return html`<label class="field">${label}<input type="url" name="${f.name}" value="${value}" maxlength="1000"></label>`;
    return html`<label class="field">${label}<input name="${f.name}" value="${value}"${f.kind === 'number' ? html` type="number" min="0"` : html` maxlength="${f.max ?? 250}" data-ime`}${must}></label>`;
  };
  const read = (e, body) => Object.fromEntries(e.fields.map((f) => {
    const v = String(body[f.name] ?? '').replace(/\r\n?/g, '\n').trim();
    return [f.name, v === '' ? null : ['number', 'poet', 'book'].includes(f.kind) ? (Number.isSafeInteger(Number(v)) ? Number(v) : null) : f.kind === 'url' || f.kind === 'urls' ? addressesIn(v).map((u) => u.href).join('\n').slice(0, 20000) || null : f.kind === 'verse' || f.kind === 'area' ? v.slice(0, 20000) : f.kind === 'choice' ? (f.options.some(([o]) => o === v) ? v : null) : f.kind === 'date' ? (/^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : null) : v.slice(0, f.max ?? 250)];
  }));
  /** The columns of a book that an administrator has set. A later import leaves them alone. */
  const keep = (book, names) => [...new Set([...(book.kept ?? '').split(','), ...names])].filter(Boolean).join();
  const lacking = (e, row) => e.fields.filter((f) => f.required && row[f.name] === null);

  for (const [key, e] of Object.entries(ENTITIES)) {
    const base = `/admin/${key}`;
    const names = e.fields.map((f) => f.name);
    const editor = async (c, row, id, problem) => page(c, base, id ? c.t('ತಿದ್ದು', 'Edit') : c.t('ಹೊಸದು', 'New'), html`<p><a class="backlink" href="${c.href(base)}">${icon('back')}${c.t(...e.name)}</a></p>
      <div class="results-head"><h1>${id ? c.t(`${e.one[0]} ತಿದ್ದು`, `Edit ${e.one[1].toLowerCase()}`) : c.t(`ಹೊಸ ${e.one[0]}`, `New ${e.one[1].toLowerCase()}`)}</h1>${id ? html`<div class="actions">${e.page ? html`<a class="button button-plain" href="${c.href(e.page({ ...row, id }))}">${c.t('ಪುಟ ನೋಡಿ', 'View page')}</a>` : ''}${key === 'vachanas' ? html`<a class="button button-plain" href="${c.href(`${base}/${id}/history`)}">${icon('clock')}${c.t('ಹಿಂದಿನ ಆವೃತ್ತಿಗಳು', 'History')}</a>` : ''}</div>` : ''}</div>
      ${problem ? html`<p class="notice notice-bad" role="alert">${problem}</p>` : ''}
      <form method="post" action="${c.href(id ? `${base}/${id}` : base)}" class="stack" data-guard>${id ? html`<input type="hidden" name="seen" value="${seenHash(row, names)}">` : ''}
      ${await Promise.all(e.fields.filter((f) => !f.extra).map((f) => input(c, f, row[f.name])))}
      ${e.fields.some((f) => f.extra) ? html`<details class="disclosure"${row.book_id ? html` open` : ''}><summary>${c.t('ದೀರ್ಘ ಕೃತಿಯ ಭಾಗವಾಗಿದ್ದರೆ', 'If this is part of a longer work')}</summary><div class="stack">${await Promise.all(e.fields.filter((f) => f.extra).map((f) => input(c, f, row[f.name])))}</div></details>` : ''}
      <div class="actions"><button class="button">${c.t('ಉಳಿಸು', 'Save')}</button></div></form>
      ${id ? html`<section class="danger"><h2>${c.t('ಅಳಿಸು', 'Delete')}</h2><p class="quiet">${e.private ? c.t('ಕೇಳಿದವರ ವಿವರಗಳೂ ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಿಹೋಗುತ್ತವೆ. ಯಾವ ಪ್ರತಿಯೂ ಉಳಿಯುವುದಿಲ್ಲ.', 'The details of the person who asked are deleted for good. No copy is kept.') : c.t('ಅಳಿಸಿದ ದಾಖಲೆಯ ಪ್ರತಿ ಚಟುವಟಿಕೆಯ ಪಟ್ಟಿಯಲ್ಲಿ ಉಳಿಯುತ್ತದೆ.', 'A copy of the deleted record stays in the activity log.')}</p>${post(c, `${base}/${id}/delete`, c.t('ಅಳಿಸು', 'Delete'), { danger: true, confirm: c.t('ಇದನ್ನು ಅಳಿಸಬೇಕೇ? ತಾಣದಿಂದ ಕಣ್ಮರೆಯಾಗುತ್ತದೆ.', 'Delete this? It will disappear from the site.') })}</section>` : ''}`);

    app.get(base, only, async (req, reply) => {
      const { c, query } = req;
      const q = squish(query.q).slice(0, 100);
      const at = pageNumber(query);
      const where = []; const args = [];
      if (/^\d+$/.test(q)) { where.push(key === 'vachanas' ? '(x.id = ? OR x.vachanaid = ?)' : 'x.id = ?'); args.push(Number(q), ...(key === 'vachanas' ? [Number(q)] : [])); }
      else if (q) { where.push(`(${e.find.map((f) => `${f} LIKE ? ESCAPE '!'`).join(' OR ')})`); args.push(...e.find.map(() => like(q))); }
      if (key === 'books' && query.category) { where.push(query.category === 'none' ? 'x.category IS NULL' : 'x.category = ?'); if (query.category !== 'none') args.push(String(query.category)); }
      if (key === 'books' && query.hidden) where.push('x.hidden = 1');
      if (e.filter && Number(query[e.filter])) { where.push(`x.${e.filter} = ?`); args.push(Number(query[e.filter])); }
      const sql = `${e.list}${where.length ? ` WHERE ${where.join(' AND ')}` : ''}`;
      const total = await db.value(`SELECT COUNT(*) FROM ${sql.split(' FROM ').slice(key === 'vachanakaaras' ? 2 : 1).join(' FROM ')}`, ...args);
      const rows = await db.all(`${sql} ORDER BY ${q ? 'x.id' : 'x.id DESC'} LIMIT ? OFFSET ?`, ...args, PER, (at - 1) * PER);
      return reply.page(page(c, base, c.t(...e.name), html`${head(c.t(...e.name), key === 'glossaries' || key === 'books' ? html`<a class="button button-plain" href="${c.href(`${base}/import`)}">${c.t('CSV ಸೇರಿಸು', 'Import CSV')}</a>` : '', html`<a class="button" href="${c.href(`${base}/new`)}">${icon('plus')}${c.t('ಹೊಸದು', 'New')}</a>`)}
        <form class="searchform"><div class="search">${icon('search')}<input type="search" name="q" value="${q}" aria-label="${c.t('ಹುಡುಕು', 'Search')}" placeholder="${key === 'vachanas' ? c.t('ಪಠ್ಯ, ವಚನಕಾರ ಅಥವಾ ಸಂಖ್ಯೆ', 'Text, vachanakara or number') : c.t('ಹೆಸರು ಅಥವಾ ಪದ', 'Name or word')}" data-ime><button class="button">${c.t('ಹುಡುಕು', 'Search')}</button></div>${e.filter ? html`<div class="filters">${select(e.filter, c.t('ವಚನಕಾರ', 'Vachanakara'), poetOptions(c, c.t('ಎಲ್ಲರೂ', 'Everyone')), query[e.filter])}</div>` : ''}${key === 'books' ? html`<div class="filters">${select('category', c.t('ವರ್ಗ', 'Category'), [['', c.t('ಎಲ್ಲ ವರ್ಗಗಳು', 'All categories')], ['none', c.t('ವರ್ಗವಿಲ್ಲ', 'No category')], ...bookKinds(c).slice(1)], query.category, true)}${select('hidden', c.t('ಪುಸ್ತಕಗಳ ಪುಟದಲ್ಲಿ', 'On the books page'), [['', c.t('ಎಲ್ಲ', 'All')], [1, c.t('ಮರೆಮಾಡಿದವು', 'Hidden')]], query.hidden, true)}</div>` : ''}</form>
        <p class="count">${c.n(total)}</p>${rows.length ? html`${key === 'books' ? html`<form method="post" action="${c.href('/admin/books/chosen')}" id="chosen" class="filters"><input type="hidden" name="from" value="${c.url.split('?')[1] ?? ''}">${select('to', c.t('ಗುರುತು ಹಾಕಿದ ಪುಸ್ತಕಗಳನ್ನು', 'Do this with the ticked books'), [['hide', c.t('ಮರೆಮಾಡು', 'Hide')], ['show', c.t('ಕಾಣಿಸು', 'Show')], ...bookKinds(c).slice(1).map(([v, name]) => [`=${v}`, c.t(`ವರ್ಗ: ${name}`, `Category: ${name}`)])])}<button class="button button-plain">${c.t('ಅನ್ವಯಿಸು', 'Apply')}</button></form>` : ''}<ul class="group group-tall${key === 'books' ? ' ticks' : ''}">${rows.map((r) => html`<li>${key === 'books' ? html`<label><input type="checkbox" name="id" value="${r.id}" form="chosen" aria-label="${r.title}"></label>` : ''}<a href="${c.href(`${base}/${r.id}/edit`)}"><span><span lang="kn">${shorten(firstLine(r.title) || c.t('(ಖಾಲಿ)', '(empty)'), 80)}</span>${r.note ? html`<small lang="kn">${shorten(squish(r.note), 120)}</small>` : ''}${key === 'books' ? html`<small>${bookKinds(c).find(([v]) => v === (r.category ?? ''))?.[1] ?? r.category}${r.hidden ? c.t(', ಮರೆಮಾಡಲಾಗಿದೆ', ', hidden') : ''}</small>` : ''}</span>${r.number !== null ? html`<span class="quiet">${c.n(r.number)}</span>` : ''}${icon('chevron')}</a></li>`)}</ul>${pager(c, at, total, PER)}` : empty(c.t('ಏನೂ ಸಿಗಲಿಲ್ಲ', 'Nothing found'), c.t('ಬೇರೆ ಪದ ಬಳಸಿ, ಅಥವಾ ಹೊಸದನ್ನು ಸೇರಿಸಿ.', 'Try another word, or add a new one.'))}`));
    });
    app.get(`${base}/new`, only, async (req, reply) => reply.page(await editor(req.c, { [e.filter]: req.query[e.filter] })));
    app.post(base, only, async (req, reply) => {
      const row = read(e, req.body);
      if (lacking(e, row).length) return reply.code(422).page(await editor(req.c, row, null, req.c.t(`ಇವುಗಳನ್ನು ತುಂಬಿ: ${lacking(e, row).map((f) => f.label[0]).join(', ')}`, `Fill in: ${lacking(e, row).map((f) => f.label[1]).join(', ')}`)));
      const id = key === 'vachanas' ? await db.saveVachana(null, { ...row, reviewed: 0 }) : await db.insert(key, key === 'books' ? { ...row, kept: names.filter((n) => row[n] !== null).join() } : row);
      await site.log(req.c.user, 'create', e.type, id);
      await site.changed(e.texts);
      return back(req.c, reply, `${base}/${id}/edit`, 'ಸೇರಿಸಲಾಗಿದೆ.', 'Added.');
    });
    app.get(`${base}/:id/edit`, only, async (req, reply) => {
      const row = await db.get(`SELECT * FROM ${key} WHERE id = ?`, Number(req.params.id) || 0);
      return row ? reply.page(await editor(req.c, row, row.id)) : reply.callNotFound();
    });
    app.post(`${base}/:id`, only, async (req, reply) => {
      const { c } = req;
      const old = await db.get(`SELECT * FROM ${key} WHERE id = ?`, Number(req.params.id) || 0);
      if (!old) return back(c, reply, base, 'ಈ ದಾಖಲೆ ಈಗ ಇಲ್ಲ.', 'This record no longer exists.', 'error');
      const row = read(e, req.body);
      if (lacking(e, row).length) return reply.code(422).page(await editor(c, { ...old, ...row }, old.id, c.t(`ಇವುಗಳನ್ನು ತುಂಬಿ: ${lacking(e, row).map((f) => f.label[0]).join(', ')}`, `Fill in: ${lacking(e, row).map((f) => f.label[1]).join(', ')}`)));
      const saved = req.body.seen === seenHash(old, names)
        && (key === 'vachanas' ? await db.saveVachana(old.id, row, { userId: c.user.id, old }) : await db.update(key, old.id, key === 'books' ? { ...row, kept: keep(old, names.filter((n) => String(row[n] ?? '') !== String(old[n] ?? ''))) } : row, old));
      if (!saved) {
        const theirs = await db.get(`SELECT * FROM ${key} WHERE id = ?`, old.id);
        return reply.code(409).page(page(c, base, c.t('ಬದಲಾವಣೆ', 'Changed meanwhile'), conflict(c, { fields: e.fields.map((f) => [f.name, c.t(...f.label)]), theirs, mine: row, action: c.href(`${base}/${old.id}`), hidden: {}, link: c.href(`${base}/${old.id}/edit`) })));
      }
      await site.log(c.user, 'update', e.type, old.id);
      await site.changed(e.texts);
      return back(c, reply, `${base}/${old.id}/edit`, 'ಉಳಿಸಲಾಗಿದೆ.', 'Saved.');
    });
    app.post(`${base}/:id/delete`, only, async (req, reply) => {
      const { c } = req;
      const old = await db.get(`SELECT * FROM ${key} WHERE id = ?`, Number(req.params.id) || 0);
      if (!old) return reply.go(base);
      if (e.inUse && await e.inUse(db, old.id)) return back(c, reply, `${base}/${old.id}/edit`, ...e.inUseText, 'error');
      await db.batch([[`DELETE FROM ${key} WHERE id = ?`, old.id], ['INSERT INTO activities (trackable_id, trackable_type, owner_id, owner_type, `key`, parameters, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', old.id, e.type, c.user.id, 'User', `${e.type.toLowerCase()}.delete`, e.private ? null : JSON.stringify(old), now(), now()]]);
      await site.changed(e.texts);
      return back(c, reply, base, 'ಅಳಿಸಲಾಗಿದೆ.', 'Deleted.');
    });
  }

  app.get('/admin/vachanas/:id/history', only, async (req, reply) => {
    const { c } = req;
    const v = await db.get('SELECT * FROM vachanas WHERE id = ?', Number(req.params.id) || 0);
    if (!v) return reply.callNotFound();
    const old = await db.all('SELECT o.*, u.name AS who FROM old_vachanas o LEFT JOIN users u ON u.id = o.publisher_id WHERE o.vachana_id = ? ORDER BY o.id DESC', v.id);
    return reply.page(page(c, '/admin/vachanas', c.t('ಹಿಂದಿನ ಆವೃತ್ತಿಗಳು', 'History'), html`<p><a class="backlink" href="${c.href(`/admin/vachanas/${v.id}/edit`)}">${icon('back')}${c.t('ತಿದ್ದು', 'Edit')}</a></p><h1>${c.t('ಹಿಂದಿನ ಆವೃತ್ತಿಗಳು', 'History')}</h1>
      ${old.length ? old.map((o, i) => html`<section><h2>${c.date(o.created_at)}</h2><p class="quiet">${c.t('ಬದಲಿಸಿದವರು', 'Changed by')} ${o.who ?? c.t('ತಿಳಿದಿಲ್ಲ', 'unknown')}</p>${sideBySide(c, verse(o.old_vachana), verse(i ? old[i - 1].old_vachana : v.vachana), [c.t('ಮೊದಲು', 'Before'), c.t('ನಂತರ', 'After')])}
      ${post(c, `/admin/vachanas/${v.id}/restore?version=${o.id}`, c.t('ಮೊದಲಿನ ಪಠ್ಯಕ್ಕೆ ಮರಳಿಸು', 'Restore the earlier text'), { confirm: c.t('ಈ ಹಳೆಯ ಪಠ್ಯವನ್ನು ಮತ್ತೆ ತರಬೇಕೇ? ಈಗಿನ ಪಠ್ಯ ಇತಿಹಾಸದಲ್ಲಿ ಉಳಿಯುತ್ತದೆ.', 'Bring this earlier text back? The current one stays in the history.') })}</section>`) : empty(c.t('ಹಿಂದಿನ ಆವೃತ್ತಿಗಳಿಲ್ಲ', 'No earlier versions'), c.t('ಪಠ್ಯವನ್ನು ತಿದ್ದಿದಾಗ ಹಳೆಯದು ಇಲ್ಲಿ ಉಳಿಯುತ್ತದೆ.', 'When the text is edited, the old one is kept here.'))}`));
  });
  app.post('/admin/vachanas/:id/restore', only, async (req, reply) => {
    const id = Number(req.params.id) || 0;
    const o = await db.get('SELECT * FROM old_vachanas WHERE id = ? AND vachana_id = ?', Number(req.query.version) || 0, id);
    if (!o) return reply.callNotFound();
    if (!await db.saveVachana(id, { vachana: o.old_vachana }, { userId: req.c.user.id })) return back(req.c, reply, `/admin/vachanas/${id}/history`, 'ಪಠ್ಯ ಈಗಷ್ಟೇ ಬದಲಾಗಿದೆ. ಮತ್ತೆ ನೋಡಿ.', 'The text has just changed. Look again.', 'error');
    await site.log(req.c.user, 'restore', 'Vachana', id, { version: o.id });
    await site.changed(true);
    return back(req.c, reply, `/admin/vachanas/${id}/edit`, 'ಹಿಂದಿನ ಪಠ್ಯ ಮರಳಿದೆ.', 'The earlier text is back.');
  });

  // ---- Glossary from a file

  app.get('/admin/glossaries/import', only, async (req, reply) => {
    const { c } = req;
    return reply.page(page(c, '/admin/glossaries', c.t('CSV ಸೇರಿಸು', 'Import CSV'), html`<p><a class="backlink" href="${c.href('/admin/glossaries')}">${icon('back')}${c.t('ಪದಕೋಶ', 'Glossary')}</a></p><h1>${c.t('CSV ಕಡತದಿಂದ ಸೇರಿಸು', 'Import from a CSV file')}</h1>
      <p class="lead">${c.t('ಮೊದಲ ಕಾಲಂ ಪದ, ಎರಡನೆಯದು ಅರ್ಥ. ಈಗಾಗಲೇ ಇರುವ ಪದದ ಅರ್ಥವನ್ನು ಬದಲಿಸಲು ಕೆಳಗೆ ಗುರುತು ಹಾಕಿ.', 'Put the word in the first column and the meaning in the second. Tick the box to replace the meaning of words that are already there.')}</p>
      <form method="post" action="${c.href('/admin/glossaries/import')}" class="stack"><label class="field"><span>${c.t('ಕಡತ', 'File')}</span><input type="file" accept=".csv,text/csv,text/plain" data-into="csv"></label><label class="field"><span>${c.t('ಅಥವಾ ಇಲ್ಲಿ ಅಂಟಿಸಿ', 'Or paste it here')}</span><textarea name="csv" id="csv" rows="10" required></textarea></label><label class="check"><input type="checkbox" name="replace" value="1"> ${c.t('ಇರುವ ಅರ್ಥಗಳನ್ನು ಬದಲಿಸು', 'Replace existing meanings')}</label><button class="button">${c.t('ಸೇರಿಸು', 'Import')}</button></form>`));
  });
  app.post('/admin/glossaries/import', { ...only, bodyLimit: 10 * 1024 * 1024 }, async (req, reply) => {
    const rows = parseCsv(String(req.body.csv ?? '')).map((r) => [squish(r[0]).slice(0, 250), String(r[1] ?? '').trim().slice(0, 20000)]).filter(([w, m]) => w && m && w.toLowerCase() !== 'word');
    const have = new Map((await site.glossary()).map((g) => [g.key, g]));
    const list = []; let added = 0; let replaced = 0; let skipped = 0;
    for (const [word, meanings] of rows) {
      const g = have.get(wordKey(word));
      if (!g) { list.push(['INSERT INTO glossaries (word, meanings, created_at, updated_at) VALUES (?, ?, ?, ?)', word, meanings, now(), now()]); have.set(wordKey(word), { meanings }); added++; }
      else if (req.body.replace && g.id && g.meanings !== meanings) { list.push(['UPDATE glossaries SET meanings = ?, updated_at = ? WHERE id = ?', meanings, now(), g.id]); replaced++; }
      else skipped++;
    }
    if (list.length) { await db.batch(list); await site.log(req.c.user, 'import', 'Glossary', null, { added, replaced }); await site.changed(); }
    const { c } = req;
    return back(c, reply, '/admin/glossaries', `${c.n(added)} ಸೇರಿಸಲಾಗಿದೆ, ${c.n(replaced)} ಬದಲಿಸಲಾಗಿದೆ, ${c.n(skipped)} ಬಿಡಲಾಗಿದೆ.`, `${added} added, ${replaced} replaced, ${skipped} left as they were.`, list.length ? 'ok' : 'error');
  });

  // ---- Many books at once, and books from a file

  app.post('/admin/books/chosen', only, async (req, reply) => {
    const { c, body } = req;
    const ids = [body.id ?? []].flat().map(Number).filter(Number.isSafeInteger).slice(0, 200);
    const to = String(body.to ?? '');
    const row = to === 'hide' ? { hidden: 1 } : to === 'show' ? { hidden: null } : c.site.literature.bookCategories?.[to.slice(1)] ? { category: to.slice(1) } : null;
    const from = `/admin/books?${new URLSearchParams(String(body.from ?? ''))}`;
    const books = row && ids.length ? await db.all(`SELECT * FROM books WHERE id IN (${ids.map(() => '?')})`, ...ids) : [];
    if (!books.length) return back(c, reply, from, 'ಮೊದಲು ಪುಸ್ತಕಗಳಿಗೆ ಗುರುತು ಹಾಕಿ.', 'Tick some books first.', 'error');
    await db.batch(books.map((b) => db.updating('books', b.id, { ...row, kept: keep(b, Object.keys(row)) })));
    await site.log(c.user, 'update', 'Book', null, { ids: books.map((b) => b.id), ...row });
    await site.changed();
    return back(c, reply, from, `${c.n(books.length)} ಪುಸ್ತಕಗಳು ಬದಲಾಗಿವೆ.`, `${books.length} ${books.length === 1 ? 'book' : 'books'} changed.`);
  });

  app.get('/admin/books/import', only, async (req, reply) => {
    const { c } = req;
    return reply.page(page(c, '/admin/books', c.t('CSV ಸೇರಿಸು', 'Import CSV'), html`<p><a class="backlink" href="${c.href('/admin/books')}">${icon('back')}${c.t('ಪುಸ್ತಕಗಳು', 'Books')}</a></p><h1>${c.t('CSV ಕಡತದಿಂದ ಸೇರಿಸು', 'Import from a CSV file')}</h1>
      <p class="lead">${c.t('ಮೊದಲ ಸಾಲಿನಲ್ಲಿ ಈ ಹೆಸರುಗಳಿರಲಿ. title ಮಾತ್ರ ಅಗತ್ಯ.', 'The first line names the columns. Only title is required.')} <code>${Object.keys(BOOK_COLUMNS).join(', ')}</code></p>
      <form method="post" action="${c.href('/admin/books/import')}" class="stack"><label class="field"><span>${c.t('ಕಡತ', 'File')}</span><input type="file" accept=".csv,text/csv,text/plain" data-into="csv"></label><label class="field"><span>${c.t('ಅಥವಾ ಇಲ್ಲಿ ಅಂಟಿಸಿ', 'Or paste it here')}</span><textarea name="csv" id="csv" rows="10" required></textarea></label><label class="check"><input type="checkbox" name="replace" value="1"> ${c.t('ಈಗಾಗಲೇ ಇರುವ ಪುಸ್ತಕಗಳ ವಿವರವನ್ನು ಬದಲಿಸು', 'Replace the details of books that are already there')}</label><button class="button">${c.t('ಸೇರಿಸು', 'Import')}</button></form>`));
  });
  app.post('/admin/books/import', { ...only, bodyLimit: 10 * 1024 * 1024 }, async (req, reply) => {
    const { c } = req;
    const done = await importBooks(db, parseCsv(String(req.body.csv ?? '')), Boolean(req.body.replace));
    if (!done) return back(c, reply, '/admin/books/import', 'ಮೊದಲ ಸಾಲಿನಲ್ಲಿ title ಎಂಬ ಕಾಲಂ ಇಲ್ಲ.', 'The first line has no column named title.', 'error');
    const { added, replaced, skipped } = done;
    if (added + replaced) { await site.log(c.user, 'import', 'Book', null, { added, replaced }); await site.changed(); }
    return back(c, reply, '/admin/books', `${c.n(added)} ಸೇರಿಸಲಾಗಿದೆ, ${c.n(replaced)} ಬದಲಿಸಲಾಗಿದೆ, ${c.n(skipped)} ಬಿಡಲಾಗಿದೆ.`, `${added} added, ${replaced} replaced, ${skipped} left as they were.`, added + replaced ? 'ok' : 'error');
  });

  // ---- People

  const ROLE_NAMES = { 1: ['ನಿರ್ವಾಹಕ', 'Admin'], 2: ['ಪರಿಶೀಲಕ', 'Reviewer'], 3: ['ಪ್ರಕಾಶಕ', 'Publisher'], 4: ['ವಿದ್ವಾಂಸ', 'Scholar'] };
  const STATUS = { active: ['ಸಕ್ರಿಯ', 'Active'], pending: ['ಒಪ್ಪಿಗೆಗೆ ಕಾಯುತ್ತಿದೆ', 'Waiting for approval'], suspended: ['ತಡೆಹಿಡಿಯಲಾಗಿದೆ', 'Suspended'] };
  /** Publishers look after reviewers and scholars, never administrators. */
  const mayTouch = (c, u) => c.isAdmin || (u.role_id !== ROLES.admin && (u.role_id !== ROLES.publisher || u.id === c.user.id));
  const mayGrant = (c, role) => ROLE_NAMES[role] && (c.isAdmin || [ROLES.reviewer, ROLES.scholar].includes(role));
  const roleOptions = (c) => Object.entries(ROLE_NAMES).filter(([r]) => mayGrant(c, Number(r))).map(([r, n]) => [r, c.t(...n)]);
  const person = async (req, reply) => {
    const u = await db.get('SELECT * FROM users WHERE id = ?', Number(req.params.id) || 0);
    if (!u) { reply.callNotFound(); return null; }
    if (!mayTouch(req.c, u)) { back(req.c, reply, '/admin/users', 'ಈ ಖಾತೆಯನ್ನು ಬದಲಿಸಲು ನಿಮಗೆ ಅನುಮತಿ ಇಲ್ಲ.', 'You may not change this account.', 'error'); return null; }
    return u;
  };
  const lastAdmin = async (u) => u.role_id === ROLES.admin && u.status === 'active' && await db.value("SELECT COUNT(*) FROM users WHERE role_id = 1 AND status = 'active'") <= 1;

  app.get('/admin/users', managers, async (req, reply) => {
    const { c } = req;
    const show = STATUS[req.query.show] ? req.query.show : '';
    const rows = await db.all(`SELECT u.*, (SELECT COUNT(*) FROM user_vachanakaaras a WHERE a.user_id = u.id) AS poets, (SELECT COUNT(*) FROM review_vachanas r WHERE r.reviewer_id = u.id) AS reviews FROM users u ${show ? 'WHERE u.status = ?' : ''} ORDER BY u.status = 'pending' DESC, u.role_id, u.name LIMIT 500`, ...(show ? [show] : []));
    return reply.page(page(c, '/admin/users', c.t('ಬಳಕೆದಾರರು', 'People'), html`${head(c.t('ಬಳಕೆದಾರರು', 'People'), html`<a class="button" href="${c.href('/admin/users/new')}">${icon('plus')}${c.t('ಹೊಸ ಬಳಕೆದಾರ', 'New person')}</a>`)}
      ${segmented(c.t('ಸ್ಥಿತಿ', 'Status'), [['', c.t('ಎಲ್ಲರೂ', 'Everyone')], ...Object.entries(STATUS).map(([k, n]) => [k, c.t(...n)])].map(([k, n]) => [n, c.with({ show: k || null }), k === show]))}
      ${rows.length ? table([c.t('ಹೆಸರು', 'Name'), c.t('ಪಾತ್ರ', 'Role'), c.t('ಸ್ಥಿತಿ', 'Status'), c.t('ವಹಿಸಿದ ವಚನಕಾರರು', 'Assigned vachanakaras'), c.t('ಪರಿಶೀಲನೆಗಳು', 'Reviews'), c.t('ಕೊನೆಯ ಪ್ರವೇಶ', 'Last sign-in')], rows.map((u) => html`<tr><th scope="row"><a href="${c.href(`/admin/users/${u.id}`)}">${u.name || u.email}</a><small>${u.email}</small></th><td>${c.t(...(ROLE_NAMES[u.role_id] ?? ['ಯಾವುದೂ ಇಲ್ಲ', 'None']))}</td><td>${u.status === 'active' ? c.t(...STATUS.active) : html`<b>${c.t(...(STATUS[u.status] ?? STATUS.suspended))}</b>`}</td><td class="num">${c.n(u.poets)}</td><td class="num">${c.n(u.reviews)}</td><td>${c.date(u.current_sign_in_at)}</td></tr>`)) : empty(c.t('ಇಲ್ಲಿ ಯಾರೂ ಇಲ್ಲ', 'No one here'), '')}`));
  });
  const userForm = (c, u = {}, problem) => page(c, '/admin/users', c.t('ಹೊಸ ಬಳಕೆದಾರ', 'New person'), html`<p><a class="backlink" href="${c.href('/admin/users')}">${icon('back')}${c.t('ಬಳಕೆದಾರರು', 'People')}</a></p><h1>${c.t('ಹೊಸ ಬಳಕೆದಾರ', 'New person')}</h1>${problem ? html`<p class="notice notice-bad" role="alert">${problem}</p>` : ''}
    <form method="post" action="${c.href('/admin/users')}" class="stack narrow"><label class="field"><span>${c.t('ಹೆಸರು', 'Name')}</span><input name="name" value="${u.name}" required maxlength="120"></label><label class="field"><span>${c.t('ಇಮೇಲ್', 'Email')}</span><input type="email" name="email" value="${u.email}" required></label>${select('role_id', c.t('ಪಾತ್ರ', 'Role'), roleOptions(c), u.role_id ?? 4)}<label class="field"><span>${c.t('ಗುಪ್ತಪದ (ಖಾಲಿ ಬಿಟ್ಟರೆ ಕೊಂಡಿ ಸಿಗುತ್ತದೆ)', 'Password (leave empty to get a link instead)')}</span><input type="password" name="password" minlength="${MIN_PASSWORD}" autocomplete="new-password"></label><button class="button">${c.t('ಸೇರಿಸು', 'Add')}</button></form>`);
  app.get('/admin/users/new', managers, async (req, reply) => reply.page(userForm(req.c)));
  app.post('/admin/users', managers, async (req, reply) => {
    const { c, body } = req;
    const email = cleanEmail(body.email); const name = squish(body.name).slice(0, 120); const role = Number(body.role_id);
    const problem = !name || !email ? c.t('ಹೆಸರು ಮತ್ತು ಸರಿಯಾದ ಇಮೇಲ್ ನೀಡಿ.', 'Give a name and a valid email address.') : !mayGrant(c, role) ? c.t('ಈ ಪಾತ್ರ ಕೊಡಲು ನಿಮಗೆ ಅನುಮತಿ ಇಲ್ಲ.', 'You may not give this role.')
      : await db.value('SELECT id FROM users WHERE email = ?', email) ? c.t('ಈ ಇಮೇಲ್‌ಗೆ ಈಗಾಗಲೇ ಖಾತೆ ಇದೆ.', 'This address already has an account.') : body.password ? passwordProblem(c, body.password) : null;
    if (problem) return reply.code(422).page(userForm(c, body, problem));
    // Without a password the account cannot be entered until the link is used.
    const id = await db.insert('users', { name, email, role_id: role, status: 'active', encrypted_password: body.password ? await hashPassword(body.password) : '!' });
    await site.log(c.user, 'create', 'User', id, { role });
    if (body.password) return back(c, reply, `/admin/users/${id}`, 'ಸೇರಿಸಲಾಗಿದೆ.', 'Added.');
    return showLink(req, reply, await db.get('SELECT * FROM users WHERE id = ?', id));
  });
  const showLink = async (req, reply, u) => {
    const { c } = req;
    const link = await resetLink(site, u);
    reply.private = true;
    return reply.page(page(c, '/admin/users', c.t('ಗುಪ್ತಪದದ ಕೊಂಡಿ', 'Password link'), html`<h1>${c.t('ಗುಪ್ತಪದದ ಕೊಂಡಿ', 'Password link')}</h1><p class="lead">${c.t(`ಈ ಕೊಂಡಿಯನ್ನು ${c.u(u.name)} ಅವರಿಗೆ ಮಾತ್ರ ಕಳುಹಿಸಿ. ಆರು ಗಂಟೆ ಮಾನ್ಯ, ಮತ್ತೆ ಕಾಣುವುದಿಲ್ಲ.`, `Send this link only to ${c.u(u.name)}. It works for six hours and is not shown again.`)}</p><section class="cite"><pre tabindex="0">${link}</pre><button type="button" class="button button-plain" data-copy hidden>${c.t('ನಕಲಿಸು', 'Copy')}</button></section><p><a href="${c.href(`/admin/users/${u.id}`)}">${u.name}</a></p>`));
  };
  app.get('/admin/users/:id', managers, async (req, reply) => {
    const { c } = req;
    const u = await person(req, reply);
    if (!u) return reply;
    const mine = await db.all('SELECT p.id, p.name FROM user_vachanakaaras a JOIN vachanakaaras p ON p.id = a.vachanakaara_id WHERE a.user_id = ? ORDER BY p.name', u.id);
    const others = new Map((await db.all('SELECT a.vachanakaara_id AS id, u.name FROM user_vachanakaaras a JOIN users u ON u.id = a.user_id WHERE a.user_id <> ?', u.id)).map((x) => [x.id, x.name]));
    const has = new Set(mine.map((p) => p.id));
    const poets = [...site.corpus.poets.values()].sort((a, b) => (a.name < b.name ? -1 : 1));
    return reply.page(page(c, '/admin/users', u.name || u.email, html`<p><a class="backlink" href="${c.href('/admin/users')}">${icon('back')}${c.t('ಬಳಕೆದಾರರು', 'People')}</a></p>
      <div class="results-head"><h1>${u.name || u.email}</h1><div class="actions">${u.status === 'pending' ? post(c, `/admin/users/${u.id}/status?to=active`, c.t('ಖಾತೆ ಒಪ್ಪು', 'Approve account'), { plain: false }) : ''}${u.status === 'active' ? post(c, `/admin/users/${u.id}/link`, c.t('ಗುಪ್ತಪದದ ಕೊಂಡಿ', 'Password link')) : ''}${u.id !== c.user.id ? (u.status === 'suspended' ? post(c, `/admin/users/${u.id}/status?to=active`, c.t('ಮತ್ತೆ ತೆರೆ', 'Reopen account')) : post(c, `/admin/users/${u.id}/status?to=suspended`, u.status === 'pending' ? c.t('ನಿರಾಕರಿಸು', 'Decline') : c.t('ತಡೆಹಿಡಿ', 'Suspend'), { danger: true, confirm: c.t('ಇವರು ಪ್ರವೇಶಿಸದಂತೆ ತಡೆಯಬೇಕೇ? ಅವರ ಕೆಲಸ ಉಳಿಯುತ್ತದೆ.', 'Stop this person from signing in? Their work is kept.') })) : ''}</div></div>
      <p>${c.t(...(STATUS[u.status] ?? STATUS.suspended))} <span class="quiet">${c.t('ಸೇರಿದ್ದು', 'Joined')} ${c.date(u.created_at)}, ${c.n(u.sign_in_count)} ${c.t('ಬಾರಿ ಪ್ರವೇಶ', 'sign-ins')}</span></p>${u.about ? html`<blockquote class="prose">${u.about}</blockquote>` : ''}
      <section><h2>${c.t('ವಿವರಗಳು', 'Details')}</h2><form method="post" action="${c.href(`/admin/users/${u.id}`)}" class="stack narrow"><input type="hidden" name="seen" value="${seenHash(u, ['name', 'email', 'role_id'])}"><label class="field"><span>${c.t('ಹೆಸರು', 'Name')}</span><input name="name" value="${u.name}" required maxlength="120"></label><label class="field"><span>${c.t('ಇಮೇಲ್', 'Email')}</span><input type="email" name="email" value="${u.email}" required></label>${mayGrant(c, u.role_id) || c.isAdmin ? select('role_id', c.t('ಪಾತ್ರ', 'Role'), roleOptions(c), u.role_id) : ''}<button class="button">${c.t('ಉಳಿಸು', 'Save')}</button></form></section>
      ${u.role_id === ROLES.reviewer || mine.length ? html`<section><h2>${c.t('ವಹಿಸಿದ ವಚನಕಾರರು', 'Assigned vachanakaras')} <span class="quiet">${c.n(mine.length)}</span></h2><form method="post" action="${c.href(`/admin/users/${u.id}/poets`)}"><div class="checks" lang="kn">${poets.map((p) => html`<label class="check"><input type="checkbox" name="poets[]" value="${p.id}"${has.has(p.id) ? html` checked` : ''}><span>${p.name}${others.has(p.id) ? html` <small>${others.get(p.id)}</small>` : ''}</span></label>`)}</div><button class="button">${c.t('ಪಟ್ಟಿ ಉಳಿಸು', 'Save list')}</button></form></section>` : ''}`));
  });
  app.post('/admin/users/:id', managers, async (req, reply) => {
    const { c, body } = req;
    const u = await person(req, reply);
    if (!u) return reply;
    const at = `/admin/users/${u.id}`;
    if (body.seen !== seenHash(u, ['name', 'email', 'role_id'])) return back(c, reply, at, 'ಈ ಖಾತೆಯನ್ನು ಬೇರೊಬ್ಬರು ಈಗಷ್ಟೇ ಬದಲಿಸಿದ್ದಾರೆ. ಹೊಸ ವಿವರಗಳನ್ನು ನೋಡಿ ಮತ್ತೆ ಉಳಿಸಿ.', 'Someone else has just changed this account. Look at the new details and save again.', 'error');
    const email = cleanEmail(body.email); const name = squish(body.name).slice(0, 120); const role = body.role_id ? Number(body.role_id) : u.role_id;
    if (!name || !email) return back(c, reply, at, 'ಹೆಸರು ಮತ್ತು ಸರಿಯಾದ ಇಮೇಲ್ ನೀಡಿ.', 'Give a name and a valid email address.', 'error');
    if (role !== u.role_id && !mayGrant(c, role)) return back(c, reply, at, 'ಈ ಪಾತ್ರ ಕೊಡಲು ನಿಮಗೆ ಅನುಮತಿ ಇಲ್ಲ.', 'You may not give this role.', 'error');
    if (role !== ROLES.admin && await lastAdmin(u)) return back(c, reply, at, 'ಕನಿಷ್ಠ ಒಬ್ಬ ನಿರ್ವಾಹಕ ಇರಬೇಕು.', 'There must be at least one administrator.', 'error');
    if (email !== u.email && await db.value('SELECT id FROM users WHERE email = ?', email)) return back(c, reply, at, 'ಈ ಇಮೇಲ್‌ಗೆ ಈಗಾಗಲೇ ಖಾತೆ ಇದೆ.', 'This address already has an account.', 'error');
    await db.update('users', u.id, { name, email, role_id: role });
    await site.log(c.user, 'update', 'User', u.id, role !== u.role_id ? { from: u.role_id, to: role } : undefined);
    return back(c, reply, at, 'ಉಳಿಸಲಾಗಿದೆ.', 'Saved.');
  });
  app.post('/admin/users/:id/status', managers, async (req, reply) => {
    const { c } = req;
    const u = await person(req, reply);
    if (!u) return reply;
    const to = req.query.to === 'active' ? 'active' : 'suspended';
    if (u.id === c.user.id || (to !== 'active' && await lastAdmin(u))) return back(c, reply, `/admin/users/${u.id}`, 'ಈ ಖಾತೆಯನ್ನು ತಡೆಹಿಡಿಯಲು ಆಗುವುದಿಲ್ಲ.', 'This account cannot be suspended.', 'error');
    await db.update('users', u.id, { status: to });
    await site.log(c.user, to === 'active' ? 'approve' : 'update', 'User', u.id, { status: to });
    if (to === 'active' && u.status === 'pending') site.mailer.sendMail({ from: site.config.mailFrom, to: u.email, subject: `${site.literature.name.join(' / ')}`, text: `ನಿಮ್ಮ ಖಾತೆಗೆ ಒಪ್ಪಿಗೆ ಸಿಕ್ಕಿದೆ. ಈಗ ಪ್ರವೇಶಿಸಬಹುದು.\nYour account is approved. You can sign in now.\n\n${site.config.siteUrl}/login` }).catch((e) => app.log.error(e));
    return back(c, reply, `/admin/users/${u.id}`, 'ಸ್ಥಿತಿ ಬದಲಾಗಿದೆ.', 'The status is changed.');
  });
  app.post('/admin/users/:id/link', managers, async (req, reply) => {
    const u = await person(req, reply);
    return u ? showLink(req, reply, u) : reply;
  });
  app.post('/admin/users/:id/poets', managers, async (req, reply) => {
    const u = await person(req, reply);
    if (!u) return reply;
    const ids = [...new Set((req.body.poets ?? []).map(Number))].filter((id) => site.corpus.poets.has(id));
    // The first statement of a batch must change a row, so it touches the person.
    await db.batch([db.updating('users', u.id, { name: u.name }), ['DELETE FROM user_vachanakaaras WHERE user_id = ?', u.id], ...ids.map((id) => ['INSERT INTO user_vachanakaaras (user_id, vachanakaara_id, created_at, updated_at) VALUES (?, ?, ?, ?)', u.id, id, now(), now()])]);
    await site.log(req.c.user, 'update', 'User', u.id, { poets: ids.length });
    return back(req.c, reply, `/admin/users/${u.id}`, 'ವಚನಕಾರರ ಪಟ್ಟಿ ಉಳಿಸಲಾಗಿದೆ.', 'The list is saved.');
  });

  // ---- Reports from readers

  const FEEDBACK = { pending: ['ಹೊಸವು', 'New'], resolved: ['ಸರಿಪಡಿಸಿದವು', 'Fixed'], dismissed: ['ಅಗತ್ಯವಿಲ್ಲದವು', 'Dismissed'] };
  app.get('/admin/feedbacks', only, async (req, reply) => {
    const { c } = req;
    const show = FEEDBACK[req.query.show] ? req.query.show : 'pending';
    const at = pageNumber(req.query);
    const total = await db.value('SELECT COUNT(*) FROM user_feedbacks WHERE status = ?', show);
    const rows = await db.all('SELECT f.*, v.vachana, p.name AS poet, u.name AS member FROM user_feedbacks f LEFT JOIN vachanas v ON f.feedbackable_type = \'Vachana\' AND v.id = f.feedbackable_id LEFT JOIN vachanakaaras p ON p.id = CASE WHEN f.feedbackable_type = \'Vachanakaara\' THEN f.feedbackable_id ELSE v.vachanakaara_id END LEFT JOIN users u ON u.id = f.user_id WHERE f.status = ? ORDER BY f.id DESC LIMIT 30 OFFSET ?', show, (at - 1) * 30);
    return reply.page(page(c, '/admin/feedbacks', c.t('ಓದುಗರ ಸಂದೇಶಗಳು', 'Reader reports'), html`<h1>${c.t('ಓದುಗರ ಸಂದೇಶಗಳು', 'Reader reports')}</h1>${segmented(c.t('ಸ್ಥಿತಿ', 'Status'), Object.entries(FEEDBACK).map(([k, n]) => [c.t(...n), c.with({ show: k === 'pending' ? null : k, page: null }), k === show]))}<p class="count">${c.n(total)}</p>
      ${rows.length ? html`<ul class="comments">${rows.map((f) => html`<li><p>${f.comment}</p><p class="quiet">${f.member || f.name || c.t('ಹೆಸರು ನೀಡಿಲ್ಲ', 'No name given')}${f.email ? html`, <a href="mailto:${f.email}">${f.email}</a>` : ''}, ${c.date(f.created_at)}</p>
        <p lang="kn">${f.feedbackable_type === 'Vachana' ? (f.vachana ? html`<a href="${c.href(`/admin/vachanas/${f.feedbackable_id}/edit`)}">${shorten(firstLine(f.vachana), 60)}</a> ${f.poet}` : c.t('ಈ ವಚನ ಈಗ ಇಲ್ಲ', 'This vachana is gone')) : html`<a href="${c.href(`/admin/vachanakaaras/${f.feedbackable_id}/edit`)}">${f.poet}</a>`}</p>
        <div class="actions">${Object.entries(FEEDBACK).filter(([k]) => k !== show).map(([k]) => post(c, `/feedbacks/${f.id}/update?status=${k}`, { pending: c.t('ಮತ್ತೆ ತೆರೆ', 'Reopen'), resolved: c.t('ಸರಿಪಡಿಸಲಾಗಿದೆ', 'Mark as fixed'), dismissed: c.t('ಅಗತ್ಯವಿಲ್ಲ', 'Dismiss') }[k]))}${post(c, `/feedbacks/${f.id}/destroy`, c.t('ಅಳಿಸು', 'Delete'), { danger: true, confirm: c.t('ಈ ಸಂದೇಶವನ್ನು ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಬೇಕೇ?', 'Delete this report for good?') })}</div></li>`)}</ul>${pager(c, at, total, 30)}` : empty(c.t('ಇಲ್ಲಿ ಸಂದೇಶಗಳಿಲ್ಲ', 'No reports here'), '')}`));
  });
  app.post('/feedbacks/:id/update', only, async (req, reply) => {
    const status = String(req.query.status ?? req.body?.status);
    if (FEEDBACK[status]) await db.update('user_feedbacks', Number(req.params.id) || 0, { status });
    return back(req.c, reply, '/admin/feedbacks', 'ಉಳಿಸಲಾಗಿದೆ.', 'Saved.');
  });
  app.post('/feedbacks/:id/destroy', only, async (req, reply) => {
    await db.run('DELETE FROM user_feedbacks WHERE id = ?', Number(req.params.id) || 0);
    await site.log(req.c.user, 'delete', 'UserFeedback', Number(req.params.id) || 0);
    return back(req.c, reply, '/admin/feedbacks', 'ಅಳಿಸಲಾಗಿದೆ.', 'Deleted.');
  });

  // ---- Public notes

  const NOTE = { pending: ['ಒಪ್ಪಿಗೆಗೆ ಕಾಯುತ್ತಿವೆ', 'Waiting'], approved: ['ಒಪ್ಪಿದವು', 'Approved'], rejected: ['ಒಪ್ಪದವು', 'Declined'] };
  app.get('/admin/annotations', only, async (req, reply) => {
    const { c } = req;
    const show = NOTE[req.query.show] ? req.query.show : 'pending';
    const at = pageNumber(req.query);
    const total = await db.value("SELECT COUNT(*) FROM annotations WHERE visibility = 'public' AND status = ?", show);
    const rows = await db.all("SELECT a.*, v.vachana, u.name AS author FROM annotations a JOIN vachanas v ON v.id = a.vachana_id LEFT JOIN users u ON u.id = a.user_id WHERE a.visibility = 'public' AND a.status = ? ORDER BY a.id DESC LIMIT 30 OFFSET ?", show, (at - 1) * 30);
    return reply.page(page(c, '/admin/annotations', c.t('ಸಾರ್ವಜನಿಕ ಟಿಪ್ಪಣಿಗಳು', 'Public notes'), html`<h1>${c.t('ಸಾರ್ವಜನಿಕ ಟಿಪ್ಪಣಿಗಳು', 'Public notes')}</h1><p class="lead">${c.t('ಖಾಸಗಿ ಟಿಪ್ಪಣಿಗಳು ಇಲ್ಲಿ ಕಾಣುವುದಿಲ್ಲ.', 'Private notes are never shown here.')}</p>${segmented(c.t('ಸ್ಥಿತಿ', 'Status'), Object.entries(NOTE).map(([k, n]) => [c.t(...n), c.with({ show: k === 'pending' ? null : k, page: null }), k === show]))}
      ${rows.length ? html`<ul class="comments">${rows.map((n) => html`<li><blockquote lang="kn">${n.quote}</blockquote><p>${n.body}</p><p class="quiet">${n.author}, ${c.date(n.created_at)}, <a href="${c.href(vachanaPath({ id: n.vachana_id, vachana: n.vachana }))}" lang="kn">${shorten(firstLine(n.vachana), 50)}</a></p><div class="actions">${show !== 'approved' ? post(c, `/admin/annotations/${n.id}?status=approved`, c.t('ಒಪ್ಪು', 'Approve'), { plain: false }) : ''}${show !== 'rejected' ? post(c, `/admin/annotations/${n.id}?status=rejected`, c.t('ಒಪ್ಪಬೇಡ', 'Decline')) : ''}</div></li>`)}</ul>${pager(c, at, total, 30)}` : empty(c.t('ಇಲ್ಲಿ ಟಿಪ್ಪಣಿಗಳಿಲ್ಲ', 'No notes here'), '')}`));
  });
  app.post('/admin/annotations/:id', only, async (req, reply) => {
    if (NOTE[req.query.status]) await db.run("UPDATE annotations SET status = ? WHERE id = ? AND visibility = 'public'", req.query.status, Number(req.params.id) || 0);
    await site.changed();
    return back(req.c, reply, '/admin/annotations', 'ಉಳಿಸಲಾಗಿದೆ.', 'Saved.');
  });

  // ---- Data quality

  const CHECKS = {
    broken: { name: ['ತಪ್ಪಾಗಿ ಪರಿವರ್ತನೆಯಾದ ಅಕ್ಷರಗಳು', 'Badly converted characters'], why: ['ಹಳೆಯ ಫಾಂಟ್‌ನಿಂದ ಯೂನಿಕೋಡ್‌ಗೆ ಬದಲಿಸುವಾಗ ಉಳಿದ ಚಿಹ್ನೆಗಳು.', 'Signs left over from converting old fonts to Unicode.'], where: `(${BROKEN.map(() => 'v.vachana LIKE ?').join(' OR ')})`, args: BROKEN.map((b) => `%${b}%`) },
    empty: { name: ['ಖಾಲಿ ವಚನಗಳು', 'Empty vachanas'], why: ['ಪಠ್ಯ ಇಲ್ಲದ ದಾಖಲೆಗಳು. ಓದುಗರಿಗೆ ಕಾಣುವುದಿಲ್ಲ.', 'Records without text. Readers do not see them.'], where: "(v.vachana IS NULL OR trim(v.vachana) = '')", args: [] },
    number: { name: ['ಸಂಖ್ಯೆ ಇಲ್ಲದವು', 'Without a number'], why: ['ಸಂಪುಟದಲ್ಲಿನ ವಚನ ಸಂಖ್ಯೆ ಇಲ್ಲ.', 'The number in the printed volume is missing.'], where: 'v.vachanaid IS NULL', args: [] },
    poet: { name: ['ವಚನಕಾರರಿಲ್ಲದವು', 'Without a vachanakara'], why: ['ಯಾರ ವಚನ ಎಂದು ದಾಖಲಾಗಿಲ್ಲ.', 'It is not recorded who wrote them.'], where: 'p.id IS NULL', args: [] },
    latin: { name: ['ಇಂಗ್ಲಿಷ್ ಅಕ್ಷರಗಳಿರುವವು', 'With Latin letters'], why: ['ಹೆಚ್ಚಾಗಿ ಟೈಪಿಂಗ್ ತಪ್ಪುಗಳು.', 'Mostly typing mistakes.'], ids: () => { const { words } = site.corpus; return words.filter((w) => /[a-z]/.test(w)).flatMap((w) => site.corpus.byVachana(site.corpus.search(w)).map((h) => h.id)); } },
  };
  let duplicates; // worked out once per set of texts
  const doubles = async () => {
    if (duplicates?.of !== site.corpus) {
      const seen = new Map();
      for (const v of await db.all("SELECT id, vachana FROM vachanas WHERE vachana > '' ORDER BY id")) { const k = v.vachana.replace(/[^\p{L}\p{M}\p{N}]/gu, ''); seen.set(k, [...(seen.get(k) ?? []), v.id]); }
      duplicates = { of: site.corpus, groups: [...seen.values()].filter((g) => g.length > 1) };
    }
    return duplicates.groups;
  };
  const JOIN = 'FROM vachanas v LEFT JOIN vachanakaaras p ON p.id = v.vachanakaara_id';
  app.get('/admin/quality', only, async (req, reply) => {
    const { c } = req;
    const at = pageNumber(req.query);
    const kind = req.query.check;
    if (CHECKS[kind] || kind === 'double') {
      const check = CHECKS[kind] ?? { name: ['ಒಂದಕ್ಕಿಂತ ಹೆಚ್ಚು ಬಾರಿ ಇರುವವು', 'Entered more than once'], why: ['ಅಕ್ಷರಶಃ ಒಂದೇ ಪಠ್ಯ. ಚಿಹ್ನೆ ಮತ್ತು ಖಾಲಿ ಜಾಗವನ್ನು ಪರಿಗಣಿಸಿಲ್ಲ.', 'Word for word the same text, ignoring punctuation and spaces.'], ids: async () => (await doubles()).flat() };
      const ids = check.ids && [...new Set(await check.ids())];
      const total = ids ? ids.length : await db.value(`SELECT COUNT(*) ${JOIN} WHERE ${check.where}`, ...check.args);
      const rows = ids ? await db.byIds(`SELECT v.id, v.vachana, v.vachanaid, p.name AS poet ${JOIN} WHERE v.id`, ids.slice((at - 1) * PER, at * PER)) : await db.all(`SELECT v.id, v.vachana, v.vachanaid, p.name AS poet ${JOIN} WHERE ${check.where} ORDER BY v.id LIMIT ? OFFSET ?`, ...check.args, PER, (at - 1) * PER);
      return reply.page(page(c, '/admin/quality', c.t(...check.name), html`<p><a class="backlink" href="${c.href('/admin/quality')}">${icon('back')}${c.t('ದತ್ತಾಂಶದ ಗುಣಮಟ್ಟ', 'Data quality')}</a></p><h1>${c.t(...check.name)}</h1><p class="lead">${c.t(...check.why)}</p><p class="count">${c.n(total)}</p>${rows.length ? html`<ul class="group group-tall">${rows.map((v) => html`<li><a href="${c.href(`/admin/vachanas/${v.id}/edit`)}"><span><span lang="kn">${shorten(firstLine(v.vachana) || c.t('(ಖಾಲಿ)', '(empty)'), 80)}</span><small lang="kn">${v.poet}${v.vachanaid ? ` ${c.n(v.vachanaid)}` : ''}</small></span>${icon('chevron')}</a></li>`)}</ul>${pager(c, at, total, PER)}` : empty(c.t('ಎಲ್ಲ ಸರಿಯಾಗಿದೆ', 'All clear'), '')}`));
    }
    const counts = await Promise.all(Object.entries(CHECKS).map(async ([k, x]) => [k, x.name, x.why, x.ids ? new Set(await x.ids()).size : await db.value(`SELECT COUNT(*) ${JOIN} WHERE ${x.where}`, ...x.args)]));
    const poets = [...site.corpus.poets.values()];
    const gaps = [[poets.filter((p) => !p.century).length, 'ಕಾಲ ದಾಖಲಾಗದ ವಚನಕಾರರು', 'Vachanakaras without a period'], [await db.value("SELECT COUNT(*) FROM vachanakaaras WHERE information IS NULL OR trim(information) = ''"), 'ಪರಿಚಯ ಇಲ್ಲದ ವಚನಕಾರರು', 'Vachanakaras without an introduction'], [poets.filter((p) => !p.docs).length, 'ವಚನಗಳಿಲ್ಲದ ವಚನಕಾರರು', 'Vachanakaras without vachanas']];
    return reply.page(page(c, '/admin/quality', c.t('ದತ್ತಾಂಶದ ಗುಣಮಟ್ಟ', 'Data quality'), html`<h1>${c.t('ದತ್ತಾಂಶದ ಗುಣಮಟ್ಟ', 'Data quality')}</h1><p class="lead">${c.t('ಸಂಶೋಧನೆಯ ಅಂಕಿಗಳು ಪಠ್ಯದಷ್ಟೇ ಸರಿಯಾಗಿರುತ್ತವೆ. ಸರಿಪಡಿಸಬೇಕಾದ ದಾಖಲೆಗಳು ಇಲ್ಲಿವೆ.', 'Research figures are only as good as the texts. These records need attention.')}</p>
      <ul class="group group-tall">${[...counts, ['double', ['ಒಂದಕ್ಕಿಂತ ಹೆಚ್ಚು ಬಾರಿ ಇರುವವು', 'Entered more than once'], ['ಅಕ್ಷರಶಃ ಒಂದೇ ಪಠ್ಯ.', 'Word for word the same text.'], (await doubles()).flat().length]].map(([k, name, why, n]) => html`<li><a href="${c.href(`/admin/quality?check=${k}`)}"><span>${c.t(...name)}<small>${c.t(...why)}</small></span><span class="${n ? 'badge' : 'quiet'}">${c.n(n)}</span>${icon('chevron')}</a></li>`)}</ul>
      <h2>${c.t('ವಚನಕಾರರ ವಿವರಗಳು', 'Details of vachanakaras')}</h2><dl class="figures">${gaps.map(([n, kn, en]) => html`<div><dt>${c.t(kn, en)}</dt><dd>${c.n(n)}</dd></div>`)}</dl>`));
  });

  // ---- What people look for

  app.get('/admin/searches', only, async (req, reply) => {
    const { c } = req;
    const sum = 'COALESCE(exact_search_count, 0) + COALESCE(like_search_count, 0)';
    const top = await db.all(`SELECT name, ${sum} AS n FROM word_lists WHERE name > '' ORDER BY n DESC LIMIT 25`);
    const lately = await db.all(`SELECT name, ${sum} AS n, updated_at FROM word_lists WHERE name > '' ORDER BY updated_at DESC, id DESC LIMIT 25`);
    const often = await db.all(`SELECT name, ${sum} AS n FROM word_lists WHERE name > '' ORDER BY n DESC LIMIT 3000`);
    const missing = often.filter((w) => isKannada(w.name) && !site.corpus.search(w.name).hits.length).slice(0, 25);
    const list = (title, rows, note) => html`<section>${bars(title, [c.t('ಪದ', 'Word'), c.t('ಪಟ್ಟಿ', 'Bar'), c.t('ಹುಡುಕಾಟಗಳು', 'Searches')], rows.map((r) => ({ label: r.name, href: c.href(`/vachanas?vachana=${encodeURIComponent(r.name)}`), value: r.n, text: c.n(r.n) })), 'kn')}${note ? html`<p class="quiet">${note}</p>` : ''}</section>`;
    return reply.page(page(c, '/admin/searches', c.t('ಹುಡುಕಾಟಗಳು', 'Searches'), html`${head(c.t('ಹುಡುಕಾಟಗಳು', 'Searches'), html`<a class="button button-plain" href="${c.href('/admin/searches.csv')}" download>${icon('download')}CSV</a>`)}<p class="lead">${c.t(`${c.n(await db.value('SELECT COUNT(*) FROM word_lists'))} ಬೇರೆ ಬೇರೆ ಪದಗಳನ್ನು ಹುಡುಕಲಾಗಿದೆ.`, `${c.n(await db.value('SELECT COUNT(*) FROM word_lists'))} different words have been searched for.`)}</p>
      <div class="split">${list(c.t('ಹೆಚ್ಚು ಹುಡುಕಿದವು', 'Most searched'), top)}${list(c.t('ಹುಡುಕಿದರೂ ಸಿಗದವು', 'Searched but not found'), missing, c.t('ಕಾಗುಣಿತದ ವ್ಯತ್ಯಾಸ ಅಥವಾ ಸಂಗ್ರಹದ ಕೊರತೆಯ ಸೂಚನೆ.', 'A sign of spelling differences or of gaps in the collection.'))}</div>
      <h2>${c.t('ಇತ್ತೀಚಿನವು', 'Latest')}</h2><p class="chips" lang="kn">${lately.map((r) => html`<a class="chip" href="${c.href(`/vachanas?vachana=${encodeURIComponent(r.name)}`)}">${r.name}</a> `)}</p>`));
  });
  app.get('/admin/searches.csv', only, async (req, reply) => download(reply, 'searches.csv', 'text/csv', csv([['word', 'whole word', 'part of word', 'last searched'], ...(await db.all("SELECT * FROM word_lists WHERE name > '' ORDER BY COALESCE(exact_search_count, 0) + COALESCE(like_search_count, 0) DESC")).map((r) => [r.name, r.exact_search_count, r.like_search_count, r.updated_at])])));

  // ---- Pages, activity, reminders, downloads

  app.get('/admin/pages', only, async (req, reply) => {
    const { c } = req;
    const own = new Set((await db.all("SELECT slug, locale FROM static_pages WHERE body > ''")).map((p) => `${p.slug}.${p.locale}`));
    return reply.page(page(c, '/admin/pages', c.t('ಪುಟಗಳು', 'Pages'), html`<h1>${c.t('ಪುಟಗಳು', 'Pages')}</h1><p class="lead">${c.t('ಇಲ್ಲಿ ಬರೆದ ಪಠ್ಯ ತಾಣದ ಮೂಲ ಪಠ್ಯದ ಬದಲು ಕಾಣುತ್ತದೆ. ಖಾಲಿ ಬಿಟ್ಟರೆ ಮೂಲ ಪಠ್ಯ ಮರಳುತ್ತದೆ.', 'Text written here replaces the built-in text of the page. Leave it empty to bring the built-in text back.')}</p><ul class="group">${PAGES.filter(([slug]) => slug !== 'terms' || site.literature.terms).flatMap(([slug, kn, en]) => ['kn', 'en'].map((l) => html`<li><a href="${c.href(`/admin/pages/${slug}.${l}`)}"><span>${c.t(kn, en)}, ${l === 'kn' ? 'ಕನ್ನಡ' : 'English'}</span><span class="quiet">${own.has(`${slug}.${l}`) ? c.t('ನಿಮ್ಮ ಪಠ್ಯ', 'Your text') : c.t('ಮೂಲ ಪಠ್ಯ', 'Built-in text')}</span>${icon('chevron')}</a></li>`))}</ul>`));
  });
  const pageId = (s) => { const [slug, locale] = String(s).split('.'); return PAGES.some(([p]) => p === slug) && ['kn', 'en'].includes(locale) ? { slug, locale } : null; };
  const ownPage = ({ slug, locale }) => db.get('SELECT * FROM static_pages WHERE slug = ? AND locale = ?', slug, locale);
  app.get('/admin/pages/:page', only, async (req, reply) => {
    const { c } = req;
    const id = pageId(req.params.page);
    if (!id) return reply.callNotFound();
    const p = await ownPage(id);
    const [, kn, en, path] = PAGES.find(([s]) => s === id.slug);
    return reply.page(page(c, '/admin/pages', c.t(kn, en), html`<p><a class="backlink" href="${c.href('/admin/pages')}">${icon('back')}${c.t('ಪುಟಗಳು', 'Pages')}</a></p><h1>${c.t(kn, en)}, ${id.locale === 'kn' ? 'ಕನ್ನಡ' : 'English'}</h1><form method="post" action="${c.href(`/admin/pages/${id.slug}.${id.locale}`)}" class="stack" data-guard><input type="hidden" name="seen" value="${seenHash(p, PAGE_FIELDS)}"><label class="field"><span>${c.t('ಶೀರ್ಷಿಕೆ', 'Title')}</span><input name="title" value="${p?.title}" maxlength="200" data-ime></label><label class="field"><span>${c.t('ಪಠ್ಯ', 'Text')}</span><textarea name="body" rows="18" maxlength="50000" data-ime>
${p?.body}</textarea><small>${c.t('ಖಾಲಿ ಸಾಲು ಹೊಸ ಪ್ಯಾರಾ. ## ಶೀರ್ಷಿಕೆ. - ಪಟ್ಟಿ. ವೆಬ್ ವಿಳಾಸಗಳು ತಾವಾಗಿಯೇ ಕೊಂಡಿಯಾಗುತ್ತವೆ.', 'An empty line starts a paragraph, ## a heading, - a list. Web addresses become links by themselves.')}</small></label><div class="actions"><button class="button">${c.t('ಉಳಿಸು', 'Save')}</button><a class="button button-plain" href="${id.locale === 'en' ? `/en${path}` : path}">${c.t('ಪುಟ ನೋಡಿ', 'View page')}</a></div></form>`));
  });
  app.post('/admin/pages/:page', only, async (req, reply) => {
    const { c, body } = req;
    const id = pageId(req.params.page);
    if (!id) return reply.callNotFound();
    const p = await ownPage(id);
    const row = { title: squish(body.title).slice(0, 200), body: String(body.body ?? '').replace(/\r\n?/g, '\n').trim().slice(0, 50000) };
    const at = `/admin/pages/${id.slug}.${id.locale}`;
    if (body.seen !== seenHash(p, PAGE_FIELDS)) return reply.code(409).page(page(c, '/admin/pages', c.t('ಬದಲಾವಣೆ', 'Changed meanwhile'), conflict(c, { fields: [['title', c.t('ಶೀರ್ಷಿಕೆ', 'Title')], ['body', c.t('ಪಠ್ಯ', 'Text')]], theirs: p ?? {}, mine: row, action: c.href(at), hidden: {}, link: c.href(at) })));
    if (p) await db.update('static_pages', p.id, row); else await db.insert('static_pages', { ...id, ...row });
    await site.log(c.user, 'update', 'StaticPage', p?.id ?? null, id);
    await site.changed();
    return back(c, reply, at, 'ಉಳಿಸಲಾಗಿದೆ.', 'Saved.');
  });

  app.get('/admin/activities', only, async (req, reply) => {
    const { c } = req;
    const at = pageNumber(req.query);
    const who = Number(req.query.who) || null;
    const total = await db.value(`SELECT COUNT(*) FROM activities ${who ? 'WHERE owner_id = ?' : ''}`, ...(who ? [who] : []));
    const people = await db.all('SELECT id, name FROM users ORDER BY name LIMIT 500');
    return reply.page(page(c, '/admin/activities', c.t('ಚಟುವಟಿಕೆ', 'Activity'), html`<h1>${c.t('ಚಟುವಟಿಕೆ', 'Activity')}</h1><form class="filters">${select('who', c.t('ಯಾರು', 'Who'), [['', c.t('ಎಲ್ಲರೂ', 'Everyone')], ...people.map((u) => [u.id, u.name])], who)}<button class="button">${c.t('ತೋರಿಸು', 'Show')}</button></form>${activity(c, await (who ? recent(100, (at - 1) * 100, 'WHERE a.owner_id = ?', who) : recent(100, (at - 1) * 100)))}${pager(c, at, total, 100)}`));
  });
  app.get('/admin/donation_reminders', only, async (req, reply) => {
    const { c } = req;
    const rows = await db.all('SELECT * FROM donation_reminders ORDER BY id DESC');
    if (req.query.format === 'csv') return download(reply, 'donation-reminders.csv', 'text/csv', csv([['email', 'phone', 'source', 'date'], ...rows.map((r) => [r.email, r.phone, r.source, r.created_at])]));
    return reply.page(page(c, '/admin/donation_reminders', c.t('ಕೊಡುಗೆಯ ನೆನಪುಗಳು', 'Donation reminders'), html`${head(c.t('ಕೊಡುಗೆಯ ನೆನಪುಗಳು', 'Donation reminders'), rows.length ? html`<a class="button button-plain" href="${c.with({ format: 'csv' })}" download>${icon('download')}CSV</a>` : '')}${rows.length ? table([c.t('ಇಮೇಲ್', 'Email'), c.t('ದೂರವಾಣಿ', 'Phone'), c.t('ದಿನಾಂಕ', 'Date'), ''], rows.map((r) => html`<tr><th scope="row">${r.email}</th><td>${r.phone}</td><td>${c.date(r.created_at)}</td><td>${post(c, `/admin/donation_reminders/${r.id}/delete`, c.t('ಅಳಿಸು', 'Delete'), { danger: true, confirm: c.t('ಈ ವಿಳಾಸವನ್ನು ಅಳಿಸಬೇಕೇ?', 'Delete this address?') })}</td></tr>`)) : empty(c.t('ಯಾರೂ ನೆನಪಿಸಲು ಕೇಳಿಲ್ಲ', 'No one has asked for a reminder'), '')}`));
  });
  app.post('/admin/donation_reminders/:id/delete', only, async (req, reply) => {
    await db.run('DELETE FROM donation_reminders WHERE id = ?', Number(req.params.id) || 0);
    return back(req.c, reply, '/admin/donation_reminders', 'ಅಳಿಸಲಾಗಿದೆ.', 'Deleted.');
  });
  app.get('/admin/exports', only, async (req, reply) => {
    const { c } = req;
    const files = [['/admin/exports/vachanas.csv', 'ಎಲ್ಲ ವಚನಗಳು (CSV)', 'All vachanas (CSV)'], ['/admin/exports/vachanas.zip', 'ವಚನಕಾರರಿಗೊಂದು ಕಡತ (ZIP)', 'One file per vachanakara (ZIP)'], ['/admin/exports/vachanakaaras.csv', 'ವಚನಕಾರರ ಪಟ್ಟಿ (CSV)', 'List of vachanakaras (CSV)'], ['/admin/glossaries.csv', 'ಪದಕೋಶ (CSV)', 'Glossary (CSV)'], ['/admin/exports/words.csv', 'ಎಲ್ಲ ಪದಗಳು (CSV)', 'All words (CSV)'], ['/admin/exports/words-by-vachanakaara.csv', 'ವಚನಕಾರರ ಪ್ರಕಾರ ಪದಗಳು (CSV)', 'Words by vachanakara (CSV)'], ['/admin/searches.csv', 'ಹುಡುಕಿದ ಪದಗಳು (CSV)', 'Searched words (CSV)']];
    return reply.page(page(c, '/admin/exports', c.t('ಡೌನ್‌ಲೋಡ್', 'Downloads'), html`<h1>${c.t('ಡೌನ್‌ಲೋಡ್', 'Downloads')}</h1><ul class="group">${files.map(([p, kn, en]) => html`<li><a href="${c.href(p)}" download><span>${c.t(kn, en)}</span>${icon('download')}</a></li>`)}</ul>`));
  });
  app.get('/admin/exports/vachanas.csv', only, async (req, reply) => download(reply, 'vachanas.csv', 'text/csv',
    csv([['id', 'number', 'vachanakaara', 'vachana'], ...(await db.all(`${VACHANAS} > 0 ORDER BY v.id`)).map((v) => [v.id, v.vachanaid, v.poet, verse(v.vachana)])])));
  app.get('/admin/exports/vachanakaaras.csv', only, async (req, reply) => download(reply, 'vachanakaaras.csv', 'text/csv', csv([['id', 'name', 'signature', 'period', 'vachanas', 'birth place', 'parents', 'spouse'],
    ...(await db.all('SELECT * FROM vachanakaaras ORDER BY id')).map((p) => [p.id, p.name, p.ankitha_naama, p.time_period, site.corpus.poets.get(p.id)?.docs ?? 0, p.birth_place, p.parents, p.spouse])])));
  app.get('/admin/exports/vachanas.zip', only, async (req, reply) => {
    const zip = new yazl.ZipFile();
    const by = Map.groupBy(await db.all('SELECT id, vachanaid, vachana, vachanakaara_id FROM vachanas ORDER BY id'), (v) => v.vachanakaara_id);
    for (const p of site.corpus.poets.values()) {
      await new Promise(setImmediate); // let other visitors in between
      zip.addBuffer(Buffer.from(csv([['id', 'number', 'vachana'], ...(by.get(p.id) ?? []).map((v) => [v.id, v.vachanaid, verse(v.vachana)])])), `${p.id}-${(p.name ?? '').replace(/[\\/:*?"<>|]/g, '_')}.csv`);
    }
    zip.end();
    return reply.header('content-disposition', 'attachment; filename="vachanas-by-vachanakaara.zip"').type('application/zip').send(zip.outputStream);
  });
  app.get('/admin/exports/words.csv', only, async (req, reply) => {
    const { rows } = site.corpus.frequencies({ sort: 'word', limit: Infinity });
    return download(reply, 'KeyWord.csv', 'text/csv', csv([['word', 'count', 'texts'], ...rows.map((r) => [r.word, r.count, r.docs])]));
  });
  app.get('/admin/exports/words-by-vachanakaara.csv', only, async (req, reply) => {
    const { corpus } = site;
    // One poet at a time, so that other visitors are served in between.
    async function* parts() {
      yield csv([['vachanakaara', 'word', 'count']]);
      for (const p of corpus.poets.values()) {
        await new Promise(setImmediate);
        if (p.tokens) yield csv(corpus.frequencies({ poet: p.id, limit: Infinity }).rows.map((r) => [p.name, r.word, r.count])).slice(1);
      }
    }
    return download(reply, 'KeyWord-vachanakaara.csv', 'text/csv', Readable.from(parts()));
  });
  app.get('/admin/glossaries.csv', only, async (req, reply) => download(reply, 'glossary.csv', 'text/csv', csv([['word', 'meaning'], ...(await site.glossary()).map((g) => [g.word, g.meanings])])));

  // Addresses from the Rails admin.
  const moved = (from, to) => app.get(from, (req, reply) => reply.go(to(req.params), 302));
  moved('/feedbacks', () => '/admin/feedbacks');
  moved('/activities', () => '/admin/activities');
  moved('/users', () => '/admin/users');
  moved('/users/new', () => '/admin/users/new');
  moved('/users/:uid', (p) => `/admin/users/${Number(p.uid) || 0}`);
  moved('/users/:uid/edit', (p) => `/admin/users/${Number(p.uid) || 0}`);
  moved('/users/:uid/assign_new_vachanakaaras', (p) => `/admin/users/${Number(p.uid) || 0}`);
  moved('/admin_panel/static_pages/:id/edit', () => '/admin/pages');
  for (const k of Object.keys(ENTITIES)) {
    moved(`/${k}/new`, () => `/admin/${k}/new`);
    moved(`/${k}/:id/edit`, (p) => `/admin/${k}/${parseInt(p.id, 10) || 0}/edit`);
  }
}
