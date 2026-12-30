import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import nodemailer from 'nodemailer';
import { loadCorpus } from './corpus.js';
import { READER, byline, markWomen } from './engage.js';
import { headKey } from './lexicon.js';
import { openDb } from './db.js';
import { shareRoutes } from './share.js';
import { compress, pageCache, pickEncoding } from './cache.js';
import { BLOCKED_BOTS, ROLES, crawlLimit, parseCookies, rateLimiter, sealer } from './security.js';
import { addresses, loadSite, wording } from './sites.js';
import { fold, istDate, kannadaDigits, vachanaPath, vachanakaaraPath, wordKey } from './text.js';
import { newTabs } from './html.js';
import { errorPage } from './views/layout.js';
import accountRoutes from './routes/account.js';
import adminRoutes from './routes/admin.js';
import apiRoutes from './routes/api.js';
import engageRoutes from './routes/engage.js';
import feedbackRoutes from './routes/feedback.js';
import nameReviewRoutes from './routes/name-review.js';
import noteRoutes from './routes/notes.js';
import removalRoutes from './routes/removal.js';
import publicRoutes from './routes/public.js';
import researchRoutes from './routes/research.js';
import reviewRoutes from './routes/review.js';

const PUBLIC_DIR = fileURLToPath(new URL('../public/', import.meta.url));
const SESSION_DAYS = 14;

