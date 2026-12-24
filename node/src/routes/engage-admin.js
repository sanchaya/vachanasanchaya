import { seenHash, sideBySide } from '../edit.js';
import { html, icon } from '../html.js';
import { ROLES } from '../security.js';
import { now, squish } from '../text.js';
import { REASONS } from './removal.js';
import { empty, firstLine, pageNumber, pager, segmented, shorten, vachanaPath, verse } from '../views/ui.js';

const SHOWN = [['pending', 'ಕಾಯುತ್ತಿದೆ, ಯಾರಿಗೂ ಕಾಣುವುದಿಲ್ಲ', 'Waiting, nobody sees it'], ['accepted', 'ಎಲ್ಲರಿಗೂ ತೋರಿಸು', 'Shown to everyone'], ['declined', 'ತೋರಿಸಬೇಡ', 'Not shown']];
const status = { name: 'status', label: ['ಸ್ಥಿತಿ', 'Status'], kind: 'choice', options: SHOWN, required: true };
const ASKED = [['pending', 'ಕಾಯುತ್ತಿದೆ', 'Waiting'], ['removed', 'ತೆಗೆಯಲಾಗಿದೆ', 'Removed'], ['kept', 'ಉಳಿಸಿಕೊಳ್ಳಲಾಗಿದೆ', 'Kept']];
const STATE = "CASE x.status WHEN 'accepted' THEN 'ಕಾಣುತ್ತಿದೆ / Shown' WHEN 'declined' THEN 'ತೋರಿಸುವುದಿಲ್ಲ / Not shown' ELSE 'ಕಾಯುತ್ತಿದೆ / Waiting' END";

