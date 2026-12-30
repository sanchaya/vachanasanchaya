import { addDays, byline, guard, listIds, monday, seed, sender, senderFields, suspicion, weeklyWord } from '../engage.js';
import { html, icon, raw } from '../html.js';
import { shareAddress } from '../share.js';
import { fold, isKannada, istDate, latin, squish, tokens, wordKey } from '../text.js';
import { archiveName, cover, readAddress } from '../books.js';
import { layout } from '../views/layout.js';
import { VACHANAS, empty, firstLine, roman, searchField, select, shareButton, shareRows, shareUses, shorten, sourceLine, vachanaItem, vachanaPath, verse, wordPath } from '../views/ui.js';
import { lineItem, meanings } from './research.js';
import { paragraphs } from './public.js';

const LISTS = "SELECT * FROM reading_lists WHERE status = 'accepted'";
const whatsapp = (c, text, path) => html`<a class="button button-plain" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(`${text}\n${c.site.config.siteUrl}${c.href(path)}`)}">${icon('out')}${c.t('ವಾಟ್ಸ್‌ಆ್ಯಪ್', 'WhatsApp')}</a>`;

/** What readers and scholars give to the site and take from it together. */
export default async function engageRoutes(app, site) {
  const { db } = site;
  await seed(db, 'citing_works', site.literature.citedBy?.map((w) => ({ ...w, status: 'accepted' })), 'cited_by');
  await seed(db, 'theses', site.literature.theses);
  const problemNote = (problem) => (problem ? html`<p class="notice notice-bad" role="alert">${problem}</p>` : '');
  const accepted = async (table) => await db.value(`SELECT COUNT(*) FROM ${table} WHERE status = 'accepted'`) > 0;
  const people = () => db.all(`SELECT name, affiliation, SUM(fixes) AS fixes, SUM(lists) AS lists, SUM(words) AS words FROM (
    SELECT name, affiliation, 1 AS fixes, 0 AS lists, 0 AS words FROM suggestions WHERE status = 'accepted' AND credit = 1 AND name > ''
    UNION ALL SELECT name, affiliation, 0 AS fixes, 1 AS lists, 0 AS words FROM reading_lists WHERE status = 'accepted' AND credit = 1 AND name > ''
    UNION ALL SELECT name, affiliation, 0 AS fixes, 0 AS lists, 1 AS words FROM word_meanings WHERE status = 'accepted' AND credit = 1 AND name > '') x GROUP BY name, affiliation ORDER BY fixes DESC, words DESC, lists DESC, name`);

  // ---- The way in

  app.get('/take-part', async (req, reply) => {
    const { c } = req;
    const word = await weeklyWord(site);
    const rows = [
      ['/vachanas', 'ತಿದ್ದುಪಡಿ ಸೂಚಿಸಿ', 'Suggest a correction', 'ವಚನವೊಂದನ್ನು ತೆರೆದು ಪೆನ್ಸಿಲ್ ಚಿಹ್ನೆ ಒತ್ತಿ. ಪರಿಶೀಲಕರು ಒಪ್ಪಿದ ನಂತರ ಪಠ್ಯ ಬದಲಾಗುತ್ತದೆ.', 'Open a vachana and press the pencil. The text changes once a reviewer agrees.', 'edit'],
      ['/glossaries/suggest', 'ಪದದ ಅರ್ಥ ಸೂಚಿಸಿ', 'Suggest a meaning', 'ಪದಕೋಶದಲ್ಲಿ ಇಲ್ಲದ ಪದದ ಅರ್ಥ ಗೊತ್ತಿದ್ದರೆ ತಿಳಿಸಿ', 'Tell us what a word means if the glossary does not have it', 'note'],
      word && ['/word-of-the-week', 'ವಾರದ ಪದ', 'Word of the week', 'ಒಂದೇ ಪದವನ್ನು ಬೇರೆ ಬೇರೆ ವಚನಕಾರರು ಹೇಗೆ ಬಳಸಿದ್ದಾರೆ', 'How different vachanakaras used one word', 'spark'],
      ['/reading-lists', 'ಓದುವ ಪಟ್ಟಿಗಳು', 'Reading lists', 'ತರಗತಿಗಾಗಿ ವಚನಗಳನ್ನು ಆರಿಸಿ ಹಂಚಿಕೊಳ್ಳಿ', 'Choose vachanas and share them with a class', 'list'],
      site.literature.theses && ['/theses', 'ಸಂಶೋಧನ ಪ್ರಬಂಧಗಳು', 'Theses', 'ವಿಶ್ವವಿದ್ಯಾಲಯಗಳಲ್ಲಿ ನಡೆದ ಸಂಶೋಧನೆ, ಉಚಿತವಾಗಿ ಓದಲು', 'University research, free to read', 'book'],
      ['/cited-by', 'ಈ ತಾಣ ಬಳಸಿದ ಸಂಶೋಧನೆ', 'Research that cites this site', 'ಪ್ರಬಂಧಗಳು, ಪುಸ್ತಕಗಳು ಮತ್ತು ದತ್ತಾಂಶಗಳು', 'Papers, books and datasets', 'quote'],
      ['/contributors', 'ನೆರವಾದವರು', 'Contributors', 'ತಿದ್ದುಪಡಿ, ಅರ್ಥ ಮತ್ತು ಪಟ್ಟಿಗಳನ್ನು ನೀಡಿದವರು', 'People who gave corrections, meanings and lists', 'people'],
      await accepted('voices') && ['/reviews', 'ಅಭಿಪ್ರಾಯಗಳು ಮತ್ತು ಸಹಭಾಗಿಗಳು', 'Reviews and partners', 'ವಿದ್ವಾಂಸರ ಮಾತು, ಜೊತೆಗಿರುವ ಸಂಸ್ಥೆಗಳು', 'What scholars say, and institutions that work with us', 'heart'],
      app.hasRoute({ method: 'GET', url: '/feedback' }) && ['/feedback', 'ಅಭಿಪ್ರಾಯ ತಿಳಿಸಿ', 'Give feedback', 'ಏನು ಚೆನ್ನಾಗಿದೆ, ಏನು ಅಡ್ಡಿಯಾಯಿತು', 'What works and what got in your way', 'note'],
    ].filter(Boolean);
    return reply.page(layout(c, { title: c.t('ಭಾಗವಹಿಸಿ', 'Take part'), description: c.t('ತಿದ್ದುಪಡಿ ಸೂಚಿಸಿ, ತರಗತಿಗೆ ಓದುವ ಪಟ್ಟಿ ಮಾಡಿ, ವಾರದ ಪದ ಹಂಚಿಕೊಳ್ಳಿ.', 'Suggest corrections, make reading lists for a class, share the word of the week.'), tab: '/take-part', body: html`<h1>${c.t('ಭಾಗವಹಿಸಿ', 'Take part')}</h1>
      <p class="lead">${c.t('ಈ ಸಂಗ್ರಹ ಓದುಗರು, ಶಿಕ್ಷಕರು ಮತ್ತು ಸಂಶೋಧಕರ ನೆರವಿನಿಂದ ಉತ್ತಮವಾಗುತ್ತದೆ.', 'Readers, teachers and researchers make this collection better.')}</p>
      <ul class="group group-tall ways">${rows.map(([p, kn, en, dk, de, i]) => html`<li><a href="${c.href(p)}">${icon(i)}<span>${c.t(kn, en)}<small>${c.t(dk, de)}</small></span>${icon('chevron')}</a></li>`)}</ul>` }));
  });
  app.get('/contributors', async (req, reply) => {
    const { c } = req;
    const rows = await people();
    return reply.page(layout(c, { title: c.t('ನೆರವಾದವರು', 'Contributors'), tab: '/take-part', body: html`<h1>${c.t('ನೆರವಾದವರು', 'Contributors')}</h1><p class="lead">${c.t('ಹೆಸರು ತೋರಿಸಲು ಒಪ್ಪಿದವರು ಮಾತ್ರ ಇಲ್ಲಿದ್ದಾರೆ.', 'Only people who agreed to be named are listed here.')}</p>
      ${rows.length ? html`<ul class="group">${rows.map((p) => html`<li><div><span class="grow">${p.name}${p.affiliation ? html`<small>${p.affiliation}</small>` : ''}</span><span class="quiet">${[Number(p.fixes) && c.t(`${c.n(p.fixes)} ತಿದ್ದುಪಡಿ`, `${p.fixes} ${Number(p.fixes) === 1 ? 'correction' : 'corrections'}`), Number(p.words) && c.t(`${c.n(p.words)} ಅರ್ಥ`, `${p.words} ${Number(p.words) === 1 ? 'meaning' : 'meanings'}`), Number(p.lists) && c.t(`${c.n(p.lists)} ಪಟ್ಟಿ`, `${p.lists} ${Number(p.lists) === 1 ? 'list' : 'lists'}`)].filter(Boolean).join(', ')}</span></div></li>`)}</ul>`
        : empty(c.t('ಇನ್ನೂ ಯಾರ ಹೆಸರೂ ಇಲ್ಲ', 'No names yet'), c.t('ಮೊದಲ ತಿದ್ದುಪಡಿ ನಿಮ್ಮದಾಗಬಹುದು. ವಚನವೊಂದನ್ನು ತೆರೆದು ಪೆನ್ಸಿಲ್ ಚಿಹ್ನೆ ಒತ್ತಿ.', 'The first correction could be yours. Open a vachana and press the pencil.'), html`<p><a class="button" href="${c.href('/vachanas')}">${c.t('ವಚನಗಳು', 'Vachanas')}</a></p>`)}` }));
  });

  // ---- Suggest a correction

  const find = (id) => db.get(`${VACHANAS} = ? AND v.vachana > ''`, parseInt(id, 10) || 0);
  const form = (c, v, b = {}, problem) => layout(c, { title: c.t('ತಿದ್ದುಪಡಿ ಸೂಚಿಸಿ', 'Suggest a correction'), active: '/vachanas', noindex: true, canonical: vachanaPath(v), body: html`<p><a class="backlink" href="${c.href(vachanaPath(v))}">${icon('back')}<span lang="kn">${shorten(firstLine(v.vachana), 40)}</span></a></p>
    <h1>${c.t('ತಿದ್ದುಪಡಿ ಸೂಚಿಸಿ', 'Suggest a correction')}</h1><p><span lang="kn">${v.poet}</span>${v.vachanaid ? html`<span class="quiet"> ${c.t('ವಚನ', 'Vachana')} ${c.n(v.vachanaid)}</span>` : ''}</p>
    <p class="lead">${c.t('ಪಠ್ಯವನ್ನು ಕೆಳಗೆ ನೇರವಾಗಿ ತಿದ್ದಿ. ಪರಿಶೀಲಕರು ಒಪ್ಪುವವರೆಗೆ ಏನೂ ಬದಲಾಗುವುದಿಲ್ಲ, ಮತ್ತು ಹಳೆಯ ಪಠ್ಯವೂ ಉಳಿಯುತ್ತದೆ.', 'Correct the text below. Nothing changes until a reviewer agrees, and the earlier text is kept.')}</p>${problemNote(problem)}
    <form method="post" action="${c.href('/suggestions')}" class="stack" data-guard data-busy><input type="hidden" name="vachana_id" value="${v.id}">${guard(site)}
      <label class="field"><span>${c.t('ವಚನ', 'Vachana')}</span><textarea name="text" lang="kn" class="verse" rows="${Math.min(20, Math.max(8, verse(v.vachana).split('\n').length + 3))}" maxlength="20000" data-ime>
${b.text ?? verse(v.vachana)}</textarea></label>
      <label class="field"><span>${c.t('ಸರಿಯಾದ ಪಾಠ ಎಲ್ಲಿದೆ? ಪುಸ್ತಕ, ಆವೃತ್ತಿ, ಪುಟ (ಗೊತ್ತಿದ್ದರೆ)', 'Where is the right reading printed? Book, edition, page (if you know)')}</span><input name="source" maxlength="500" value="${b.source}" data-ime></label>
      <label class="field"><span>${c.t('ವಿವರಣೆ, ಅಥವಾ ವಚನಕಾರ, ಸಂಖ್ಯೆ ಇತ್ಯಾದಿಯ ತಪ್ಪು', 'Explanation, or another mistake such as the vachanakara or the number')}</span><textarea name="comment" rows="3" maxlength="4000" data-ime>
${b.comment}</textarea></label>
      ${senderFields(c, b, c.t('ತಿದ್ದುಪಡಿ ಒಪ್ಪಿಗೆಯಾದರೆ ನನ್ನ ಹೆಸರು ಮತ್ತು ಸಂಸ್ಥೆಯನ್ನು ವಚನದ ಜೊತೆ ತೋರಿಸಿ', 'If this is accepted, show my name and institution with the vachana'))}
      <button class="button">${c.t('ಕಳುಹಿಸು', 'Send')}</button></form>` });
  app.get('/vachanas/:id/suggest', async (req, reply) => {
    const v = await find(req.params.id);
    if (!v) return reply.callNotFound();
    reply.private = true; // the form carries the time it was opened
    return reply.page(form(req.c, v));
  });
  app.post('/suggestions', { preHandler: app.limit('correction', 12, 600) }, async (req, reply) => {
    const { c } = req;
    const b = req.body ?? {};
    const v = await find(b.vachana_id);
    if (!v) return reply.callNotFound();
    const thanks = () => reply.flash(c.t('ಧನ್ಯವಾದ. ಪರಿಶೀಲಕರು ನೋಡಿದ ನಂತರ ತಿದ್ದುಪಡಿ ಪ್ರಕಟವಾಗುತ್ತದೆ.', 'Thank you. The correction appears once a reviewer has checked it.')).go(vachanaPath(v));
    const text = String(b.text ?? '').replace(/\r\n?/g, '\n').trim().slice(0, 20000);
    const row = { vachana_id: v.id, old_text: verse(v.vachana), text: text && text !== verse(v.vachana) ? text : null, source: squish(b.source).slice(0, 500) || null, comment: String(b.comment ?? '').trim().slice(0, 4000) || null };
    const problem = suspicion(site, c, b, [text, row.source, row.comment, b.name, b.affiliation])
      ?? (row.text || row.comment ? null : c.t('ಪಠ್ಯ ಬದಲಾಗಿಲ್ಲ. ಪಠ್ಯವನ್ನು ತಿದ್ದಿ, ಅಥವಾ ಏನು ತಪ್ಪಾಗಿದೆ ಎಂದು ವಿವರಣೆಯಲ್ಲಿ ಬರೆಯಿರಿ.', 'The text is unchanged. Correct it, or say what is wrong in the explanation.'));
    if (problem === 'robot') return thanks();
    if (problem) return reply.code(422).page(form(c, v, b, problem));
    const same = await site.inbox.all("SELECT text, comment FROM suggestions WHERE vachana_id = ? AND status = 'pending'", v.id);
    if (!same.some((s) => s.text === row.text && s.comment === row.comment)) await site.inbox.insert('suggestions', { ...row, ...sender(b), user_id: c.user?.id ?? null });
    return thanks();
  });

  // ---- Suggest a meaning

  const meaningForm = (c, b = {}, problem) => layout(c, { title: c.t('ಪದದ ಅರ್ಥ ಸೂಚಿಸಿ', 'Suggest a meaning'), active: '/glossaries', noindex: true, canonical: '/glossaries/suggest', body: html`<p><a class="backlink" href="${c.href('/glossaries')}">${icon('back')}${c.t('ಪದಕೋಶ', 'Glossary')}</a></p>
    <h1>${c.t('ಪದದ ಅರ್ಥ ಸೂಚಿಸಿ', 'Suggest a meaning')}</h1>
    <p class="lead">${c.t('ಪರಿಶೀಲಕರು ಒಪ್ಪಿದ ನಂತರ ಅರ್ಥ ಪದಕೋಶದಲ್ಲಿ ಮತ್ತು ವಚನಗಳ ಜೊತೆ ಕಾಣುತ್ತದೆ. ಓದುಗರು ಸೂಚಿಸಿದ್ದು ಎಂದು ಅಲ್ಲಿ ತಿಳಿಸುತ್ತೇವೆ.', 'Once a reviewer agrees, the meaning appears in the glossary and with the vachanas, marked as suggested by a reader.')}</p>${problemNote(problem)}
    ${b.word && site.corpus.wordId(wordKey(b.word)) >= 0 ? html`<p><a href="${c.href(`/vachanas?vachana=${encodeURIComponent(b.word)}`)}">${c.t(`"${c.u(b.word)}" ಬರುವ ವಚನಗಳನ್ನು ನೋಡಿ`, `See the vachanas that use "${c.u(b.word)}"`)}</a></p>` : ''}
    <form method="post" action="${c.href('/word-meanings')}" class="stack" data-guard data-busy>${guard(site)}
      <label class="field"><span>${c.t('ಪದ, ಕನ್ನಡ ಅಕ್ಷರಗಳಲ್ಲಿ', 'Word, in Kannada letters')}</span><input name="word" lang="kn" maxlength="100" required value="${b.word}" data-ime></label>
      <label class="field"><span>${c.t('ಅರ್ಥ, ಕನ್ನಡ ಅಥವಾ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ', 'Meaning, in Kannada or English')}</span><textarea name="meaning" rows="4" maxlength="2000" required data-ime>
${b.meaning}</textarea></label>
      <label class="field"><span>${c.t('ಈ ಅರ್ಥ ಹೇಗೆ ಗೊತ್ತು? ಪುಸ್ತಕ, ನಿಘಂಟು, ಊರಿನ ಬಳಕೆ (ಪರಿಶೀಲಕರಿಗೆ ಮಾತ್ರ)', 'How do you know it? A book, a dictionary, local use (for the reviewers only)')}</span><textarea name="note" rows="2" maxlength="1000" data-ime>
${b.note}</textarea></label>
      ${senderFields(c, b, c.t('ಅರ್ಥ ಒಪ್ಪಿಗೆಯಾದರೆ ನನ್ನ ಹೆಸರು ಮತ್ತು ಸಂಸ್ಥೆಯನ್ನು ಅದರ ಜೊತೆ ತೋರಿಸಿ', 'If this is accepted, show my name and institution with the meaning'))}
      <button class="button">${c.t('ಕಳುಹಿಸು', 'Send')}</button></form>` });
  app.get('/glossaries/suggest', async (req, reply) => {
    reply.private = true; // the form carries the time it was opened
    const word = squish(req.query.word).slice(0, 100);
    return reply.page(meaningForm(req.c, { word: isKannada(word) ? word : '' }));
  });
  app.post('/word-meanings', { preHandler: app.limit('meaning', 12, 600) }, async (req, reply) => {
    const { c } = req;
    const b = req.body ?? {};
    const long = (s, max) => String(s ?? '').replace(/\r\n?/g, '\n').trim().slice(0, max);
    const row = { word: squish(b.word).slice(0, 100), meaning: long(b.meaning, 2000), note: long(b.note, 1000) || null };
    const thanks = () => reply.flash(c.t('ಧನ್ಯವಾದ. ಪರಿಶೀಲಕರು ನೋಡಿದ ನಂತರ ಅರ್ಥ ಪ್ರಕಟವಾಗುತ್ತದೆ.', 'Thank you. The meaning appears once a reviewer has checked it.')).go('/glossaries');
    const problem = suspicion(site, c, b, [row.word, row.meaning, row.note, b.name, b.affiliation])
      ?? (isKannada(row.word) && wordKey(row.word) && row.meaning ? null : c.t('ಪದವನ್ನು ಕನ್ನಡ ಅಕ್ಷರಗಳಲ್ಲಿ ಬರೆದು, ಅದರ ಅರ್ಥವನ್ನೂ ಬರೆಯಿರಿ.', 'Please write the word in Kannada letters, and its meaning.'));
    if (problem === 'robot') return thanks();
    if (problem) return reply.code(422).page(meaningForm(c, { ...b, ...row }, problem));
    if (!await site.inbox.value("SELECT id FROM word_meanings WHERE status = 'pending' AND word = ? AND meaning = ?", row.word, row.meaning)) await site.inbox.insert('word_meanings', { ...row, ...sender(b) });
    return thanks();
  });

  // ---- Word of the week

  if (site.literature.weeklyWords) app.get('/word-of-the-week/:week', async (req, reply) => {
    const { week } = req.params;
    if (!/^\d{4}-\d\d-\d\d$/.test(week) || Number.isNaN(Date.parse(week))) return reply.callNotFound();
    return week === monday(week) ? wordPage(req, reply, week) : reply.go(`/word-of-the-week/${monday(week)}`, 301);
  });
  if (site.literature.weeklyWords) app.get('/word-of-the-week', (req, reply) => wordPage(req, reply, monday(istDate())));
  async function wordPage(req, reply, week) {
    const { c } = req;
    const { corpus } = site;
    const w = await weeklyWord(site, week);
    if (!w) return reply.callNotFound();
    const path = `/word-of-the-week/${week}`;
    const found = corpus.search(w.word);
    const { poets } = corpus.distribution(found);
    const about = (await meanings(site, w.word)).filter((m) => !m.extra).slice(0, 2);
    const note = (c.en ? w.note_en : w.note) || w.note || w.note_en;
    // One line from each of those who use it most: the one nearest to eight words, long enough to mean something and short enough to read.
    const lines = await Promise.all(poets.slice(0, 8).map(async (p) => {
      const some = corpus.concordance(corpus.search(w.word, 'exact', { poet: [p.id] }), { limit: 40 });
      const texts = new Map((await db.byIds('SELECT id, vachana FROM vachanas WHERE id', [...new Set(some.map((l) => l.id))])).map((v) => [v.id, v]));
      const length = (l) => {
        const text = verse(texts.get(l.id)?.vachana);
        const at = [...tokens(text)][l.index]?.start ?? 0;
        const end = text.indexOf('\n', at);
        return [...tokens(text.slice(text.lastIndexOf('\n', at) + 1, end < 0 ? undefined : end))].length;
      };
      const [best] = some.map((l) => [Math.abs(length(l) - 8), l]).sort((x, y) => x[0] - y[0]).map(([, l]) => l);
      return best && [texts.get(best.id), best];
    }));
    const earlier = (await Promise.all(Array.from({ length: 12 }, (_, i) => weeklyWord(site, addDays(week, -7 * (i + 1)))))).filter(Boolean);
    const label = c.t('ವಾರದ ಪದ', 'Word of the week');
    const share = { t: c.en ? `${w.word}  ${latin(w.word)}` : w.word, s: about[0] ? shorten(squish(about[0].meaning), 90) : label, f: shareUses(c, found.hits.length, corpus.byVachana(found).length, poets.length), r: shareRows(c, poets, 3), n: label };
    const picture = shareAddress(share, site.config.secret);
    const text = `${label}: ${w.word}`;
    return reply.page(layout(c, { title: `${label}: ${w.word}`, description: c.t(`"${c.u(w.word)}" ಪದವನ್ನು ${c.n(poets.length)} ವಚನಕಾರರು ಹೇಗೆ ಬಳಸಿದ್ದಾರೆ`, `How ${c.n(poets.length)} vachanakaras used ${c.u(w.word)} (${c.u(latin(w.word))})`), tab: '/word-of-the-week', canonical: path, share, wide: true, body: html`<div class="week"><div>
        <p class="quiet">${label}, ${c.date(`${week} 00:00:00`)}</p><h1 lang="kn">${w.word}</h1><p>${roman(w.word)}</p>
        ${note ? html`<div class="prose">${paragraphs(note)}</div>` : ''}
        ${about.length ? html`<dl class="glossary" lang="kn">${about.map((m) => html`<div><dt>${m.word}</dt><dd>${shorten(squish(m.meaning), 400)}${m.source ? html`<p class="quiet">${sourceLine(c, m)}</p>` : ''}</dd></div>`)}</dl>` : ''}
        <p class="actions"><a class="button" href="${c.href(wordPath(w.word))}">${c.t('ಪದದ ಪೂರ್ಣ ವಿವರ', 'All about this word')}</a><a class="button button-plain" href="${c.href(`/vachanas?vachana=${encodeURIComponent(w.word)}&view=kwic`)}">${c.t('ಎಲ್ಲ ಬಳಕೆಗಳು', 'Every use')}</a></p></div>
      <figure class="share-card"><img src="${picture}" width="1200" height="630" alt="${c.t(`"${c.u(w.word)}": ಒಟ್ಟು ${c.n(found.hits.length)} ಬಳಕೆ, ${c.n(poets.length)} ವಚನಕಾರರಲ್ಲಿ`, `${c.u(w.word)}: ${c.n(found.hits.length)} uses by ${c.n(poets.length)} vachanakaras`)}">
        <figcaption class="actions">${whatsapp(c, text, path)}<button type="button" class="button button-plain" data-share-picture="${picture}" data-text="${text}" data-url="${site.config.siteUrl}${c.href(path)}" hidden>${icon('share')}${c.t('ಚಿತ್ರ ಹಂಚಿ', 'Share picture')}</button><a class="button button-plain" href="${picture}" download="${week}.png">${icon('download')}${c.t('ಚಿತ್ರ', 'Picture')}</a></figcaption></figure></div>
      <section><h2>${c.t('ಬೇರೆ ಬೇರೆ ವಚನಕಾರರಲ್ಲಿ', 'In the words of different vachanakaras')}</h2><div class="pane"><ol class="lines" lang="kn">${lines.filter(Boolean).map(([v, l]) => lineItem(c, v, l, new URLSearchParams({ q: w.word })))}</ol></div></section>
      ${earlier.length ? html`<section><h2>${c.t('ಹಿಂದಿನ ವಾರಗಳು', 'Earlier weeks')}</h2><p lang="kn">${earlier.map((e) => html`<a class="chip" href="${c.href(`/word-of-the-week/${e.week}`)}">${e.word}</a> `)}</p></section>` : ''}` }));
  }

  // ---- Reading lists. A shared link holds only the numbers of vachanas, so nobody can put words of their own under this
  // site's name. A list with a title waits for a reviewer like everything else.

  const listBody = (c, rows, { title, note, by, path }) => html`<h1>${title}</h1>${by ? html`<p class="quiet">${by}</p>` : ''}${note ? html`<div class="prose">${paragraphs(note)}</div>` : ''}
    <div class="results-head"><p class="count">${c.t(`${c.n(rows.length)} ವಚನಗಳು`, `${rows.length} ${rows.length === 1 ? 'vachana' : 'vachanas'}`)}</p><div class="actions">${shareButton(c)}${whatsapp(c, title, path)}<button type="button" class="button button-plain" data-print hidden>${c.t('ಮುದ್ರಿಸು', 'Print')}</button></div></div>
    <ol class="verses">${rows.map((v) => vachanaItem(c, v))}</ol>`;
  const texts = async (ids) => (await db.byIds(VACHANAS, ids)).filter((v) => v.vachana?.trim());
  const listShare = (c, title, rows) => ({ t: title, s: [...new Set(rows.map((v) => (c.en ? latin(v.poet ?? '') : v.poet)))].slice(0, 4).join(', '), f: [[c.n(rows.length), c.t('ವಚನಗಳು', 'Vachanas')]] });
  const howTo = (c) => html`<ol class="steps">${[['bookmark', 'ಓದುವಾಗ ಪುಟಗುರುತಿನ ಚಿಹ್ನೆ ಒತ್ತಿ ವಚನಗಳನ್ನು ಉಳಿಸಿ.', 'Press the bookmark on each vachana you want.'], ['list', '"ಉಳಿಸಿದವು" ಪುಟದಲ್ಲಿ "ತರಗತಿಗೆ ಹಂಚಿ" ಒತ್ತಿ.', 'On the Saved page, press "Share with a class".'], ['share', 'ಸಿಕ್ಕ ಕೊಂಡಿಯನ್ನು ವಿದ್ಯಾರ್ಥಿಗಳಿಗೆ ಕಳುಹಿಸಿ. ಖಾತೆ ಬೇಕಿಲ್ಲ.', 'Send the link to your students. No account is needed.']].map(([i, kn, en]) => html`<li>${icon(i)}<span>${c.t(kn, en)}</span></li>`)}</ol><p><a class="button" href="${c.href('/vachanas/saved')}">${c.t('ಉಳಿಸಿದ ವಚನಗಳು', 'Saved vachanas')}</a></p>`;
  app.get('/reading-lists', async (req, reply) => {
    const { c } = req;
    const rows = await db.all(`${LISTS} ORDER BY id DESC LIMIT 200`);
    return reply.page(layout(c, { title: c.t('ಓದುವ ಪಟ್ಟಿಗಳು', 'Reading lists'), description: c.t('ತರಗತಿಗಾಗಿ ಆರಿಸಿದ ವಚನಗಳ ಪಟ್ಟಿಗಳು.', 'Vachanas chosen for reading together in class.'), tab: '/reading-lists', body: html`<h1>${c.t('ಓದುವ ಪಟ್ಟಿಗಳು', 'Reading lists')}</h1>
      ${rows.length ? html`<ul class="group group-tall">${rows.map((l) => html`<li><a href="${c.href(`/reading-lists/${l.id}`)}"><span>${l.title}${l.credit && l.name ? html`<small>${byline(l)}</small>` : ''}</span><span class="quiet">${c.n(listIds(l.vachana_ids).length)}</span>${icon('chevron')}</a></li>`)}</ul>` : ''}
      <section><h2>${c.t('ನಿಮ್ಮ ಪಟ್ಟಿ ಮಾಡಿ', 'Make your own')}</h2>${howTo(c)}</section>` }));
  });
  const shared = async (c, ids, b = {}, problem) => {
    const rows = await texts(ids);
    const path = `/reading-lists/view?v=${rows.map((v) => v.id).join(',')}`;
    const title = c.t('ಓದುವ ಪಟ್ಟಿ', 'Reading list');
    return rows.length && layout(c, { title, tab: '/reading-lists', noindex: true, canonical: path, share: listShare(c, title, rows), body: html`${problemNote(problem)}${listBody(c, rows, { title, path })}
      <details class="disclosure"${problem ? html` open` : ''}><summary>${c.t('ಶೀರ್ಷಿಕೆ ಕೊಟ್ಟು ಎಲ್ಲರಿಗೂ ತೋರಿಸಿ', 'Give it a title and offer it to everyone')}</summary><p class="quiet">${c.t('ಪರಿಶೀಲಕರು ಒಪ್ಪಿದ ನಂತರ ಪಟ್ಟಿ "ಓದುವ ಪಟ್ಟಿಗಳು" ಪುಟದಲ್ಲಿ ಕಾಣುತ್ತದೆ. ಮೇಲಿನ ಕೊಂಡಿ ಈಗಲೇ ಕೆಲಸ ಮಾಡುತ್ತದೆ.', 'It appears among the reading lists once a reviewer agrees. The link above works right away.')}</p>
      <form method="post" action="${c.href('/reading-lists')}" class="stack" data-busy><input type="hidden" name="v" value="${rows.map((v) => v.id).join(',')}">${guard(site)}
        <label class="field"><span>${c.t('ಶೀರ್ಷಿಕೆ', 'Title')}</span><input name="title" required maxlength="250" value="${b.title}" data-ime></label>
        <label class="field"><span>${c.t('ವಿದ್ಯಾರ್ಥಿಗಳಿಗೆ ಸೂಚನೆ (ಬೇಕಿದ್ದರೆ)', 'Note for the students (optional)')}</span><textarea name="note" rows="3" maxlength="4000" data-ime>
${b.note}</textarea></label>${senderFields(c, b, c.t('ಪಟ್ಟಿಯ ಜೊತೆ ನನ್ನ ಹೆಸರು ಮತ್ತು ಸಂಸ್ಥೆಯನ್ನು ತೋರಿಸಿ', 'Show my name and institution with the list'))}<button class="button">${c.t('ಕಳುಹಿಸು', 'Send')}</button></form></details>` });
  };
  app.get('/reading-lists/view', async (req, reply) => {
    reply.private = true;
    const page = await shared(req.c, listIds([req.query.v].flat().join(',')));
    return page ? reply.page(page) : reply.go('/reading-lists');
  });
  app.post('/reading-lists', { preHandler: app.limit('list', 6, 600) }, async (req, reply) => {
    const { c } = req;
    const b = req.body ?? {};
    const ids = (await texts(listIds(b.v))).map((v) => v.id);
    const row = { title: squish(b.title).slice(0, 250), note: String(b.note ?? '').replace(/\r\n?/g, '\n').trim().slice(0, 4000) || null, vachana_ids: ids.join(',') };
    if (!ids.length) return reply.go('/reading-lists');
    const thanks = () => reply.flash(c.t('ಧನ್ಯವಾದ. ಪರಿಶೀಲಕರು ನೋಡಿದ ನಂತರ ಪಟ್ಟಿ ಎಲ್ಲರಿಗೂ ಕಾಣುತ್ತದೆ.', 'Thank you. Everyone will see the list once a reviewer has checked it.')).go(`/reading-lists/view?v=${row.vachana_ids}`);
    const problem = suspicion(site, c, b, [row.title, row.note, b.name, b.affiliation]) ?? (row.title ? null : c.t('ಪಟ್ಟಿಗೆ ಶೀರ್ಷಿಕೆ ಕೊಡಿ.', 'Please give the list a title.'));
    if (problem === 'robot') return thanks();
    if (problem) return reply.code(422).page(await shared(c, ids, b, problem));
    if (!await site.inbox.value("SELECT id FROM reading_lists WHERE status = 'pending' AND title = ? AND vachana_ids = ?", row.title, row.vachana_ids)) await site.inbox.insert('reading_lists', { ...row, ...sender(b) });
    return thanks();
  });
  app.get('/reading-lists/:id', async (req, reply) => {
    const { c } = req;
    const l = await db.get('SELECT * FROM reading_lists WHERE id = ?', /^\d{1,9}$/.test(req.params.id) ? Number(req.params.id) : 0);
    if (!l || (l.status !== 'accepted' && !c.isAdmin)) return reply.callNotFound();
    const rows = await texts(listIds(l.vachana_ids));
    const path = `/reading-lists/${l.id}`;
    return reply.page(layout(c, { title: l.title, description: l.note ? shorten(squish(l.note), 160) : undefined, tab: '/reading-lists', canonical: path, share: listShare(c, l.title, rows), noindex: l.status !== 'accepted', body: html`<p><a class="backlink" href="${c.href('/reading-lists')}">${icon('back')}${c.t('ಓದುವ ಪಟ್ಟಿಗಳು', 'Reading lists')}</a></p>
      ${l.status !== 'accepted' ? html`<p class="notice">${c.t('ಇದು ನಿರ್ವಾಹಕರಿಗೆ ಮಾತ್ರ ಕಾಣುತ್ತಿದೆ.', 'Only administrators can see this.')}</p>` : ''}${listBody(c, rows, { title: l.title, note: l.note, by: l.credit && l.name ? byline(l) : '', path })}` }));
  });

  // ---- Research, reviews and partners

  app.get('/cited-by', async (req, reply) => {
    const { c } = req;
    const rows = await db.all("SELECT * FROM citing_works WHERE status = 'accepted' ORDER BY published_year DESC, id DESC");
    return reply.page(layout(c, { title: c.t('ಈ ತಾಣ ಬಳಸಿದ ಸಂಶೋಧನೆ', 'Research that cites this site'), tab: '/cited-by', body: html`<h1>${c.t('ಈ ತಾಣ ಬಳಸಿದ ಸಂಶೋಧನೆ', 'Research that cites this site')}</h1><p class="lead">${c.t(`${c.u(site.literature.name[0])} ತಾಣವನ್ನು ಆಕರವಾಗಿ ಹೆಸರಿಸಿದ ಕೃತಿಗಳು. ಪ್ರತಿಯೊಂದನ್ನೂ ನೋಡಿ ಖಚಿತಪಡಿಸಿ ಸೇರಿಸಲಾಗಿದೆ.`, `Works that name ${site.literature.name[1]} as a source. Each was checked before it was added.`)}</p>
      ${rows.length ? html`<ul class="works">${rows.map((w) => html`<li><h2>${w.url ? html`<a href="${w.url}">${w.title}</a>` : w.title}</h2><p>${[w.authors?.replace(/\.$/, ''), w.venue, w.published_year].filter(Boolean).join('. ')}</p>${w.note || w.note_en ? html`<p class="quiet">${(c.en ? w.note_en : w.note) || w.note || w.note_en}</p>` : ''}</li>`)}</ul>` : empty(c.t('ಇನ್ನೂ ಏನೂ ಸೇರಿಸಿಲ್ಲ', 'Nothing here yet'), '')}
      <p class="quiet">${c.t('ನಿಮ್ಮ ಸಂಶೋಧನೆಯಲ್ಲಿ ವಚನವನ್ನು ಉಲ್ಲೇಖಿಸಲು, ಅದರ ಪುಟದ "ಉಲ್ಲೇಖ" ಗುಂಡಿ ಬಳಸಿ.', 'To cite a vachana in your own work, use the Cite button on its page.')}</p>` }));
  });
  if (site.literature.theses) {
    const theses = async () => (await db.all('SELECT * FROM theses')).map((t) => ({ ...t, topics: String(t.topics ?? '').split(',').map((x) => x.trim()).filter(Boolean) }));
    const degrees = (c) => ({ PhD: c.t('ಪಿಎಚ್.ಡಿ', 'PhD'), MPhil: c.t('ಎಂ.ಫಿಲ್', 'MPhil') });
    const lang = (s) => (/[\u0c80-\u0cff]/.test(s) ? 'kn' : 'en');
    const year = (c, t) => t.published_year && c.n(t.published_year).replace(/,/g, '');
    const face = (t) => { const picture = cover(t); return picture ? html`<img src="${picture}" alt="" loading="lazy" referrerpolicy="no-referrer" width="120" height="180">` : html`<span class="nocover">${icon('book')}</span>`; };

    // The list is short enough to search in memory, in either script.
    app.get('/theses', async (req, reply) => {
      const { c } = req;
      const q = squish(req.query.q).slice(0, 100);
      const all = await theses();
      const kinds = { 1: c.t('ವಚನ ಸಾಹಿತ್ಯ ಮತ್ತು ಶರಣರು', 'Vachana literature and the sharanas'), 0: c.t('ಸಂಬಂಧಿಸಿದ ವಿಷಯಗಳು', 'Related subjects') };
      const FILTERS = { about: (t) => [String(t.about)], topic: (t) => t.topics, degree: (t) => [t.degree] };
      const chosen = {};
      for (const f of Object.keys(FILTERS)) { const v = squish(req.query[f]); if (all.some((t) => FILTERS[f](t).includes(v))) chosen[f] = v; }
      const some = Object.keys(chosen).length;
      const before = all.filter((t) => !q || fold(`${t.title} ${t.title_en ?? ''} ${t.author ?? ''} ${t.topics.join(' ')} ${t.published_year ?? ''}`).includes(fold(q)));
      const narrowed = (but) => before.filter((t) => Object.entries(chosen).every(([f, v]) => f === but || FILTERS[f](t).includes(v)));
      const filter = (f, label, any, names = {}) => {
        const counts = new Map(chosen[f] ? [[chosen[f], 0]] : []);
        for (const v of narrowed(f).flatMap(FILTERS[f])) counts.set(v, (counts.get(v) ?? 0) + 1);
        return select(f, label, [['', any], ...[...counts].sort((a, b) => b[1] - a[1]).map(([v, n]) => [v, `${names[v] ?? v} (${c.n(n)})`])], chosen[f], true);
      };
      const rows = narrowed().sort((a, b) => b.about - a.about || (Number(b.published_year) || 0) - (Number(a.published_year) || 0) || a.id - b.id);
      const kept = (o) => Object.entries(o).filter(([, v]) => v).map(([name, v]) => html`<input type="hidden" name="${name}" value="${v}">`);
      const title = c.t('ಸಂಶೋಧನ ಪ್ರಬಂಧಗಳು', 'Theses');
      const known = chosen.topic;
      return reply.page(layout(c, { title: known ? `${title}: ${known}` : title, description: c.t('ವಚನ ಸಾಹಿತ್ಯ ಮತ್ತು ವಚನಕಾರರ ಬಗ್ಗೆ ವಿಶ್ವವಿದ್ಯಾಲಯಗಳಲ್ಲಿ ಸಿದ್ಧವಾದ ಪ್ರಬಂಧಗಳು, ಉಚಿತವಾಗಿ ಓದಲು.', 'University theses on the vachanas and their authors, free to read.'), tab: '/theses', noindex: Boolean(q || some), wide: true, body: html`<div class="shelf-head"><h1>${title}</h1>${site.literature.bookSearch ? html`<a class="button button-plain" href="${c.href('/books')}">${c.t('ಪುಸ್ತಕಗಳು', 'Books')}</a>` : ''}<form class="searchform">${kept(chosen)}${searchField(c, { name: 'q', value: q, label: c.t('ಶೀರ್ಷಿಕೆ, ಸಂಶೋಧಕ ಅಥವಾ ವಿಷಯ', 'Title, researcher or subject'), suggest: false })}</form></div>
        <div class="shelf-tools"><p class="totals" role="status"><span><b>${c.n(rows.length)}</b> ${c.t('ಪ್ರಬಂಧಗಳು', rows.length === 1 ? 'thesis' : 'theses')}</span><span>${c.t('ಕನ್ನಡ ವಿಶ್ವವಿದ್ಯಾಲಯ, ಹಂಪಿ', 'Kannada University, Hampi')}</span></p>
        <button type="button" class="button button-plain shelf-open" popovertarget="book-filters">${c.t('ಸೋಸು', 'Filters')}${some ? ` (${c.n(some)})` : ''}</button><form id="book-filters" class="filters shelf-filters" popover>${kept({ q })}${filter('about', c.t('ಗುಂಪು', 'Group'), c.t('ಎಲ್ಲ ಗುಂಪುಗಳು', 'All groups'), kinds)}${filter('topic', c.t('ವಿಷಯ', 'Subject'), c.t('ಎಲ್ಲ ವಿಷಯಗಳು', 'All subjects'))}${filter('degree', c.t('ಪದವಿ', 'Degree'), c.t('ಎಲ್ಲ ಪದವಿಗಳು', 'All degrees'), degrees(c))}
          ${some ? html`<a class="button button-plain" href="${c.href('/theses')}">${c.t('ತೆರವುಗೊಳಿಸಿ', 'Clear')}</a>` : ''}<noscript><button class="button">${c.t('ತೋರಿಸು', 'Show')}</button></noscript></form></div>
        ${rows.length ? html`<ul class="books shelf theses" tabindex="0">${rows.map((t) => html`<li><a href="${c.href(`/theses/${t.id}`)}" data-look>${face(t)}<span class="book-title" title="${t.title}" lang="${lang(t.title)}">${t.title}</span><small>${[t.author, year(c, t)].filter(Boolean).join(', ')}</small></a></li>`)}</ul>` : empty(c.t('ಪ್ರಬಂಧ ಸಿಗಲಿಲ್ಲ', 'No theses found'), c.t('ಬೇರೆ ಪದ ಬಳಸಿ ನೋಡಿ.', 'Try another word.'))}
        <p class="hint quiet">${c.t('ಸರ್ವಂಟ್ಸ್ ಆಫ್ ನಾಲೆಡ್ಜ್ ಡಿಜಿಟಲೀಕರಿಸಿದ ಪ್ರತಿಗಳು, ಇಂಟರ್ನೆಟ್ ಆರ್ಕೈವ್‌ನಿಂದ.', 'Digitised by Servants of Knowledge, from the Internet Archive.')}</p>` }));
    });
    /** One thesis: what it is about and its first pages. It opens over the shelf, and has an address of its own. */
    app.get('/theses/:id', async (req, reply) => {
      const { c } = req;
      const t = /^\d{1,9}$/.test(req.params.id) && (await theses()).find((x) => x.id === Number(req.params.id));
      if (!t) return reply.callNotFound();
      const scan = archiveName(t);
      const read = scan && site.literature.bookSearch ? c.href(`/books/read/${scan}`) : readAddress(t);
      const other = c.en && (t.title_en || latin(t.title));
      const h = req.query.part ? 'h2' : 'h1';
      const body = html`<div class="look books"><div class="look-cover">${face(t)}</div><div class="look-text">${raw(`<${h} lang="${lang(t.title)}">`)}${t.title}${raw(`</${h}>`)}${other && other !== t.title ? html`<small>${other}</small>` : ''}
          <p>${[t.author, degrees(c)[t.degree], t.university, year(c, t)].filter(Boolean).join(', ')}</p>
          ${t.uses ? html`<p class="quiet">${c.t(`"ವಚನ" ಎಂಬ ಪದ ಸುಮಾರು ${c.n(t.uses)} ಬಾರಿ ಬರುತ್ತದೆ`, `The word ವಚನ appears about ${c.n(t.uses)} times`)}</p>` : ''}
          ${t.topics.length ? html`<p>${t.topics.map((x) => html`<a class="chip" href="${c.href(`/theses?topic=${encodeURIComponent(x)}`)}">${x}</a>`)}</p>` : ''}
          ${read ? html`<p><a class="button" href="${read}">${c.t('ಓದಿ', 'Read')}</a></p>` : ''}</div></div>
        ${scan ? html`<div class="peek" tabindex="0" role="group" aria-label="${c.t('ಮೊದಲ ಪುಟಗಳು', 'First pages')}">${[1, 2, 3, 4, 5, 6, 7, 8].map((n) => html`<a href="${read}" tabindex="-1" aria-hidden="true"><img src="https://archive.org/download/${scan}/page/n${n}_w400.jpg" alt="" loading="lazy" referrerpolicy="no-referrer" width="200" height="290"></a>`)}</div>` : ''}`;
      if (req.query.part) return reply.page(body);
      return reply.page(layout(c, { title: t.title, description: [t.title, t.author, t.university, t.published_year].filter(Boolean).join(', '), tab: '/theses', body: html`${body}<p><a href="${c.href('/theses')}">${c.t('ಎಲ್ಲ ಪ್ರಬಂಧಗಳು', 'All theses')}</a></p>` }));
    });
  }
  app.get('/reviews', async (req, reply) => {
    const { c } = req;
    const rows = await db.all("SELECT * FROM voices WHERE status = 'accepted' ORDER BY position IS NULL, position, id");
    if (!rows.length) return reply.callNotFound();
    const own = (w, key) => (c.en ? w[`${key}_en`] : w[key]) || w[key] || w[`${key}_en`];
    const who = (w) => (w.url ? html`<a href="${w.url}">${own(w, 'name')}</a>` : own(w, 'name'));
    const logo = (w) => (w.logo_url ? html`<img src="${w.logo_url}" alt="" loading="lazy">` : '');
    const of = (kind) => rows.filter((w) => w.kind === kind);
    return reply.page(layout(c, { title: c.t('ಅಭಿಪ್ರಾಯಗಳು ಮತ್ತು ಸಹಭಾಗಿಗಳು', 'Reviews and partners'), tab: '/take-part', body: html`<h1>${c.t('ಅಭಿಪ್ರಾಯಗಳು ಮತ್ತು ಸಹಭಾಗಿಗಳು', 'Reviews and partners')}</h1>
      ${of('review').length ? html`<section><h2 class="sr">${c.t('ಅಭಿಪ್ರಾಯಗಳು', 'Reviews')}</h2>${of('review').map((w) => html`<figure class="voice"><blockquote>${paragraphs(own(w, 'text') ?? '')}</blockquote><figcaption>${logo(w)}<span>${who(w)}<small>${own(w, 'role')}</small></span></figcaption></figure>`)}</section>` : ''}
      ${of('partner').length ? html`<section><h2>${c.t('ಸಹಭಾಗಿಗಳು', 'Partners')}</h2><ul class="partners">${of('partner').map((w) => html`<li>${logo(w)}<span>${who(w)}<small>${own(w, 'role')}</small></span>${own(w, 'text') ? html`<p>${own(w, 'text')}</p>` : ''}</li>`)}</ul></section>` : ''}` }));
  });
}