export async function buildApp({ db, config, mailer, literature }) {
  literature ??= await loadSite(config.site);
  await markWomen(db, literature.women);
  const { inward, outward } = addresses(literature.paths);
  const app = Fastify({
    logger: config.log ?? false,
    trustProxy: config.trustProxy,
    return503OnClosing: false, // whoever is connected during a restart still gets a page
    bodyLimit: 1024 * 1024,
    routerOptions: { ignoreTrailingSlash: true, maxParamLength: 400 },
    // "/en/vachanas" is "/vachanas" in English.
    rewriteUrl(req) {
      const m = req.url.match(/^\/en(?=\/|\?|$)/);
      req.locale = m ? 'en' : 'kn';
      const rest = m ? req.url.slice(3) : req.url;
      return inward(rest.startsWith('/') ? rest : `/${rest}`);
    },
  });
  const manifest = existsSync(`${PUBLIC_DIR}assets/manifest.json`) ? JSON.parse(readFileSync(`${PUBLIC_DIR}assets/manifest.json`)) : {};
  // An icon's address changes with its content, so that no browser shows an old logo beside new ones.
  const icons = new Map(readdirSync(`${PUBLIC_DIR}icons`).map((f) => [f, `/icons/${f}?v=${createHash('sha256').update(readFileSync(`${PUBLIC_DIR}icons/${f}`)).digest('hex').slice(0, 8)}`]));
  const { seal, open } = sealer(config.secret);
  const cache = pageCache();
  const allow = rateLimiter();
  mailer ??= nodemailer.createTransport(config.smtpUrl);

  for (const name of ['content', 'texts']) {
    if (await db.value('SELECT value FROM meta WHERE name = ?', name) === undefined) await db.run('INSERT INTO meta (name, value) VALUES (?, 1)', name);
  }
  // Where readers' suggestions go. A preview keeps them apart from its database, which is replaced now and then.
  const inbox = config.inbox ? await openDb(config.inbox) : db;
  const versions = async () => Object.fromEntries((await db.all("SELECT name, value FROM meta WHERE name IN ('content', 'texts')")).map((r) => [r.name, r.value]));
  let seen = await versions();
  let glossary;
  let lexicon;
  let terms;
  let headwords; // of the dictionary, which only an import changes
  let numbers;
  let timer;
  const forget = () => { cache.clear(); glossary = null; lexicon = null; terms = null; numbers = null; };
  const byHead = (list, value) => { const m = new Map(); for (const x of list) { const k = headKey(x.word); if (!m.has(k)) m.set(k, []); m.get(k).push(value(x)); } return m; };
  /** Meanings that readers suggested and an administrator accepted. */
  const readers = async () => (await db.all("SELECT word, meaning AS meanings, name, affiliation, credit FROM word_meanings WHERE status = 'accepted' ORDER BY id"))
    .map((g) => ({ word: g.word.trim(), meanings: g.meanings.trim(), source: READER, by: g.credit ? byline(g) : '', key: wordKey(g.word), fold: fold(g.word) }));
  /** The own glossary for looking words up: the mark of a meaning that is not the ordinary one is taken off the word. */
  const unmarked = async () => {
    const mark = literature.hiddenMark?.[0];
    return (await site.glossary()).map((g) => {
      if (!mark || !g.word.endsWith(mark)) return g;
      const word = g.word.slice(0, -mark.length).trim();
      return { ...g, word, hidden: true, key: wordKey(word), fold: fold(word) };
    });
  };
  const closing = new AbortController();
  let again = false;
  const recount = () => {
    // Edits often come in groups, so wait a little and count once. Edits made during a count ask for one more.
    if (timer) { again = true; return; }
    timer = setTimeout(() => {
      again = false;
      site.loading = loadCorpus(db, closing.signal).then((corpus) => { site.corpus = corpus; headwords = null; forget(); }, (e) => { if (!closing.signal.aborted) app.log.error(e); })
        .then(() => { timer = null; if (again && !closing.signal.aborted) recount(); });
    }, config.recountAfter ?? 5000).unref();
  };

  const site = {
    db, inbox, config, mailer, seal, open, allow, cache, manifest, icons, literature, outward,
    t: wording(literature.words),
    /** Full address of a page, for links that leave the site. */
    url: (path) => config.siteUrl + outward(path),
    corpus: await loadCorpus(db),
    loading: Promise.resolve(),
    /** Call after any write that visitors can see. With true, the words are counted again too. */
    async changed(texts = false) {
      for (const name of texts ? ['content', 'texts'] : ['content']) {
        await db.run('UPDATE meta SET value = value + 1 WHERE name = ?', name);
        seen[name] = await db.value('SELECT value FROM meta WHERE name = ?', name);
      }
      forget();
      if (texts) recount();
    },
    /** Glossary entries with the keys they are searched by. */
    /** The glossary and the dictionary by headword, spelt as headword() asks for them. */
    lexicon: () => (lexicon ??= Promise.all([unmarked(), readers(), headwords ??= db.all('SELECT DISTINCT word, source FROM dictionary').then((rows) => byHead(rows, (r) => r))])
      .then(([own, theirs, dictionary]) => ({ glossary: byHead([...own, ...theirs], (g) => g), dictionary })).catch((e) => { lexicon = null; headwords = null; throw e; })),
    glossary: () => (glossary ??= db.all("SELECT id, word, meanings FROM glossaries WHERE word > '' ORDER BY word")
      .then((rows) => rows.map((g) => ({ id: g.id, word: g.word.trim(), meanings: (g.meanings ?? '').trim(), key: wordKey(g.word), fold: fold(g.word) })).sort((x, y) => (x.key < y.key ? -1 : 1)))),
    /** The glossary, then what readers added, then the printed glossaries that the site's settings credit, then the words of the texts from the general dictionaries.
        Entries of the last have no meanings here, because they are long: meaningsOf() reads them. */
    terms: () => (terms ??= Promise.all([unmarked(), readers(), ...Object.entries(literature.dictionaries ?? {}).filter(([, d]) => !d.general).map(([s]) => db.all('SELECT word, meaning AS meanings, source, page FROM dictionary WHERE source = ? ORDER BY id', s))])
      .then(([own, theirs, ...books]) => [...own, ...theirs, ...books.flat().map((g) => ({ ...g, key: wordKey(g.word), fold: fold(g.word) })),
        ...Object.keys(literature.dictionaries ?? {}).filter((s) => literature.dictionaries[s].general).flatMap((s) => site.corpus.entries.filter((e) => e[2] === s))
          .map(([id, word, source]) => ({ entry: Number(id), word, source, key: headKey(word), fold: fold(word) }))]).catch((e) => { terms = null; throw e; })),
    /** The same entries, with the meanings that terms() leaves out. */
    async meaningsOf(list) {
      const ids = list.filter((g) => g.entry).map((g) => g.entry);
      const text = new Map(ids.length ? (await db.all(`SELECT id, meaning FROM dictionary WHERE id IN (${ids.map(() => '?')})`, ...ids)).map((r) => [r.id, r.meaning]) : []);
      return list.map((g) => (g.entry ? { ...g, meanings: text.get(g.entry) ?? '' } : g));
    },
    /** Vachanas by "volume:number", as printed books refer to them. Null where a number is not unique. */
    numbers: () => (numbers ??= db.all('SELECT v.id, v.vachanaid AS n, b.book_volume AS volume FROM vachanas v JOIN vachanakaaras p ON p.id = v.vachanakaara_id JOIN reference_books b ON b.id = COALESCE(v.source_book_id, p.reference_book_id) WHERE v.vachanaid IS NOT NULL').then((rows) => {
      const m = new Map();
      for (const r of rows) {
        const volume = r.volume?.match(/[೦-೯]+\s*$/)?.[0].trim();
        if (volume) { const k = `${volume}:${kannadaDigits(r.n)}`; m.set(k, m.has(k) ? null : r.id); }
      }
      return m;
    }).catch((e) => { numbers = null; throw e; })),
    log: (user, key, type, id, details) => db.insert('activities', { trackable_id: id, trackable_type: type, owner_id: user?.id ?? null, owner_type: 'User', key: `${type.toLowerCase()}.${key}`, parameters: details ? JSON.stringify(details) : null }),
  };
  // Another copy of the app may have written to the same database.
  const watch = setInterval(async () => {
    try {
      const v = await versions();
      if (v.texts !== seen.texts) recount();
      if (v.texts !== seen.texts || v.content !== seen.content) forget();
      seen = v;
    } catch (e) { app.log.error(e); }
  }, 3000).unref();
  app.addHook('onClose', async () => { clearInterval(watch); clearTimeout(timer); closing.abort(); await site.loading; if (inbox !== db) await inbox.close(); });
  app.decorate('site', site);
  app.decorateRequest('c', null);
  app.decorateReply('private', false);
  app.decorateReply('page', function page(view) { return this.type('text/html; charset=utf-8').send(newTabs(String(view), config.siteUrl)); });
  app.decorateReply('flash', function flash(text, kind = 'ok') { return cookie(this, 'flash', seal({ text, kind }), 60); });
  app.decorateReply('setCookie', function set(name, value, seconds) { return cookie(this, name, value, seconds); });
  app.decorateReply('signIn', function signIn(user) {
    return cookie(this, 'session', seal({ uid: user.id, salt: user.encrypted_password.slice(0, 29), exp: Date.now() + SESSION_DAYS * 864e5 }), SESSION_DAYS * 86400);
  });
  /** Redirect inside the site, keeping the language. */
  app.decorateReply('go', function go(path, code = 303) { return this.redirect(this.request.c.href(path), code); });

  function cookie(reply, name, value, seconds) {
    return reply.header('set-cookie', `${name}=${value}; Path=/; Max-Age=${value ? seconds : 0}; HttpOnly; SameSite=Lax${config.production ? '; Secure' : ''}`);
  }

  app.addContentTypeParser('application/x-www-form-urlencoded', { parseAs: 'string' }, (req, body, done) => {
    const out = {};
    for (const [k, v] of new URLSearchParams(body)) {
      if (k.endsWith('[]')) (out[k.slice(0, -2)] ??= []).push(v);
      else out[k] = v;
    }
    done(null, out);
  });

  if (existsSync(PUBLIC_DIR)) {
    await app.register(fastifyStatic, {
      root: PUBLIC_DIR, wildcard: false, preCompressed: true, cacheControl: false,
      setHeaders(reply, path) {
        reply.header('cache-control', path.includes('/assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=3600');
      },
    });
  }

  const cspScripts = ["'self'", ...(config.analyticsId ? ['https://www.googletagmanager.com'] : [])];
  /** Only the donation page may run Razorpay's button, which needs eval. */
  const csp = (pay) => [
    "default-src 'self'", `script-src ${cspScripts.join(' ')}${pay ? " https://checkout.razorpay.com 'unsafe-eval'" : ''}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: https:",
    "font-src 'self'", `connect-src 'self'${pay ? ' https://*.razorpay.com' : ''} https://*.google-analytics.com https://*.analytics.google.com https://archive.org`,
    `frame-src ${pay ? 'https://razorpay.com https://*.razorpay.com' : 'https://archive.org'}`, "object-src 'none'", "base-uri 'self'", `form-action 'self'${pay ? ' https://*.razorpay.com' : ''}`, "frame-ancestors 'self'",
  ].join('; ');
  const CSP = csp(false); const PAY_CSP = csp(true);

  const home = new URL(config.siteUrl);
  const PATHS = { vachanas: ['vachana', vachanaPath], vachanakaaras: ['name', vachanakaaraPath] };
  /** Rails gave most pages several addresses. Search engines should learn one, in a single step. Null when this is it. */
  async function oneAddress(req) {
    const u = new URL(req.url, 'http://x');
    const host = String(req.headers.host ?? '').toLowerCase();
    const origin = host === `www.${home.host}` || (home.protocol === 'https:' && host === home.host && req.headers['x-forwarded-proto'] === 'http') ? home.origin : '';
    let locale = req.raw.locale;
    let changed = false;
    if (u.searchParams.has('locale')) { locale = u.searchParams.get('locale') === 'en' ? 'en' : u.searchParams.get('locale') === 'kn' ? 'kn' : locale; u.searchParams.delete('locale'); changed = true; }
    if (/^\/researches(\/|$)/.test(u.pathname)) { u.pathname = u.pathname.replace('/researches', '/research'); changed = true; }
    const m = u.pathname.match(/^\/(vachanas|vachanakaaras|research)\/([^/]+)(\/cite)?\/?$/);
    if (m) {
      const extra = ['id', 'start_letter'].filter((k) => u.searchParams.has(k));
      for (const k of extra) u.searchParams.delete(k);
      if (extra.length) changed = true;
      const [column, path] = PATHS[m[1]] ?? [];
      if (path && /^\d{1,9}(?:-|$)/.test(m[2]) && !/^\d+-[0-9a-f]{9}$/.test(m[2])) {
        const row = await db.get(`SELECT id, ${column} FROM ${m[1]} WHERE id = ?`, parseInt(m[2], 10));
        if (row) { u.pathname = path(row) + (m[3] ?? ''); changed = true; }
      }
    }
    return origin || changed ? origin + (locale === 'en' ? `/en${u.pathname === '/' ? '' : outward(u.pathname)}` : outward(u.pathname)) + u.search : null;
  }

  let day = istDate();
  app.addHook('onRequest', async (req, reply) => {
    reply.header('content-security-policy', req.routeOptions.url === '/support' ? PAY_CSP : CSP).header('x-content-type-options', 'nosniff').header('referrer-policy', 'strict-origin-when-cross-origin');
    if (config.production) reply.header('strict-transport-security', 'max-age=31536000');
    if (config.noindex) reply.header('x-robots-tag', 'noindex, nofollow');
    if (BLOCKED_BOTS.test(req.headers['user-agent'] ?? '')) return reply.code(403).type('text/plain').send('Forbidden');
    if (req.url.startsWith('/assets/')) return;

    // The text of the day changes at midnight in India.
    if (day !== istDate()) { day = istDate(); cache.clear(); }

    if (req.method === 'GET' || req.method === 'HEAD') {
      const to = await oneAddress(req);
      if (to) return reply.redirect(to, 301);
    }
    const cookies = parseCookies(req.headers.cookie);
    const { locale } = req.raw;
    if (req.method === 'GET' && !cookies.session && !cookies.flash) {
      req.cacheKey = `${locale} ${req.url}`;
      const hit = cache.get(req.cacheKey);
      if (hit) return sendCached(req, reply, hit);
    }
    if (!allow(`all:${req.ip}`, crawlLimit(req.headers['user-agent']), 300)) return tooMany(req, reply);

    const session = cookies.session ? open(cookies.session) : null;
    let user = null;
    if (session && session.exp > Date.now()) {
      user = await db.get("SELECT * FROM users WHERE id = ? AND status = 'active'", session.uid) ?? null;
      if (user && user.encrypted_password.slice(0, 29) !== session.salt) user = null; // password changed since
    }
    if (cookies.session && !user) reply.setCookie('session', '');
    const flash = cookies.flash ? open(cookies.flash) : null;
    if (cookies.flash) reply.setCookie('flash', '');
    req.c = context(site, req, { locale, user, flash, cookies });
  });

  // A preview takes nothing in but words to look up, feedback, suggestions and requests for removal, which nobody sees before a reviewer, and the answers of the scholar with the private address.
  if (config.preview) {
    app.addHook('preValidation', async (req, reply) => {
      const path = req.routeOptions.url ?? '';
      if (req.method === 'POST' ? ['/glossaries/search', '/feedback', '/suggestions', '/word-meanings', '/reading-lists', '/removal-request', '/name-review/:key/:n'].includes(path) : ['GET', 'HEAD', 'OPTIONS'].includes(req.method) && !/^\/(login|users|account)(\/|$)/.test(path)) return;
      return reply.code(403).page(errorPage(req.c, 'preview'));
    });
  }

  // Forms may only be posted from this site. Browsers send at least one of these headers with every POST.
  app.addHook('preValidation', async (req, reply) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || req.routeOptions.config?.external) return;
    const from = req.headers['sec-fetch-site'];
    let ok = from === 'same-origin' || from === 'none';
    if (!from && req.headers.origin) { try { ok = new URL(req.headers.origin).host === req.headers.host; } catch { ok = false; } }
    if (!ok) return reply.code(403).page(errorPage(req.c, 403));
  });

  app.addHook('onSend', async (req, reply, body) => {
    if (typeof body !== 'string' || body.length < 200 || reply.getHeader('content-encoding')) return body;
    const type = String(reply.getHeader('content-type') ?? '');
    if (!/^text\/|json|xml/.test(type)) return body;
    if (req.cacheKey && reply.statusCode === 200 && !reply.private && !reply.getHeader('set-cookie') && !reply.getHeader('content-disposition')) {
      return cachedBody(req, reply, cache.set(req.cacheKey, body, type));
    }
    if (!reply.getHeader('cache-control')) reply.header('cache-control', 'private, no-store');
    const enc = pickEncoding(req.headers['accept-encoding']);
    if (!enc) return body;
    const out = compress(Buffer.from(body), enc, 4);
    reply.header('content-encoding', enc).header('vary', 'Accept-Encoding').header('content-length', out.length);
    return out;
  });
  function cachedBody(req, reply, page) {
    reply.header('content-type', page.type).header('etag', page.etag)
      .header('cache-control', 'public, max-age=0, must-revalidate').header('vary', 'Accept-Encoding, Cookie');
    if (req.headers['if-none-match']?.includes(page.etag.slice(1, -1))) {
      reply.code(304).removeHeader('content-length');
      return '';
    }
    const accept = pickEncoding(req.headers['accept-encoding']);
    if (accept) page[accept] ??= compress(page[''], accept);
    if (accept) reply.header('content-encoding', accept);
    reply.header('content-length', page[accept].length);
    return page[accept];
  }
  function sendCached(req, reply, page) {
    const body = cachedBody(req, reply, page);
    return reply.send(body);
  }
  function tooMany(req, reply) {
    return reply.code(429).header('retry-after', '60').type('text/plain; charset=utf-8').send('ತುಂಬಾ ವಿನಂತಿಗಳು. ಒಂದು ನಿಮಿಷ ಬಿಟ್ಟು ಪ್ರಯತ್ನಿಸಿ. Too many requests. Please try again in a minute.');
  }
  app.decorate('limit', (name, max, seconds) => async (req, reply) => {
    if (!allow(`${name}:${req.ip}`, typeof max === 'function' ? max(req) : max, seconds)) return tooMany(req, reply);
  });
  /** Only these roles may enter. Without roles, anyone signed in. */
  app.decorate('only', (...roles) => async (req, reply) => {
    const { user } = req.c;
    if (!user) return reply.go(`/login?next=${encodeURIComponent(req.method === 'GET' ? req.url : '/')}`);
    if (roles.length && !roles.includes(user.role_id)) return reply.code(403).page(errorPage(req.c, 403));
  });

  app.setNotFoundHandler((req, reply) => reply.code(404).page(errorPage(req.c ?? context(site, req, { locale: 'kn' }), 404)));
  app.setErrorHandler((err, req, reply) => {
    const code = err.statusCode && err.statusCode < 500 ? err.statusCode : 500;
    if (code === 500) (config.log ? req.log.error(err) : console.error(err));
    return reply.code(code).page(errorPage(req.c ?? context(site, req, { locale: 'kn' }), code));
  });

  shareRoutes(app, site);
  for (const routes of [publicRoutes, researchRoutes, noteRoutes, feedbackRoutes, engageRoutes, removalRoutes, nameReviewRoutes, accountRoutes, reviewRoutes, adminRoutes, apiRoutes]) await app.register(routes, site);
  return app;
}

