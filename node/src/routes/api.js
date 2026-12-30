import { validSignature } from '../security.js';
import { formSets } from '../forms.js';
import { istDate, now, romanize, squish } from '../text.js';
import { VACHANAS, engineMode, vachanaPath, vachanakaaraPath, verse } from '../views/ui.js';
import { dailyVachana } from './public.js';

export default async function apiRoutes(app, site) {
  const { db, config } = site;
  const limited = { preHandler: app.limit('api', 120, 60) };
  const short = (v) => ({ id: v.id, vachanaid: v.vachanaid, vachana: verse(v.vachana), vachanakaara: { id: v.vachanakaara_id, name: v.poet } });
  const some = async (n, poet) => {
    const ids = site.corpus.docs.filter((d) => !poet || d.poet === poet).map((d) => d.id);
    return (await db.byIds(VACHANAS, Array.from({ length: Math.min(n, ids.length) }, () => ids[Math.floor(Math.random() * ids.length)]))).map(short);
  };
  // The addresses and shapes of the Rails API.
  app.get('/api/homes', limited, async (req, reply) => reply.send({ site: site.literature.name[0], vachanas: site.corpus.size.docs, vachanakaaras: site.corpus.size.poets, words: site.corpus.size.tokens }));
  app.get('/api/today_vachana', limited, async (req, reply) => {
    const v = await dailyVachana(site);
    return reply.send({ vachana: v ? { ...short(v), date: istDate() } : null });
  });
  app.get('/api/vachanas', limited, async (req, reply) => { reply.private = true; return reply.send(await some(5)); });
  app.get('/api/vachanas/pada', limited, async (req, reply) => {
    const q = squish(req.query.pada ?? req.query.word ?? req.query.q).slice(0, 100);
    const hits = q ? site.corpus.byVachana(site.corpus.search(q)).slice(0, 50) : [];
    return reply.send((await db.byIds(VACHANAS, hits.map((h) => h.id))).map(short));
  });
  app.get('/api/vachanakaaras', limited, async (req, reply) => {
    const all = [...site.corpus.poets.values()].map((p) => ({ id: p.id, name: p.name }));
    return reply.send(req.query.all ? all : all.slice(0, 5));
  });
  app.get('/api/vachanakaaras/:id', limited, async (req, reply) => {
    const p = site.corpus.poets.get(parseInt(req.params.id, 10));
    if (!p) return reply.code(404).send({ error: 'not found' });
    reply.private = true;
    return reply.send({ id: p.id, name: p.name, vachanas: await some(5, p.id) });
  });

  /** One format for every literature, so that a later page can put the answers of several sites together. */
  app.get('/api/search', { preHandler: app.limit('search', 60, 60) }, async (req, reply) => {
    const q = squish(req.query.q).slice(0, 200);
    if (!q) return reply.code(400).send({ error: 'q is required' });
    const offset = Math.min(200, Math.max(0, parseInt(req.query.offset, 10) || 0)) // enough to show results, too little to copy the texts;
    const limit = Math.min(20, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const { corpus, literature } = site;
    const mode = ['exact', 'forms', 'starts', 'ends', 'contains', 'all'].includes(req.query.match) ? req.query.match : engineMode(req.query.search_type);
    const found = corpus.search(q, mode, { sets: mode === 'forms' ? (await formSets(site, q, req.query)).sets : undefined });
    const hits = corpus.byVachana(found);
    const count = new Map(hits.map((h) => [h.id, h.count]));
    const rows = await db.byIds(VACHANAS, hits.slice(offset, offset + limit).map((h) => h.id));
    reply.header('access-control-allow-origin', '*');
    return reply.send({ literature: literature.id, name: literature.name, query: q, total: hits.length, occurrences: found.hits.length, words: corpus.size.tokens, offset,
      results: rows.map((v) => ({ id: `${literature.id}:${v.id}`, literature: literature.id, number: v.vachanaid, text: verse(v.vachana), latin: romanize(verse(v.vachana)), count: count.get(v.id),
        author: { id: `${literature.id}:${v.vachanakaara_id}`, name: v.poet, url: site.url(vachanakaaraPath({ id: v.vachanakaara_id, name: v.poet })) }, url: site.url(vachanaPath(v)) })) });
  });

  // ---- Donations. The browser may only announce one; Razorpay's signed message completes it.

  app.post('/donations', { preHandler: app.limit('donate', 10, 600) }, async (req, reply) => {
    const b = req.body?.donation ?? req.body ?? {};
    const text = (v, n) => (v ? String(v).slice(0, n) : null);
    const payment = text(b.payment_id, 100);
    if (!payment) return reply.code(422).send({ success: false, errors: ['payment_id is required'] });
    const old = await db.get('SELECT id, status FROM donations WHERE payment_id = ?', payment);
    const amount = Number(b.amount);
    const id = old?.id ?? await db.insert('donations', { donor_name: text(b.donor_name, 200), donor_email: text(b.donor_email, 200), payment_id: payment, razorpay_order_id: text(b.razorpay_order_id, 100), amount: amount > 0 && amount < 1e8 ? amount : null, status: 'pending' });
    return reply.send({ success: true, donation: { id, status: old?.status ?? 'pending' } });
  });
  await app.register(async (hook) => {
    // The signature covers the exact bytes, so this route reads the body as it came.
    hook.removeContentTypeParser('application/json');
    hook.addContentTypeParser('application/json', { parseAs: 'buffer' }, (req, body, done) => done(null, body));
    hook.post('/donations/webhook', { config: { external: true } }, async (req, reply) => {
      if (!config.razorpayWebhookSecret) return reply.code(503).send({ status: 'not configured' });
      if (!Buffer.isBuffer(req.body) || !validSignature(req.body, req.headers['x-razorpay-signature'], config.razorpayWebhookSecret)) return reply.code(400).send({ status: 'bad signature' });
      let event;
      try { event = JSON.parse(req.body); } catch { return reply.code(400).send({ status: 'bad body' }); }
      const p = event.event === 'payment.captured' && event.payload?.payment?.entity;
      if (p?.id) {
        const done = { status: 'completed', paid_at: now(), amount: p.amount / 100, currency: p.currency };
        const id = await db.value('SELECT id FROM donations WHERE payment_id = ?', p.id);
        if (id) await db.update('donations', id, done);
        else await db.insert('donations', { ...done, payment_id: p.id, donor_email: p.email ?? null });
      }
      return reply.send({ status: 'ok' });
    });
  });
}