/** Records that use the common lists and forms of the admin. */
export const ENGAGE_ENTITIES = {
  reading_lists: {
    type: 'ReadingList', name: ['ಓದುವ ಪಟ್ಟಿಗಳು', 'Reading lists'], one: ['ಓದುವ ಪಟ್ಟಿ', 'Reading list'],
    fields: [status, { name: 'title', label: ['ಶೀರ್ಷಿಕೆ', 'Title'], required: true }, { name: 'note', label: ['ವಿದ್ಯಾರ್ಥಿಗಳಿಗೆ ಸೂಚನೆ', 'Note for the students'], kind: 'area' },
      { name: 'vachana_ids', label: ['ವಚನಗಳ ಐಡಿಗಳು (ವಿಳಾಸದಲ್ಲಿರುವ ಸಂಖ್ಯೆ), ಅಲ್ಪವಿರಾಮದಿಂದ ಬೇರ್ಪಡಿಸಿ', 'Ids of the vachanas (the number in the address), separated by commas'], kind: 'area', required: true },
      { name: 'name', label: ['ಮಾಡಿದವರು', 'Made by'], max: 120 }, { name: 'affiliation', label: ['ಸಂಸ್ಥೆ ಅಥವಾ ಊರು', 'Institution or place'], max: 200 }, { name: 'email', label: ['ಇಮೇಲ್ (ಸಾರ್ವಜನಿಕರಿಗೆ ಕಾಣುವುದಿಲ್ಲ)', 'Email (never shown to visitors)'], max: 200 },
      { name: 'credit', label: ['ಹೆಸರು ತೋರಿಸಲು ಒಪ್ಪಿದ್ದಾರೆಯೇ?', 'Did they agree to be named?'], kind: 'choice', options: [['0', 'ಇಲ್ಲ', 'No'], ['1', 'ಹೌದು', 'Yes']], required: true }],
    list: `SELECT x.id, x.title, ${STATE} AS note, NULL AS number FROM reading_lists x`, find: ['x.title', 'x.name'], page: (l) => `/reading-lists/${l.id}`,
  },
  word_meanings: {
    type: 'WordMeaning', name: ['ಸೂಚಿಸಿದ ಅರ್ಥಗಳು', 'Suggested meanings'], one: ['ಸೂಚಿಸಿದ ಅರ್ಥ', 'Suggested meaning'], private: true,
    fields: [status, { name: 'word', label: ['ಪದ', 'Word'], required: true, max: 100 }, { name: 'meaning', label: ['ಅರ್ಥ', 'Meaning'], kind: 'area', required: true },
      { name: 'note', label: ['ಅರ್ಥ ಹೇಗೆ ಗೊತ್ತು (ಸಾರ್ವಜನಿಕರಿಗೆ ಕಾಣುವುದಿಲ್ಲ)', 'How they know it (never shown to visitors)'], kind: 'area' },
      { name: 'name', label: ['ಸೂಚಿಸಿದವರು', 'Suggested by'], max: 120 }, { name: 'affiliation', label: ['ಸಂಸ್ಥೆ ಅಥವಾ ಊರು', 'Institution or place'], max: 200 }, { name: 'email', label: ['ಇಮೇಲ್ (ಸಾರ್ವಜನಿಕರಿಗೆ ಕಾಣುವುದಿಲ್ಲ)', 'Email (never shown to visitors)'], max: 200 },
      { name: 'credit', label: ['ಹೆಸರು ತೋರಿಸಲು ಒಪ್ಪಿದ್ದಾರೆಯೇ?', 'Did they agree to be named?'], kind: 'choice', options: [['0', 'ಇಲ್ಲ', 'No'], ['1', 'ಹೌದು', 'Yes']], required: true }],
    list: `SELECT x.id, x.word AS title, ${STATE} AS note, NULL AS number FROM word_meanings x`, find: ['x.word', 'x.name'], page: (m) => `${m.status === 'accepted' ? '/glossaries?q=' : '/vachanas?vachana='}${encodeURIComponent(m.word)}`,
  },
  removal_requests: {
    type: 'RemovalRequest', name: ['ತೆಗೆದುಹಾಕಲು ಮನವಿಗಳು', 'Requests for removal'], one: ['ಮನವಿ', 'Request'], private: true,
    fields: [{ name: 'status', label: ['ಸ್ಥಿತಿ (ವಿಷಯವನ್ನು ಅದರ ಪುಟದಲ್ಲಿ ನೀವೇ ತೆಗೆಯಬೇಕು)', 'Status (you remove the item itself on its own page)'], kind: 'choice', options: ASKED, required: true },
      { name: 'item', label: ['ಯಾವುದನ್ನು ತೆಗೆಯಬೇಕು', 'What should be removed'], kind: 'area', required: true }, { name: 'reason', label: ['ಕಾರಣ', 'Reason'], kind: 'choice', options: REASONS, required: true },
      { name: 'details', label: ['ವಿವರಣೆ', 'Explanation'], kind: 'area', required: true }, { name: 'name', label: ['ಕೇಳಿದವರು', 'Asked by'], max: 120, required: true }, { name: 'email', label: ['ಇಮೇಲ್ (ಸಾರ್ವಜನಿಕರಿಗೆ ಕಾಣುವುದಿಲ್ಲ)', 'Email (never shown to visitors)'], max: 200 },
      { name: 'decision', label: ['ಏನು ಮಾಡಲಾಯಿತು, ಏಕೆ (ಸಾರ್ವಜನಿಕರಿಗೆ ಕಾಣುವುದಿಲ್ಲ)', 'What was done and why (never shown to visitors)'], kind: 'area' }],
    list: "SELECT x.id, x.item AS title, CASE x.status WHEN 'removed' THEN 'ತೆಗೆಯಲಾಗಿದೆ / Removed' WHEN 'kept' THEN 'ಉಳಿಸಿಕೊಳ್ಳಲಾಗಿದೆ / Kept' ELSE 'ಕಾಯುತ್ತಿದೆ / Waiting' END AS note, NULL AS number FROM removal_requests x", find: ['x.item', 'x.name', 'x.email'],
  },
  weekly_words: {
    type: 'WeeklyWord', name: ['ವಾರದ ಪದ', 'Word of the week'], one: ['ವಾರದ ಪದ', 'Word of the week'],
    fields: [{ name: 'week', label: ['ಆ ವಾರದ ಯಾವುದಾದರೂ ದಿನ', 'Any day of that week'], kind: 'date', required: true }, { name: 'word', label: ['ಪದ', 'Word'], required: true, max: 100 }, { name: 'note', label: ['ಟಿಪ್ಪಣಿ', 'Note in Kannada'], kind: 'area' }, { name: 'note_en', label: ['ಟಿಪ್ಪಣಿ, ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ', 'Note in English'], kind: 'area' }],
    list: 'SELECT x.id, x.word AS title, x.week AS note, NULL AS number FROM weekly_words x', find: ['x.word', 'x.week'], page: (w) => `/word-of-the-week/${w.week}`,
  },
  voices: {
    type: 'Voice', name: ['ಅಭಿಪ್ರಾಯ ಮತ್ತು ಸಹಭಾಗಿಗಳು', 'Reviews and partners'], one: ['ಅಭಿಪ್ರಾಯ ಅಥವಾ ಸಹಭಾಗಿ', 'Review or partner'],
    fields: [status, { name: 'kind', label: ['ವಿಧ', 'Kind'], kind: 'choice', options: [['review', 'ಅಭಿಪ್ರಾಯ', 'Review'], ['partner', 'ಸಹಭಾಗಿ ಸಂಸ್ಥೆ', 'Partner']], required: true },
      { name: 'name', label: ['ಹೆಸರು', 'Name'], required: true }, { name: 'name_en', label: ['ಹೆಸರು, ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ', 'Name in English'] },
      { name: 'permission', label: ['ಅನುಮತಿ: ಯಾರು, ಯಾವಾಗ, ಹೇಗೆ ಒಪ್ಪಿದರು (ಸಾರ್ವಜನಿಕರಿಗೆ ಕಾಣುವುದಿಲ್ಲ)', 'Permission: who agreed, when and how (never shown to visitors)'], required: true },
      { name: 'text', label: ['ಅವರ ಮಾತು, ಅಥವಾ ಸಹಭಾಗಿತ್ವದ ವಿವರ', 'Their words, or what the partner does'], kind: 'area' }, { name: 'text_en', label: ['ಅದೇ, ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ', 'The same in English'], kind: 'area' },
      { name: 'role', label: ['ಹುದ್ದೆ ಮತ್ತು ಸಂಸ್ಥೆ', 'Position and institution'] }, { name: 'role_en', label: ['ಅದೇ, ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ', 'The same in English'] },
      { name: 'url', label: ['ಜಾಲತಾಣ', 'Website'], kind: 'url' }, { name: 'logo_url', label: ['ಲಾಂಛನ ಅಥವಾ ಭಾವಚಿತ್ರದ ವಿಳಾಸ', 'Address of a logo or portrait'], kind: 'url' }, { name: 'position', label: ['ಕ್ರಮ', 'Order'], kind: 'number' }],
    list: `SELECT x.id, x.name AS title, ${STATE} AS note, NULL AS number FROM voices x`, find: ['x.name', 'x.name_en'], page: (w) => (w.status === 'accepted' ? '/reviews' : '/admin/voices'),
  },
  theses: {
    type: 'Thesis', name: ['ಸಂಶೋಧನ ಪ್ರಬಂಧಗಳು', 'Theses'], one: ['ಪ್ರಬಂಧ', 'Thesis'],
    fields: [{ name: 'title', label: ['ಶೀರ್ಷಿಕೆ', 'Title'], kind: 'area', required: true }, { name: 'title_en', label: ['ಶೀರ್ಷಿಕೆ, ಲ್ಯಾಟಿನ್ ಅಕ್ಷರಗಳಲ್ಲಿ ಅಥವಾ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ', 'Title in Latin letters or English'], kind: 'area' }, { name: 'author', label: ['ಸಂಶೋಧಕರು', 'Researcher'] },
      { name: 'degree', label: ['ಪದವಿ', 'Degree'], kind: 'choice', options: [['PhD', 'ಪಿಎಚ್.ಡಿ', 'PhD'], ['MPhil', 'ಎಂ.ಫಿಲ್', 'MPhil']], required: true }, { name: 'university', label: ['ವಿಶ್ವವಿದ್ಯಾಲಯ', 'University'] }, { name: 'published_year', label: ['ವರ್ಷ', 'Year'], max: 10 },
      { name: 'topics', label: ['ವಿಷಯಗಳು, ಅಲ್ಪವಿರಾಮದಿಂದ ಬೇರ್ಪಡಿಸಿ. ವಚನಕಾರರ ಹೆಸರನ್ನು ತಾಣದಲ್ಲಿರುವಂತೆಯೇ ಬರೆಯಿರಿ', 'Subjects, separated by commas. Write a vachanakara as on this site'], kind: 'area' },
      { name: 'about', label: ['ವಚನ ಸಾಹಿತ್ಯವೇ ಮುಖ್ಯ ವಿಷಯವೇ?', 'Is vachana literature the main subject?'], kind: 'choice', options: [['1', 'ಹೌದು', 'Yes'], ['0', 'ಇಲ್ಲ, ಸಂಬಂಧಿಸಿದ ವಿಷಯ', 'No, a related subject']], required: true }, { name: 'read_url', label: ['ಓದುವ ವಿಳಾಸ', 'Address to read it'], kind: 'url' }],
    list: 'SELECT x.id, x.title, x.author AS note, NULL AS number FROM theses x', find: ['x.title', 'x.title_en', 'x.author'], page: () => '/theses',
  },
  citing_works: {
    type: 'CitingWork', name: ['ತಾಣ ಬಳಸಿದ ಸಂಶೋಧನೆ', 'Research that cites us'], one: ['ಕೃತಿ', 'Work'],
    fields: [status, { name: 'title', label: ['ಶೀರ್ಷಿಕೆ', 'Title'], kind: 'area', required: true }, { name: 'authors', label: ['ಲೇಖಕರು', 'Authors'] }, { name: 'venue', label: ['ಪತ್ರಿಕೆ, ಪುಸ್ತಕ ಅಥವಾ ವಿಶ್ವವಿದ್ಯಾಲಯ', 'Journal, book or university'] }, { name: 'published_year', label: ['ವರ್ಷ', 'Year'] },
      { name: 'url', label: ['ವಿಳಾಸ, ಸಾಧ್ಯವಾದರೆ DOI', 'Address, a DOI if there is one'], kind: 'url' }, { name: 'note', label: ['ತಾಣವನ್ನು ಹೇಗೆ ಬಳಸಿದ್ದಾರೆ', 'How it uses the site'], kind: 'area' }, { name: 'note_en', label: ['ಅದೇ, ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ', 'The same in English'], kind: 'area' }],
    list: `SELECT x.id, x.title, ${STATE} AS note, NULL AS number FROM citing_works x`, find: ['x.title', 'x.authors'], page: () => '/cited-by',
  },
};
export const ENGAGE_NAV = [
  ['/admin/suggestions', 'ಸೂಚಿಸಿದ ತಿದ್ದುಪಡಿಗಳು', 'Suggested corrections', 'edit'], ['/admin/word_meanings', 'ಸೂಚಿಸಿದ ಅರ್ಥಗಳು', 'Suggested meanings', 'note'], ['/admin/reading_lists', 'ಓದುವ ಪಟ್ಟಿಗಳು', 'Reading lists', 'list'], ['/admin/weekly_words', 'ವಾರದ ಪದ', 'Word of the week', 'spark'], ['/admin/removal_requests', 'ತೆಗೆದುಹಾಕಲು ಮನವಿಗಳು', 'Requests for removal', 'shield'],
  ['/admin/voices', 'ಅಭಿಪ್ರಾಯ ಮತ್ತು ಸಹಭಾಗಿಗಳು', 'Reviews and partners', 'heart'], ['/admin/citing_works', 'ತಾಣ ಬಳಸಿದ ಸಂಶೋಧನೆ', 'Research that cites us', 'quote'], ['/admin/theses', 'ಸಂಶೋಧನ ಪ್ರಬಂಧಗಳು', 'Theses', 'book'],
];