/** What every view needs to know about the visitor. */
function context(site, req, { locale, user = null, flash = null, cookies = {} }) {
  const en = locale === 'en';
  const number = new Intl.NumberFormat(en ? 'en-IN' : 'kn-IN-u-nu-knda');
  const decimal = new Intl.NumberFormat(en ? 'en-IN' : 'kn-IN-u-nu-knda', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const isAdmin = user?.role_id === ROLES.admin;
  return {
    site, locale, en, user, flash, cookies, url: req.url, path: req.url.split('?')[0], query: req.query ?? {},
    /** The ids of the women, where the visitor asked for them alone. */
    women: req.query?.women === '1' && site.corpus.women.length ? site.corpus.women : null,
    isAdmin, isStaff: Boolean(user && user.role_id !== ROLES.scholar),
    t: (kn, english) => site.t(en ? english : kn),
    /** Marks a visitor's or the database's words inside t(), so that they are never reworded. */
    u: (s) => `\u0001${s ?? ''}\u0001`,
    name: site.literature.name[en ? 1 : 0],
    n: (x) => number.format(x ?? 0),
    d: (x) => decimal.format(x ?? 0),
    date: (s) => (s ? new Intl.DateTimeFormat(en ? 'en-IN' : 'kn-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' }).format(new Date(`${s.replace(' ', 'T')}Z`)) : ''),
    asset: (name) => `/assets/${site.manifest[name] ?? name}`,
    /** An icon of this literature: 'logo.png' is public/icons/<id>-logo.png. */
    iconFile: (name) => site.icons.get(`${site.literature.id}-${name}`),
    href: (path) => (!path.startsWith('/') ? path : en ? `/en${path === '/' ? '' : site.outward(path)}` : site.outward(path)),
    /** The current address with some query values changed. */
    with(changes, path) {
      const q = new URLSearchParams(req.query);
      for (const [k, v] of Object.entries(changes)) if (v === null || v === undefined || v === '') q.delete(k); else q.set(k, v);
      const s = q.toString();
      return this.href((path ?? this.path) + (s ? `?${s}` : ''));
    },
  };
}
