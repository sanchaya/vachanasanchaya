import { ROLES } from '../security.js';
import { conflict, seenHash, sideBySide } from '../edit.js';
import { html, icon } from '../html.js';
import { now, squish } from '../text.js';
import { layout } from '../views/layout.js';
import { empty, firstLine, pageNumber, pager, segmented, shorten, vachanaPath, verse } from '../views/ui.js';

const FIELDS = ['review_vachana', 'review_vachanaid', 'review_name'];
const TEXT_FIELDS = ['vachana', 'vachanaid', 'name'];

/**
 * A reviewer proposes a corrected text for the poets assigned to them; a publisher makes it public.
 * review_vachanas.published: empty = waiting, 0 = sent back to the reviewer, 1 = published.
 */
export default async function reviewRoutes(app, site) {
  const { db } = site;
  const reviewers = { preHandler: app.only(ROLES.reviewer, ROLES.admin) };
  const publishers = { preHandler: app.only(ROLES.publisher, ROLES.admin) };
  const FIND = 'SELECT r.*, v.vachana, v.vachanaid, v.name, v.vachanakaara_id, p.name AS poet, u.name AS reviewer FROM review_vachanas r JOIN vachanas v ON v.id = r.vachana_id LEFT JOIN vachanakaaras p ON p.id = v.vachanakaara_id LEFT JOIN users u ON u.id = r.reviewer_id';
  const comments = (id) => db.all('SELECT c.*, u.name AS who FROM review_comments c LEFT JOIN users u ON u.id = c.user_id WHERE c.review_vachana_id = ? AND c.comment > \'\' ORDER BY c.id', id);
  const thread = (c, list) => (list.length ? html`<section><h2>${c.t('ಸಂದೇಶಗಳು', 'Comments')}</h2><ul class="comments">${list.map((x) => html`<li><b>${x.who}</b> <span class="quiet">${c.date(x.created_at)}</span><p>${x.comment}</p></li>`)}</ul></section>` : '');
  /** A person works in their own address; an administrator may open anyone's. */
  const mine = async (req, reply) => {
    const { user, isAdmin } = req.c;
    if (user && !isAdmin && Number(req.params.uid) !== user.id) return reply.go(`/users/${user.id}/${req.url.split('/')[3]?.split('?')[0]}`);
  };
  const item = (c, r, href, note) => html`<li><a href="${c.href(href)}"><span><span lang="kn">${shorten(firstLine(r.review_vachana ?? r.vachana), 70)}</span><small lang="kn">${r.poet}${r.vachanaid ? ` ${c.n(r.vachanaid)}` : ''}</small></span><span class="quiet">${note}</span>${icon('chevron')}</a></li>`;

  // ---- Reviewer

  const reviewerTabs = (c, uid, on) => segmented(c.t('ಪರಿಶೀಲನೆ', 'Review'), [['', 'ಪರಿಶೀಲಿಸಬೇಕಾದವು', 'To review'], ['/reviewed_vachanas', 'ಪರಿಶೀಲಿಸಿದವು', 'Reviewed']].map(([p, kn, en]) => [c.t(kn, en), c.href(`/users/${uid}/review_vachanas${p}`), p === on]));
  app.get('/users/:uid/review_vachanas', { preHandler: [reviewers.preHandler, mine] }, async (req, reply) => {
    const { c } = req;
    const uid = Number(req.params.uid);
    const poets = await db.all('SELECT p.id, p.name FROM user_vachanakaaras a JOIN vachanakaaras p ON p.id = a.vachanakaara_id WHERE a.user_id = ? ORDER BY p.name', uid);
    const poet = poets.find((p) => p.id === Number(req.query.user_vachanakaara)) ?? poets[0];
    const page = pageNumber(req.query);
    const where = "FROM vachanas v WHERE v.vachanakaara_id = ? AND NOT EXISTS (SELECT 1 FROM review_vachanas r WHERE r.vachana_id = v.id AND (r.reviewer_id = ? OR r.published IS NULL OR r.published = 0))";
    const back = await db.all(`${FIND} WHERE r.reviewer_id = ? AND r.published = 0 ORDER BY r.id`, uid);
    const total = poet ? await db.value(`SELECT COUNT(*) ${where}`, poet.id, uid) : 0;
    const rows = poet ? await db.all(`SELECT v.* ${where} ORDER BY v.vachanaid, v.id LIMIT 50 OFFSET ?`, poet.id, uid, (page - 1) * 50) : [];
    return reply.page(layout(c, { title: c.t('ಪರಿಶೀಲನೆ', 'Review'), noindex: true, body: html`<h1>${c.t('ಪರಿಶೀಲನೆ', 'Review')}</h1>${reviewerTabs(c, uid, '')}
      ${back.length ? html`<section><h2>${c.t('ಮತ್ತೆ ನೋಡಬೇಕಾದವು', 'Sent back to you')}</h2><ul class="group group-tall">${back.map((r) => item(c, r, `/users/${uid}/review_vachanas/${r.id}/edit`, ''))}</ul></section>` : ''}
      ${!poets.length ? empty(c.t('ನಿಮಗೆ ಇನ್ನೂ ವಚನಕಾರರನ್ನು ವಹಿಸಿಲ್ಲ', 'No vachanakaras are assigned to you yet'), c.t('ನಿರ್ವಾಹಕರು ವಹಿಸಿದ ನಂತರ ಅವರ ವಚನಗಳು ಇಲ್ಲಿ ಕಾಣುತ್ತವೆ.', 'Once an administrator assigns them, their vachanas appear here.')) : html`
      ${poets.length > 1 ? html`<form class="filters"><label class="field"><span>${c.t('ವಚನಕಾರ', 'Vachanakara')}</span><select name="user_vachanakaara" data-submit>${poets.map((p) => html`<option value="${p.id}"${p.id === poet.id ? html` selected` : ''}>${p.name}</option>`)}</select></label><button class="button">${c.t('ತೋರಿಸು', 'Show')}</button></form>` : ''}
      <h2 lang="kn">${poet.name} <span class="quiet">${c.n(total)}</span></h2>${rows.length ? html`<ul class="group group-tall">${rows.map((v) => item(c, { ...v, poet: '' }, `/users/${uid}/review_vachanas/new?vachana_id=${v.id}`, ''))}</ul>${pager(c, page, total, 50)}` : empty(c.t('ಎಲ್ಲ ಮುಗಿದಿದೆ', 'All done'), c.t('ಈ ವಚನಕಾರರ ಎಲ್ಲ ವಚನಗಳನ್ನು ಪರಿಶೀಲಿಸಿದ್ದೀರಿ.', 'You have reviewed every vachana by this vachanakara.'))}`}` }));
  });
  app.get('/users/:uid/review_vachanas/reviewed_vachanas', { preHandler: [reviewers.preHandler, mine] }, async (req, reply) => {
    const { c } = req;
    const uid = Number(req.params.uid);
    const page = pageNumber(req.query);
    const total = await db.value('SELECT COUNT(*) FROM review_vachanas WHERE reviewer_id = ?', uid);
    const rows = await db.all(`${FIND} WHERE r.reviewer_id = ? ORDER BY r.id DESC LIMIT 50 OFFSET ?`, uid, (page - 1) * 50);
    const state = (r) => (r.published === 1 ? c.t('ಪ್ರಕಟವಾಗಿದೆ', 'Published') : r.published === 0 ? c.t('ಹಿಂತಿರುಗಿಸಲಾಗಿದೆ', 'Sent back') : c.t('ಕಾಯುತ್ತಿದೆ', 'Waiting'));
    return reply.page(layout(c, { title: c.t('ಪರಿಶೀಲಿಸಿದ ವಚನಗಳು', 'Reviewed vachanas'), noindex: true, body: html`<h1>${c.t('ಪರಿಶೀಲನೆ', 'Review')}</h1>${reviewerTabs(c, uid, '/reviewed_vachanas')}${rows.length ? html`<ul class="group group-tall">${rows.map((r) => item(c, r, r.published === 1 ? vachanaPath({ id: r.vachana_id, vachana: r.vachana }) : `/users/${uid}/review_vachanas/${r.id}/edit`, state(r)))}</ul>${pager(c, page, total, 50)}` : empty(c.t('ಇನ್ನೂ ಯಾವುದನ್ನೂ ಪರಿಶೀಲಿಸಿಲ್ಲ', 'Nothing reviewed yet'), '')}` }));
  });

  const form = async (c, uid, v, r) => layout(c, { title: c.t('ವಚನ ಪರಿಶೀಲನೆ', 'Review a vachana'), noindex: true, wide: true, body: html`<p><a class="backlink" href="${c.href(`/users/${uid}/review_vachanas?user_vachanakaara=${v.vachanakaara_id}`)}">${icon('back')}${c.t('ಪಟ್ಟಿಗೆ', 'Back to the list')}</a></p><h1>${c.t('ವಚನ ಪರಿಶೀಲನೆ', 'Review a vachana')}</h1><p lang="kn">${v.poet}</p>
    <form method="post" action="${c.href(`/users/${uid}/review_vachanas${r ? `/${r.id}` : ''}`)}" class="stack"><input type="hidden" name="vachana_id" value="${v.id}">${r ? html`<input type="hidden" name="seen" value="${seenHash(r, FIELDS)}">` : ''}
    <div class="split"><section><h2>${c.t('ಈಗಿರುವ ಪಠ್ಯ', 'Current text')}</h2><div class="verse" lang="kn">${verse(v.vachana)}</div></section>
    <section><h2>${c.t('ನಿಮ್ಮ ತಿದ್ದುಪಡಿ', 'Your correction')}</h2><label class="field"><span>${c.t('ವಚನ', 'Vachana')}</span><textarea name="review_vachana" lang="kn" class="verse" rows="16" required data-ime>
${r?.review_vachana ?? v.vachana}</textarea></label></section></div>
    <div class="filters"><label class="field"><span>${c.t('ವಚನ ಸಂಖ್ಯೆ', 'Vachana number')}</span><input type="number" name="review_vachanaid" min="0" value="${r?.review_vachanaid ?? v.vachanaid}"></label><label class="field"><span>${c.t('ಶೀರ್ಷಿಕೆ', 'Title')}</span><input name="review_name" maxlength="250" value="${r?.review_name ?? v.name}" data-ime></label></div>
    <label class="field"><span>${c.t('ಪ್ರಕಾಶಕರಿಗೆ ಸಂದೇಶ (ಬೇಕಿದ್ದರೆ)', 'Note for the publisher (optional)')}</span><textarea name="comment" rows="2" maxlength="2000" data-ime></textarea></label><button class="button">${c.t('ಪರಿಶೀಲನೆ ಕಳುಹಿಸು', 'Send review')}</button></form>${r ? thread(c, await comments(r.id)) : ''}` });
  const vachana = (id) => db.get('SELECT v.*, p.name AS poet FROM vachanas v LEFT JOIN vachanakaaras p ON p.id = v.vachanakaara_id WHERE v.id = ?', Number(id) || 0);
  const assigned = async (c, v) => c.isAdmin || Boolean(await db.value('SELECT id FROM user_vachanakaaras WHERE user_id = ? AND vachanakaara_id = ?', c.user.id, v.vachanakaara_id));
  const refuse = (c, reply) => reply.flash(c.t('ಈ ವಚನವನ್ನು ನಿಮಗೆ ವಹಿಸಿಲ್ಲ.', 'This vachana is not assigned to you.'), 'error').go(`/users/${c.user.id}/review_vachanas`);
  const values = (b) => ({ review_vachana: String(b.review_vachana ?? '').replace(/\r\n?/g, '\n').trimEnd().slice(0, 20000), review_vachanaid: parseInt(b.review_vachanaid, 10) || null, review_name: squish(b.review_name).slice(0, 250) || null });
  const say = async (id, user, text) => { const comment = String(text ?? '').trim().slice(0, 2000); if (comment) await db.insert('review_comments', { review_vachana_id: id, comment, user_id: user.id }); };

  app.get('/users/:uid/review_vachanas/new', { preHandler: [reviewers.preHandler, mine] }, async (req, reply) => {
    const v = await vachana(req.query.vachana_id);
    if (!v) return reply.callNotFound();
    if (!await assigned(req.c, v)) return refuse(req.c, reply);
    const open = await db.value('SELECT id FROM review_vachanas WHERE vachana_id = ? AND (published IS NULL OR published = 0)', v.id);
    return open ? reply.go(`/users/${req.params.uid}/review_vachanas/${open}/edit`) : reply.page(await form(req.c, req.params.uid, v));
  });
  app.post('/users/:uid/review_vachanas', { preHandler: [reviewers.preHandler, mine] }, async (req, reply) => {
    const { c, body } = req;
    const v = await vachana(body.vachana_id);
    if (!v) return reply.callNotFound();
    if (!await assigned(c, v)) return refuse(c, reply);
    const row = values(body);
    if (!row.review_vachana.trim()) return reply.flash(c.t('ವಚನ ಖಾಲಿ ಇರಬಾರದು.', 'The vachana cannot be empty.'), 'error').go(`/users/${req.params.uid}/review_vachanas/new?vachana_id=${v.id}`);
    const open = await db.value('SELECT id FROM review_vachanas WHERE vachana_id = ? AND (published IS NULL OR published = 0)', v.id);
    if (open) return reply.flash(c.t('ಈ ವಚನಕ್ಕೆ ಈಗಾಗಲೇ ಪರಿಶೀಲನೆ ಇದೆ. ಅದನ್ನೇ ತಿದ್ದಿ.', 'This vachana already has an open review. Change that one instead.'), 'error').go(`/users/${req.params.uid}/review_vachanas/${open}/edit`);
    const id = await db.insert('review_vachanas', { ...row, vachana_id: v.id, reviewer_id: c.user.id, reviewed: 1 });
    await say(id, c.user, body.comment);
    await site.log(c.user, 'create', 'ReviewVachana', id);
    return reply.flash(c.t('ಪರಿಶೀಲನೆ ಕಳುಹಿಸಲಾಗಿದೆ.', 'The review is sent.')).go(`/users/${req.params.uid}/review_vachanas?user_vachanakaara=${v.vachanakaara_id}`);
  });
  app.get('/users/:uid/review_vachanas/:id/edit', { preHandler: [reviewers.preHandler, mine] }, async (req, reply) => {
    const r = await db.get(`${FIND} WHERE r.id = ?`, Number(req.params.id) || 0);
    if (!r) return reply.callNotFound();
    if (!await assigned(req.c, r)) return refuse(req.c, reply);
    if (r.published === 1) return reply.go(vachanaPath({ id: r.vachana_id, vachana: r.vachana }));
    return reply.page(await form(req.c, req.params.uid, { ...r, id: r.vachana_id }, r));
  });
  app.post('/users/:uid/review_vachanas/:id', { preHandler: [reviewers.preHandler, mine] }, async (req, reply) => {
    const { c, body } = req;
    const r = await db.get(`${FIND} WHERE r.id = ?`, Number(req.params.id) || 0);
    if (!r) return reply.callNotFound();
    if (!await assigned(c, r)) return refuse(c, reply);
    const back = `/users/${req.params.uid}/review_vachanas`;
    if (r.published === 1) return reply.flash(c.t('ಇದು ಈಗಾಗಲೇ ಪ್ರಕಟವಾಗಿದೆ.', 'This is already published.'), 'error').go(back);
    const row = values(body);
    if (!row.review_vachana.trim()) return reply.flash(c.t('ವಚನ ಖಾಲಿ ಇರಬಾರದು.', 'The vachana cannot be empty.'), 'error').go(`${back}/${r.id}/edit`);
    const saved = body.seen === seenHash(r, FIELDS) && await db.update('review_vachanas', r.id, row, r);
    if (!saved) {
      const theirs = await db.get('SELECT * FROM review_vachanas WHERE id = ?', r.id);
      return reply.code(409).page(layout(c, { title: c.t('ಬದಲಾವಣೆ', 'Changed meanwhile'), noindex: true, wide: true, body: conflict(c, { fields: [['review_vachana', c.t('ವಚನ', 'Vachana')], ['review_vachanaid', c.t('ಸಂಖ್ಯೆ', 'Number')], ['review_name', c.t('ಶೀರ್ಷಿಕೆ', 'Title')]], theirs, mine: row, action: c.href(`${back}/${r.id}`), hidden: { comment: body.comment ?? '' }, link: c.href(`${back}/${r.id}/edit`) }) }));
    }
    await db.run('UPDATE review_vachanas SET published = NULL WHERE id = ? AND published = 0', r.id);
    await say(r.id, c.user, body.comment);
    return reply.flash(c.t('ಪರಿಶೀಲನೆ ಉಳಿಸಲಾಗಿದೆ.', 'The review is saved.')).go(back);
  });

  // ---- Publisher

  const publisherTabs = (c, uid, on) => segmented(c.t('ಪ್ರಕಟಣೆ', 'Publishing'), [['', 'ಪ್ರಕಟಿಸಬೇಕಾದವು', 'To publish'], ['/published_vachanas', 'ಪ್ರಕಟಿಸಿದವು', 'Published']].map(([p, kn, en]) => [c.t(kn, en), c.href(`/users/${uid}/publishers${p}`), p === on]));
  const isStale = (r) => r.vachana_changed > r.updated_at;
  app.get('/users/:uid/publishers', { preHandler: [publishers.preHandler, mine] }, async (req, reply) => {
    const { c } = req;
    const { uid } = req.params;
    const rows = await db.all(`${FIND} WHERE r.published IS NULL ORDER BY r.id LIMIT 500`);
    return reply.page(layout(c, { title: c.t('ಪ್ರಕಟಣೆ', 'Publishing'), noindex: true, body: html`<h1>${c.t('ಪ್ರಕಟಣೆ', 'Publishing')}</h1>${publisherTabs(c, uid, '')}<p><a href="${c.href('/admin/suggestions')}">${c.t('ಓದುಗರು ಸೂಚಿಸಿದ ತಿದ್ದುಪಡಿಗಳು', 'Corrections suggested by readers')}</a> <span class="quiet">${c.n(await db.value("SELECT COUNT(*) FROM suggestions WHERE status = 'pending'"))}</span></p>${rows.length ? html`<ul class="group group-tall">${rows.map((r) => item(c, r, `/users/${uid}/publishers/${r.id}`, r.reviewer))}</ul>
      <form method="post" action="${c.href(`/users/${uid}/publishers/publish_all_vachanas`)}" data-confirm="${c.t(`ಎಲ್ಲ ${c.n(rows.length)} ಪರಿಶೀಲನೆಗಳನ್ನು ಪ್ರಕಟಿಸಬೇಕೇ?`, `Publish all ${rows.length} reviews?`)}"><button class="button button-plain">${c.t('ಎಲ್ಲವನ್ನೂ ಪ್ರಕಟಿಸು', 'Publish all')}</button></form>` : empty(c.t('ಯಾವುದೂ ಕಾಯುತ್ತಿಲ್ಲ', 'Nothing is waiting'), c.t('ಹೊಸ ಪರಿಶೀಲನೆಗಳು ಇಲ್ಲಿ ಕಾಣುತ್ತವೆ.', 'New reviews appear here.'))}` }));
  });
  app.get('/users/:uid/publishers/published_vachanas', { preHandler: [publishers.preHandler, mine] }, async (req, reply) => {
    const { c } = req;
    const page = pageNumber(req.query);
    const uid = Number(req.params.uid);
    const total = await db.value('SELECT COUNT(*) FROM review_vachanas WHERE published = 1 AND publisher_id = ?', uid);
    const rows = await db.all(`${FIND} WHERE r.published = 1 AND r.publisher_id = ? ORDER BY r.id DESC LIMIT 50 OFFSET ?`, uid, (page - 1) * 50);
    return reply.page(layout(c, { title: c.t('ಪ್ರಕಟಿಸಿದ ವಚನಗಳು', 'Published vachanas'), noindex: true, body: html`<h1>${c.t('ಪ್ರಕಟಣೆ', 'Publishing')}</h1>${publisherTabs(c, uid, '/published_vachanas')}${rows.length ? html`<ul class="group group-tall">${rows.map((r) => item(c, r, vachanaPath({ id: r.vachana_id, vachana: r.vachana }), c.date(r.updated_at)))}</ul>${pager(c, page, total, 50)}` : empty(c.t('ಇನ್ನೂ ಯಾವುದನ್ನೂ ಪ್ರಕಟಿಸಿಲ್ಲ', 'Nothing published yet'), '')}` }));
  });
  app.get('/users/:uid/publishers/:id', { preHandler: [publishers.preHandler, mine] }, async (req, reply) => {
    const { c } = req;
    const { uid } = req.params;
    const r = await db.get(`${FIND.replace('SELECT', 'SELECT v.updated_at AS vachana_changed,')} WHERE r.id = ?`, Number(req.params.id) || 0);
    if (!r) return reply.callNotFound();
    if (r.published === 1) return reply.go(vachanaPath({ id: r.vachana_id, vachana: r.vachana }));
    const list = await comments(r.id);
    return reply.page(layout(c, { title: c.t('ಪರಿಶೀಲನೆ ಪ್ರಕಟಿಸಿ', 'Publish a review'), noindex: true, wide: true, body: html`<p><a class="backlink" href="${c.href(`/users/${uid}/publishers`)}">${icon('back')}${c.t('ಪಟ್ಟಿಗೆ', 'Back to the list')}</a></p><h1 lang="kn">${shorten(firstLine(r.vachana), 60)}</h1><p><span lang="kn">${r.poet}</span> <span class="quiet">${c.t('ಪರಿಶೀಲಿಸಿದವರು', 'Reviewed by')} ${r.reviewer}, ${c.date(r.updated_at)}</span></p>
      ${isStale(r) ? html`<p class="notice">${c.t('ಈ ಪರಿಶೀಲನೆಯ ನಂತರ ವಚನವನ್ನು ಬೇರೊಬ್ಬರು ತಿದ್ದಿದ್ದಾರೆ. ಪ್ರಕಟಿಸುವ ಮೊದಲು ಹೋಲಿಸಿ ನೋಡಿ.', 'The vachana was edited after this review was written. Compare the two before publishing.')}</p>` : ''}
      ${verse(r.vachana) === verse(r.review_vachana) ? html`<p class="notice">${c.t('ಪಠ್ಯದಲ್ಲಿ ಬದಲಾವಣೆ ಇಲ್ಲ.', 'The text is unchanged.')}</p><div class="verse" lang="kn">${verse(r.vachana)}</div>` : sideBySide(c, verse(r.vachana), verse(r.review_vachana), [c.t('ಈಗಿರುವ ಪಠ್ಯ', 'Current text'), c.t('ಪರಿಶೀಲನೆಯ ನಂತರ', 'After review')])}
      ${r.review_vachanaid !== r.vachanaid ? html`<p>${c.t('ವಚನ ಸಂಖ್ಯೆ', 'Vachana number')}: <del>${c.n(r.vachanaid)}</del> <ins>${r.review_vachanaid === null ? c.t('ಇಲ್ಲ', 'none') : c.n(r.review_vachanaid)}</ins></p>` : ''}
      ${thread(c, list)}<form method="post" action="${c.href(`/users/${uid}/publishers`)}" class="stack"><input type="hidden" name="reviewed_vachana" value="${r.id}"><input type="hidden" name="seen" value="${seenHash(r, [...FIELDS, ...TEXT_FIELDS])}">
      <label class="field"><span>${c.t('ಪರಿಶೀಲಕರಿಗೆ ಸಂದೇಶ', 'Note for the reviewer')}</span><textarea name="comment" rows="2" maxlength="2000" data-ime></textarea></label><div class="actions"><button class="button" name="commit" value="publish">${c.t('ಪ್ರಕಟಿಸು', 'Publish')}</button><button class="button button-plain" name="commit" value="reject-review">${c.t('ಹಿಂತಿರುಗಿಸು', 'Send back')}</button></div></form>` }));
  });

  async function publish(r, user) {
    const old = await db.get('SELECT * FROM vachanas WHERE id = ?', r.vachana_id);
    return db.saveVachana(r.vachana_id, { vachana: r.review_vachana, vachanaid: r.review_vachanaid ?? old.vachanaid, name: r.review_name ?? old.name, reviewed: 1 }, {
      userId: user.id, reviewerId: r.reviewer_id, old: { ...old, vachana: r.vachana },
      also: [['UPDATE review_vachanas SET published = 1, publisher_id = ?, updated_at = ? WHERE id = ?', user.id, now(), r.id]],
    });
  }
  app.post('/users/:uid/publishers', { preHandler: [publishers.preHandler, mine] }, async (req, reply) => {
    const { c, body } = req;
    const list = `/users/${req.params.uid}/publishers`;
    const r = await db.get(`${FIND} WHERE r.id = ?`, Number(body.reviewed_vachana) || 0);
    if (!r) return reply.callNotFound();
    const changed = () => reply.flash(c.t('ಈ ಪಠ್ಯ ಈಗಷ್ಟೇ ಬದಲಾಗಿದೆ. ಮತ್ತೆ ನೋಡಿ ಪ್ರಕಟಿಸಿ.', 'This text has just changed. Look again before publishing.'), 'error').go(`${list}/${r.id}`);
    if (r.published === 1 || body.seen !== seenHash(r, [...FIELDS, ...TEXT_FIELDS])) return changed();
    if (body.commit === 'reject-review') {
      await say(r.id, c.user, body.comment);
      await db.update('review_vachanas', r.id, { published: 0 });
      return reply.flash(c.t('ಪರಿಶೀಲಕರಿಗೆ ಹಿಂತಿರುಗಿಸಲಾಗಿದೆ.', 'Sent back to the reviewer.')).go(list);
    }
    if (!await publish(r, c.user)) return changed();
    await say(r.id, c.user, body.comment);
    await site.log(c.user, 'publish', 'ReviewVachana', r.id);
    await site.changed(true);
    return reply.flash(c.t('ಪ್ರಕಟಿಸಲಾಗಿದೆ.', 'Published.')).go(list);
  });
  // Publishing needs a form; the address on its own only opens the list.
  app.get('/users/:uid/publishers/publish_all_vachanas', (req, reply) => reply.go(`/users/${Number(req.params.uid) || 0}/publishers`));
  app.post('/users/:uid/publishers/publish_all_vachanas', { preHandler: [publishers.preHandler, mine] }, async (req, reply) => {
    const { c } = req;
    const rows = await db.all(`${FIND.replace('SELECT', 'SELECT v.updated_at AS vachana_changed,')} WHERE r.published IS NULL ORDER BY r.id LIMIT 500`);
    let done = 0;
    // A text edited after its review needs a person to compare the two.
    for (const r of rows) if (!isStale(r) && await publish(r, c.user)) done++;
    await site.log(c.user, 'publish_all', 'ReviewVachana', null, { done });
    if (done) await site.changed(true);
    const left = rows.length - done;
    return reply.flash(c.t(`${c.n(done)} ಪ್ರಕಟಿಸಲಾಗಿದೆ.${left ? ` ${c.n(left)} ಪರಿಶೀಲನೆಯ ನಂತರ ತಿದ್ದಲ್ಪಟ್ಟಿವೆ, ಅವನ್ನು ಒಂದೊಂದಾಗಿ ನೋಡಿ.` : ''}`, `${c.n(done)} published.${left ? ` ${left} were edited after their review, so look at them one by one.` : ''}`)).go(`/users/${req.params.uid}/publishers`);
  });
}