/** Corrections that readers suggest. Administrators and publishers decide, because accepting one publishes it. */
export function suggestionRoutes(app, site, { page, post }) {
  const { db } = site;
  const may = { preHandler: app.only(ROLES.admin, ROLES.publisher) };
  const HOME = '/admin/suggestions';
  const TABS = { pending: ['ಹೊಸವು', 'New'], accepted: ['ಒಪ್ಪಿದವು', 'Accepted'], declined: ['ಒಪ್ಪದವು', 'Declined'] };
  const FIND = 'SELECT s.*, v.vachana, v.vachanaid, v.id AS there, p.name AS poet, u.name AS reviewer FROM suggestions s LEFT JOIN vachanas v ON v.id = s.vachana_id LEFT JOIN vachanakaaras p ON p.id = v.vachanakaara_id LEFT JOIN users u ON u.id = s.reviewer_id';

  app.get(HOME, may, async (req, reply) => {
    const { c } = req;
    const show = TABS[req.query.show] ? req.query.show : 'pending';
    const at = pageNumber(req.query);
    const total = await db.value('SELECT COUNT(*) FROM suggestions WHERE status = ?', show);
    const rows = await db.all(`${FIND} WHERE s.status = ? ORDER BY s.id ${show === 'pending' ? '' : 'DESC'} LIMIT 50 OFFSET ?`, show, (at - 1) * 50);
    return reply.page(page(c, HOME, c.t('ಸೂಚಿಸಿದ ತಿದ್ದುಪಡಿಗಳು', 'Suggested corrections'), html`<h1>${c.t('ಸೂಚಿಸಿದ ತಿದ್ದುಪಡಿಗಳು', 'Suggested corrections')}</h1>${segmented(c.t('ಸ್ಥಿತಿ', 'Status'), Object.entries(TABS).map(([k, n]) => [c.t(...n), c.with({ show: k === 'pending' ? null : k, page: null }), k === show]))}<p class="count">${c.n(total)}</p>
      ${rows.length ? html`<ul class="group group-tall">${rows.map((s) => html`<li><a href="${c.href(`${HOME}/${s.id}`)}"><span><span lang="kn">${shorten(firstLine(s.old_text), 70)}</span><small>${s.poet ?? ''}${s.name ? ` · ${s.name}` : ''}${s.comment ? ` · ${shorten(squish(s.comment), 80)}` : ''}</small></span><span class="quiet">${c.date(s.created_at)}</span>${icon('chevron')}</a></li>`)}</ul>${pager(c, at, total, 50)}` : empty(c.t('ಇಲ್ಲಿ ಏನೂ ಇಲ್ಲ', 'Nothing here'), c.t('ಓದುಗರು ವಚನದ ಪುಟದಿಂದ ಕಳುಹಿಸಿದ ತಿದ್ದುಪಡಿಗಳು ಇಲ್ಲಿ ಬರುತ್ತವೆ.', 'Corrections that readers send from the page of a vachana arrive here.'))}`));
  });

  app.get(`${HOME}/:id`, may, async (req, reply) => {
    const { c } = req;
    const s = await db.get(`${FIND} WHERE s.id = ?`, Number(req.params.id) || 0);
    if (!s) return reply.callNotFound();
    const current = verse(s.vachana);
    const waiting = s.status === 'pending';
    const credit = Number(s.credit) === 1;
    const naming = html`<label class="check"><input type="checkbox" name="credit" value="1"${credit ? html` checked` : html` disabled`}> <span>${credit ? c.t('ಹೆಸರು ತೋರಿಸಿ (ಅವರು ಒಪ್ಪಿದ್ದಾರೆ)', 'Show the name (they agreed)') : c.t('ಹೆಸರು ತೋರಿಸಲು ಅವರು ಕೇಳಿಲ್ಲ', 'They did not ask to be named')}</span></label>
      ${credit ? html`<div class="filters"><label class="field"><span>${c.t('ತೋರಿಸುವ ಹೆಸರು', 'Name to show')}</span><input name="name" maxlength="120" value="${s.name}"></label><label class="field"><span>${c.t('ಸಂಸ್ಥೆ ಅಥವಾ ಊರು', 'Institution or place')}</span><input name="affiliation" maxlength="200" value="${s.affiliation}"></label></div>` : ''}`;
    return reply.page(page(c, HOME, c.t('ಸೂಚಿಸಿದ ತಿದ್ದುಪಡಿ', 'Suggested correction'), html`<p><a class="backlink" href="${c.href(HOME)}">${icon('back')}${c.t('ಪಟ್ಟಿಗೆ', 'Back to the list')}</a></p><h1 lang="kn">${shorten(firstLine(s.old_text), 60)}</h1>
      <p>${s.there ? html`<a lang="kn" href="${c.href(vachanaPath({ id: s.vachana_id, vachana: s.vachana }))}">${s.poet}${s.vachanaid ? ` ${c.n(s.vachanaid)}` : ''}</a>` : c.t('ಈ ವಚನ ಈಗ ಇಲ್ಲ', 'This vachana is gone')} <span class="quiet">${s.name || c.t('ಹೆಸರು ನೀಡಿಲ್ಲ', 'No name given')}${s.affiliation ? `, ${s.affiliation}` : ''}${s.email ? html`, <a href="mailto:${s.email}">${s.email}</a>` : ''}, ${c.date(s.created_at)}</span></p>
      ${!waiting ? html`<p class="notice">${c.t(...TABS[s.status])}: ${s.reviewer}, ${c.date(s.reviewed_at)}</p>` : ''}
      ${s.source ? html`<p><b>${c.t('ಆಧಾರ', 'Source')}:</b> ${s.source}</p>` : ''}${s.comment ? html`<blockquote class="prose">${s.comment}</blockquote>` : ''}
      ${waiting && s.there && current !== verse(s.old_text) ? html`<p class="notice notice-bad">${c.t('ಇದನ್ನು ಕಳುಹಿಸಿದ ನಂತರ ವಚನ ಬದಲಾಗಿದೆ. ಕೆಳಗಿನ ಪಠ್ಯವನ್ನು ಈಗಿನದರೊಂದಿಗೆ ಹೋಲಿಸಿ.', 'The vachana has changed since this was sent. Compare the text below with the current one.')}</p>` : ''}
      ${s.text ? sideBySide(c, waiting ? current : verse(s.old_text), s.text, [waiting ? c.t('ಈಗಿರುವ ಪಠ್ಯ', 'Current text') : c.t('ಮೊದಲಿನ ಪಠ್ಯ', 'Text before'), c.t('ಸೂಚಿಸಿದ ಪಠ್ಯ', 'Suggested text')]) : html`<p class="quiet">${c.t('ಪಠ್ಯದ ಬದಲಾವಣೆ ಸೂಚಿಸಿಲ್ಲ, ವಿವರಣೆ ಮಾತ್ರ ಇದೆ.', 'No change to the text was suggested, only the explanation.')}</p>`}
      ${waiting && s.there ? html`<form method="post" action="${c.href(`${HOME}/${s.id}`)}" class="stack" data-guard><input type="hidden" name="seen" value="${seenHash(s, ['vachana'])}">
        <label class="field"><span>${c.t('ಪ್ರಕಟವಾಗುವ ಪಠ್ಯ. ಬೇಕಿದ್ದರೆ ಇಲ್ಲಿ ತಿದ್ದಿ', 'Text that will be published. Change it here if needed')}</span><textarea name="text" lang="kn" class="verse" rows="12" maxlength="20000" required data-ime>
${s.text ?? current}</textarea></label>${naming}
        <div class="actions"><button class="button" name="to" value="accepted">${c.t('ಒಪ್ಪಿ ಪ್ರಕಟಿಸು', 'Accept and publish')}</button><button class="button button-plain" name="to" value="declined">${c.t('ಒಪ್ಪಬೇಡ', 'Decline')}</button></div></form>` : ''}
      ${s.status === 'accepted' && credit ? html`<form method="post" action="${c.href(`${HOME}/${s.id}/credit`)}" class="stack">${naming}<button class="button button-plain">${c.t('ಹೆಸರನ್ನು ಉಳಿಸು', 'Save the name')}</button></form>` : ''}
      <div class="actions">${s.status === 'declined' ? post(c, `${HOME}/${s.id}/reopen`, c.t('ಮತ್ತೆ ತೆರೆ', 'Reopen')) : ''}${post(c, `${HOME}/${s.id}/delete`, c.t('ಸೂಚನೆಯನ್ನು ಅಳಿಸು', 'Delete the suggestion'), { danger: true, confirm: c.t('ಈ ಸೂಚನೆ ಮತ್ತು ಕಳುಹಿಸಿದವರ ವಿವರಗಳನ್ನು ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಬೇಕೇ? ವಚನದ ಪಠ್ಯ ಬದಲಾಗುವುದಿಲ್ಲ.', 'Delete this suggestion and the details of its sender for good? The text of the vachana stays as it is.') })}</div>`));
  });

  /** The sender's agreement can be withdrawn here but never given. */
  const named = (s, b) => (Number(s.credit) === 1 && b.credit === '1' && squish(b.name) ? { credit: 1, name: squish(b.name).slice(0, 120), affiliation: squish(b.affiliation).slice(0, 200) || null } : { credit: 0 });
  app.post(`${HOME}/:id`, may, async (req, reply) => {
    const { c } = req;
    const b = req.body ?? {};
    const s = await db.get('SELECT * FROM suggestions WHERE id = ?', Number(req.params.id) || 0);
    if (!s) return reply.callNotFound();
    const again = (kn, en) => reply.flash(c.t(kn, en), 'error').go(`${HOME}/${s.id}`);
    if (s.status !== 'pending') return again('ಇದನ್ನು ಈಗಾಗಲೇ ನೋಡಲಾಗಿದೆ.', 'This one has already been decided.');
    const decided = { status: b.to === 'accepted' ? 'accepted' : 'declined', reviewer_id: c.user.id, reviewed_at: now() };
    if (b.to !== 'accepted') {
      await db.update('suggestions', s.id, decided);
      return reply.flash(c.t('ಒಪ್ಪಲಿಲ್ಲ ಎಂದು ಗುರುತಿಸಲಾಗಿದೆ.', 'Marked as declined.')).go(HOME);
    }
    const v = await db.get('SELECT * FROM vachanas WHERE id = ?', s.vachana_id);
    const text = String(b.text ?? '').replace(/\r\n?/g, '\n').trim().slice(0, 20000);
    if (!v || !text) return again('ವಚನ ಖಾಲಿ ಇರಬಾರದು.', 'The vachana cannot be empty.');
    if (b.seen !== seenHash(v, ['vachana'])) return again('ವಚನ ಈಗಷ್ಟೇ ಬದಲಾಗಿದೆ. ಮತ್ತೆ ನೋಡಿ ನಿರ್ಧರಿಸಿ.', 'The vachana has just changed. Look again before deciding.');
    const edited = text !== verse(v.vachana);
    const patch = db.updating('suggestions', s.id, { ...decided, ...named(s, b) });
    // Both or neither: the text with its history, and the decision.
    if (!(edited ? await db.saveVachana(v.id, { vachana: text }, { userId: c.user.id, old: v, also: [patch] }) : await db.batch([patch]))) return again('ವಚನ ಈಗಷ್ಟೇ ಬದಲಾಗಿದೆ. ಮತ್ತೆ ನೋಡಿ ನಿರ್ಧರಿಸಿ.', 'The vachana has just changed. Look again before deciding.');
    await site.log(c.user, 'approve', 'Suggestion', s.id);
    await site.changed(edited);
    return reply.flash(edited ? c.t('ತಿದ್ದುಪಡಿ ಪ್ರಕಟವಾಗಿದೆ. ಹಳೆಯ ಪಠ್ಯ ಇತಿಹಾಸದಲ್ಲಿದೆ.', 'The correction is published. The earlier text is in the history.') : c.t('ಒಪ್ಪಲಾಗಿದೆ. ಪಠ್ಯ ಬದಲಾಗಿಲ್ಲ.', 'Accepted. The text did not change.')).go(HOME);
  });
  app.post(`${HOME}/:id/credit`, may, async (req, reply) => {
    const s = await db.get("SELECT * FROM suggestions WHERE id = ? AND status = 'accepted'", Number(req.params.id) || 0);
    if (!s) return reply.callNotFound();
    await db.update('suggestions', s.id, named(s, req.body ?? {}));
    await site.changed();
    return reply.flash(req.c.t('ಉಳಿಸಲಾಗಿದೆ.', 'Saved.')).go(`${HOME}/${s.id}`);
  });
  app.post(`${HOME}/:id/reopen`, may, async (req, reply) => {
    await db.run("UPDATE suggestions SET status = 'pending' WHERE id = ? AND status = 'declined'", Number(req.params.id) || 0);
    return reply.go(`${HOME}/${Number(req.params.id) || 0}`);
  });
  app.post(`${HOME}/:id/delete`, may, async (req, reply) => {
    await db.run('DELETE FROM suggestions WHERE id = ?', Number(req.params.id) || 0);
    await site.log(req.c.user, 'delete', 'Suggestion', Number(req.params.id) || 0);
    await site.changed();
    return reply.flash(req.c.t('ಅಳಿಸಲಾಗಿದೆ.', 'Deleted.')).go(HOME);
  });
}
