import { vachanaPath, verse } from '../views/ui.js';

const TEXT = "SELECT v.id, v.vachana, p.name AS poet FROM vachanas v LEFT JOIN vachanakaaras p ON p.id = v.vachanakaara_id WHERE v.id = ?";
const NOTES = 'SELECT a.*, u.name AS author FROM annotations a LEFT JOIN users u ON u.id = a.user_id';

/** Where the quoted passage stands now, or null when it is gone. The text may have been corrected since. */
export function locate(text, { quote, start_at: start, prefix = '', suffix = '' }) {
  if (text.slice(start, start + quote.length) === quote) return start;
  let best = null;
  for (let i = text.indexOf(quote); i >= 0; i = text.indexOf(quote, i + 1)) {
    let same = 0;
    for (let k = 1; k <= prefix.length && text[i - k] === prefix.at(-k); k++) same++;
    for (let k = 0; k < suffix.length && text[i + quote.length + k] === suffix[k]; k++) same++;
    const near = -Math.abs(i - start);
    if (!best || same > best.same || (same === best.same && near > best.near)) best = { i, same, near };
  }
  return best ? best.i : null;
}

/** W3C Web Annotation. */
export const annotation = (site, n, v) => ({
  '@context': 'http://www.w3.org/ns/anno.jsonld', id: `${site.config.siteUrl}/notes/${n.id}`, type: 'Annotation', motivation: n.body ? 'commenting' : 'highlighting',
  created: `${n.created_at.replace(' ', 'T')}Z`, modified: `${n.updated_at.replace(' ', 'T')}Z`, ...(n.author && { creator: { type: 'Person', name: n.author } }),
  ...(n.body && { body: { type: 'TextualBody', value: n.body, format: 'text/plain' } }),
  target: { source: site.url(vachanaPath(v)), selector: [{ type: 'TextQuoteSelector', exact: n.quote, prefix: n.prefix ?? '', suffix: n.suffix ?? '' }, { type: 'TextPositionSelector', start: n.start_at, end: n.end_at }] },
});

export default async function noteRoutes(app, site) {
  const { db } = site;
  const member = { preHandler: async (req, reply) => (req.c.user ? undefined : reply.code(401).send({ error: 'sign in' })) };

  app.get('/vachanas/:id/notes', async (req, reply) => {
    reply.private = true;
    const { user, isAdmin } = req.c;
    const v = await db.get(TEXT, parseInt(req.params.id, 10) || 0);
    if (!v) return reply.code(404).send({ error: 'not found' });
    const text = verse(v.vachana);
    const rows = await db.all(`${NOTES} WHERE a.vachana_id = ? AND (a.user_id = ? OR (a.visibility = 'public' AND a.status = 'approved')) ORDER BY a.start_at, a.id`, v.id, user?.id ?? 0);
    return reply.send(rows.map((n) => {
      const start = locate(text, n);
      return { id: n.id, start, end: start === null ? null : start + n.quote.length, quote: n.quote, body: n.body, visibility: n.visibility, status: n.status, author: n.author, mine: n.user_id === user?.id, date: req.c.date(n.created_at), can: n.user_id === user?.id || isAdmin };
    }));
  });
  app.get('/vachanas/:id/annotations.jsonld', async (req, reply) => {
    const v = await db.get(TEXT, parseInt(req.params.id, 10) || 0);
    if (!v) return reply.callNotFound();
    const rows = await db.all(`${NOTES} WHERE a.vachana_id = ? AND a.visibility = 'public' AND a.status = 'approved' ORDER BY a.id`, v.id);
    return reply.type('application/ld+json; charset=utf-8').send(JSON.stringify({ '@context': 'http://www.w3.org/ns/anno.jsonld', type: 'AnnotationCollection', total: rows.length, first: { type: 'AnnotationPage', items: rows.map((n) => annotation(site, n, v)) } }));
  });

  app.post('/notes', { preHandler: [app.limit('notes', 60, 60), member.preHandler] }, async (req, reply) => {
    const b = req.body ?? {};
    const v = await db.get(TEXT, Number(b.vachana_id) || 0);
    const text = v && verse(v.vachana);
    const start = Number(b.start);
    const end = Number(b.end);
    if (!v || !Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start || end > text.length) return reply.code(400).send({ error: 'bad passage' });
    const visibility = b.visibility === 'public' ? 'public' : 'private';
    const id = await db.insert('annotations', {
      vachana_id: v.id, user_id: req.c.user.id, start_at: start, end_at: end, quote: text.slice(start, end), prefix: text.slice(Math.max(0, start - 32), start), suffix: text.slice(end, end + 32),
      body: String(b.body ?? '').trim().slice(0, 5000), visibility, status: visibility === 'public' && !req.c.isStaff ? 'pending' : 'approved',
    });
    await site.log(req.c.user, 'create', 'Annotation', id);
    if (visibility === 'public') await site.changed();
    return reply.code(201).send({ id });
  });

  /** The note, when this person may change it. */
  const own = async (req) => {
    const n = await db.get('SELECT * FROM annotations WHERE id = ?', parseInt(req.params.id, 10) || 0);
    return n && (n.user_id === req.c.user.id || req.c.isAdmin) ? n : null;
  };
  app.post('/notes/:id', member, async (req, reply) => {
    const n = await own(req);
    if (!n || n.user_id !== req.c.user.id) return reply.code(404).send({ error: 'not found' });
    const visibility = req.body?.visibility === 'public' ? 'public' : 'private';
    await db.update('annotations', n.id, { body: String(req.body?.body ?? '').trim().slice(0, 5000), visibility, status: visibility === 'public' && !req.c.isStaff ? 'pending' : 'approved' });
    await site.changed();
    return reply.send({ id: n.id });
  });
  app.post('/notes/:id/delete', member, async (req, reply) => {
    const n = await own(req);
    if (!n) return reply.code(404).send({ error: 'not found' });
    await db.run('DELETE FROM annotations WHERE id = ?', n.id);
    await site.changed();
    return reply.send({ ok: true });
  });

  app.get('/account/notes.jsonld', { preHandler: app.only() }, async (req, reply) => {
    const rows = await db.all(`${NOTES} WHERE a.user_id = ? ORDER BY a.id`, req.c.user.id);
    const texts = new Map((await db.byIds('SELECT id, vachana FROM vachanas WHERE id', [...new Set(rows.map((n) => n.vachana_id))])).map((v) => [v.id, v]));
    reply.private = true;
    return reply.header('content-disposition', 'attachment; filename="notes.jsonld"').type('application/ld+json; charset=utf-8')
      .send(JSON.stringify({ '@context': 'http://www.w3.org/ns/anno.jsonld', type: 'AnnotationCollection', total: rows.length, first: { type: 'AnnotationPage', items: rows.filter((n) => texts.has(n.vachana_id)).map((n) => annotation(site, n, texts.get(n.vachana_id))) } }, null, 1));
  });
}
