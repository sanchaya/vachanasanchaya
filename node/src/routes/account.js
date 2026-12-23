import bcrypt from 'bcryptjs';
import { html, icon } from '../html.js';
import { sha256, token } from '../security.js';
import { now, squish } from '../text.js';
import { home, layout } from '../views/layout.js';
import { empty, shorten, vachanaPath } from '../views/ui.js';

export const hashPassword = (p) => bcrypt.hash(p, 11);
export const MIN_PASSWORD = 8;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const cleanEmail = (s) => { const e = String(s ?? '').trim().toLowerCase().slice(0, 200); return EMAIL.test(e) ? e : null; };
/** bcrypt reads 72 bytes, so a longer password would be cut without notice. */
export const passwordProblem = (c, p) => (String(p ?? '').length < MIN_PASSWORD ? c.t(`ಗುಪ್ತಪದ ಕನಿಷ್ಠ ${c.n(MIN_PASSWORD)} ಅಕ್ಷರ ಇರಲಿ.`, `Use at least ${MIN_PASSWORD} characters for the password.`)
  : Buffer.byteLength(p) > 72 ? c.t('ಗುಪ್ತಪದ ತುಂಬಾ ಉದ್ದವಾಗಿದೆ.', 'The password is too long.') : null);
const NOBODY = bcrypt.hashSync(token(), 10); // so that an unknown email takes as long as a wrong password

/** A link to set a password. Only its fingerprint is stored. */
export async function resetLink(site, user) {
  const t = token();
  await site.db.update('users', user.id, { reset_password_token: sha256(t), reset_password_sent_at: now() });
  return `${site.config.siteUrl}/users/password/edit?reset_password_token=${t}`;
}

export default async function accountRoutes(app, site) {
  const { db, mailer, config } = site;
  const next = (s) => (/^\/(?!\/)[^\\\x00-\x1f]*$/.test(String(s ?? '')) ? String(s) : null);
  const card = (c, title, body, extra) => layout(c, { title, noindex: true, body: html`<div class="card-page"><h1>${title}</h1>${body}${extra ?? ''}</div>` });
  const field = (label, attrs) => html`<label class="field"><span>${label}</span><input ${attrs}></label>`;

  const login = (c, { email = '', problem, to } = {}) => card(c, c.t('ಪ್ರವೇಶ', 'Sign in'), html`${problem ? html`<p class="notice notice-bad" role="alert">${problem}</p>` : ''}
    <form method="post" action="${c.href('/users/sign_in')}" class="stack"><input type="hidden" name="next" value="${to ?? ''}">
    ${field(c.t('ಇಮೇಲ್', 'Email'), html`type="email" name="email" value="${email}" required autocomplete="username" autofocus`)}
    ${field(c.t('ಗುಪ್ತಪದ', 'Password'), html`type="password" name="password" required autocomplete="current-password"`)}
    <button class="button">${c.t('ಪ್ರವೇಶಿಸಿ', 'Sign in')}</button></form>`, html`<p><a href="${c.href('/users/password/new')}">${c.t('ಗುಪ್ತಪದ ಮರೆತಿದ್ದೀರಾ?', 'Forgot your password?')}</a></p><p>${c.t('ಟಿಪ್ಪಣಿ ಬರೆಯಲು ಖಾತೆ ಬೇಕೇ?', 'Would you like an account to write notes?')} <a href="${c.href('/users/sign_up')}">${c.t('ಖಾತೆ ಕೇಳಿ', 'Ask for an account')}</a></p>`);
  app.get('/login', async (req, reply) => { reply.private = true; return req.c.user ? reply.go(home(req.c.user)) : reply.page(login(req.c, { to: next(req.query.next) })); });
  app.get('/users/sign_in', (req, reply) => reply.go('/login', 301));
  app.post('/users/sign_in', { preHandler: app.limit('login', 20, 300) }, async (req, reply) => {
    const { c } = req;
    const b = req.body ?? {};
    const email = cleanEmail(b.email ?? b['user[email]']) ?? '';
    const user = email && await db.get('SELECT * FROM users WHERE email = ?', email);
    const slow = !site.allow(`login:${email}`, 10, 900);
    const good = !slow && await bcrypt.compare(String(b.password ?? b['user[password]'] ?? '').slice(0, 200), user?.encrypted_password || NOBODY);
    if (!good || !user || user.status !== 'active') {
      const problem = slow ? c.t('ತುಂಬಾ ಪ್ರಯತ್ನಗಳು. ೧೫ ನಿಮಿಷ ಬಿಟ್ಟು ಪ್ರಯತ್ನಿಸಿ.', 'Too many attempts. Try again in 15 minutes.')
        : good && user?.status === 'pending' ? c.t('ನಿಮ್ಮ ಖಾತೆಗೆ ನಿರ್ವಾಹಕರ ಒಪ್ಪಿಗೆ ಇನ್ನೂ ಸಿಕ್ಕಿಲ್ಲ.', 'An administrator has not approved your account yet.')
          : good && user ? c.t('ಈ ಖಾತೆಯನ್ನು ತಡೆಹಿಡಿಯಲಾಗಿದೆ. ನಿರ್ವಾಹಕರನ್ನು ಸಂಪರ್ಕಿಸಿ.', 'This account is suspended. Please contact an administrator.')
            : c.t('ಇಮೇಲ್ ಅಥವಾ ಗುಪ್ತಪದ ತಪ್ಪಾಗಿದೆ.', 'The email or password is not right.');
      return reply.code(422).page(login(c, { email, problem, to: next(b.next) }));
    }
    await db.run('UPDATE users SET sign_in_count = COALESCE(sign_in_count, 0) + 1, last_sign_in_at = current_sign_in_at, current_sign_in_at = ?, last_sign_in_ip = current_sign_in_ip, current_sign_in_ip = ? WHERE id = ?', now(), req.ip, user.id);
    const to = next(b.next);
    reply.signIn(user);
    return reply.go(to ? to.replace(/^\/en(?=\/|$)/, '') || '/' : home(user));
  });
  const signOut = async (req, reply) => reply.setCookie('session', '').go('/');
  app.post('/users/sign_out', signOut);
  app.delete('/users/sign_out', signOut);

  // ---- Asking for an account

  const signUp = (c, b = {}, problem) => card(c, c.t('ಖಾತೆ ಕೇಳಿ', 'Ask for an account'), html`<p class="lead">${c.t('ಖಾತೆ ಇದ್ದರೆ ವಚನಗಳ ಮೇಲೆ ಟಿಪ್ಪಣಿ ಬರೆದು ಉಳಿಸಬಹುದು. ಓದಲು ಮತ್ತು ಹುಡುಕಲು ಖಾತೆ ಬೇಕಿಲ್ಲ.', 'With an account you can write and keep notes on vachanas. Reading and searching need no account.')}</p>${problem ? html`<p class="notice notice-bad" role="alert">${problem}</p>` : ''}
    <form method="post" action="${c.href('/users/sign_up')}" class="stack">${field(c.t('ಹೆಸರು', 'Name'), html`name="name" value="${b.name}" required maxlength="120" autocomplete="name"`)}${field(c.t('ಇಮೇಲ್', 'Email'), html`type="email" name="email" value="${b.email}" required autocomplete="email"`)}${field(c.t('ಗುಪ್ತಪದ', 'Password'), html`type="password" name="password" required minlength="${MIN_PASSWORD}" autocomplete="new-password"`)}
    <label class="field"><span>${c.t('ನಿಮ್ಮ ಸಂಶೋಧನೆ ಅಥವಾ ಆಸಕ್ತಿ', 'Your research or interest')}</span><textarea name="about" rows="3" maxlength="1000" required>${b.about}</textarea></label>
    <label class="hp" aria-hidden="true">Leave empty <input name="gotcha" tabindex="-1" autocomplete="off"></label><button class="button">${c.t('ಕಳುಹಿಸು', 'Send')}</button></form>`);
  app.get('/users/sign_up', async (req, reply) => reply.page(signUp(req.c)));
  app.post('/users/sign_up', { preHandler: app.limit('signup', 5, 3600) }, async (req, reply) => {
    const { c } = req;
    const b = req.body ?? {};
    const name = squish(b.name).slice(0, 120);
    const email = cleanEmail(b.email);
    const problem = !name || !email || !squish(b.about) ? c.t('ಹೆಸರು, ಸರಿಯಾದ ಇಮೇಲ್ ಮತ್ತು ಆಸಕ್ತಿಯನ್ನು ಬರೆಯಿರಿ.', 'Give your name, a valid email address and your interest.') : passwordProblem(c, b.password);
    if (problem) return reply.code(422).page(signUp(c, b, problem));
    // The answer is the same for a known address, so that nobody can find out who has an account.
    const hash = await hashPassword(b.password);
    if (!b.gotcha && !await db.value('SELECT id FROM users WHERE email = ?', email)) {
      const id = await db.insert('users', { name, email, about: squish(b.about).slice(0, 1000), encrypted_password: hash, role_id: 4, status: 'pending' });
      await site.log({ id }, 'ask', 'User', id);
    }
    return reply.flash(c.t('ಧನ್ಯವಾದ. ನಿರ್ವಾಹಕರು ಒಪ್ಪಿದ ನಂತರ ಪ್ರವೇಶಿಸಬಹುದು.', 'Thank you. You can sign in once an administrator approves the account.')).go('/login');
  });

  // ---- Forgotten password

  app.get('/users/password/new', async (req, reply) => {
    const { c } = req;
    return reply.page(card(c, c.t('ಗುಪ್ತಪದ ಮರೆತಿದ್ದೀರಾ?', 'Forgot your password?'), html`<p class="lead">${c.t('ಹೊಸ ಗುಪ್ತಪದ ಆರಿಸುವ ಕೊಂಡಿಯನ್ನು ಇಮೇಲ್ ಮಾಡುತ್ತೇವೆ.', 'We will email you a link to choose a new one.')}</p><form method="post" action="${c.href('/users/password')}" class="stack">${field(c.t('ಇಮೇಲ್', 'Email'), html`type="email" name="email" required autocomplete="email"`)}<button class="button">${c.t('ಕೊಂಡಿ ಕಳುಹಿಸು', 'Send the link')}</button></form>`));
  });
  app.post('/users/password', { preHandler: app.limit('reset', 5, 900) }, async (req, reply) => {
    const { c } = req;
    const email = cleanEmail(req.body?.email);
    const user = email && await db.get("SELECT * FROM users WHERE email = ? AND status = 'active'", email);
    if (user) {
      const link = await resetLink(site, user);
      // Not awaited: the time it takes would show whether the address is known.
      mailer.sendMail({ from: config.mailFrom, to: user.email, subject: c.t('ಹೊಸ ಗುಪ್ತಪದ', 'Choose a new password'), text: c.t(`ಹೊಸ ಗುಪ್ತಪದ ಆರಿಸಲು ಈ ಕೊಂಡಿ ತೆರೆಯಿರಿ. ಇದು ಆರು ಗಂಟೆ ಮಾನ್ಯ.\n\n${link}\n\nನೀವು ಕೇಳಿರದಿದ್ದರೆ ಈ ಇಮೇಲ್ ಅನ್ನು ಕಡೆಗಣಿಸಿ.`, `Open this link to choose a new password. It works for six hours.\n\n${link}\n\nIf you did not ask for this, ignore this email.`) }).catch((e) => app.log.error(e));
    }
    return reply.flash(c.t('ಈ ಇಮೇಲ್‌ಗೆ ಖಾತೆ ಇದ್ದರೆ, ಕೊಂಡಿಯನ್ನು ಕಳುಹಿಸಲಾಗಿದೆ.', 'If this address has an account, the link is on its way.')).go('/login');
  });
  const byToken = async (t) => {
    const user = t && await db.get("SELECT * FROM users WHERE reset_password_token = ? AND status = 'active'", sha256(String(t)));
    return user && new Date(`${user.reset_password_sent_at.replace(' ', 'T')}Z`) > Date.now() - 6 * 36e5 ? user : null;
  };
  const choose = (c, t, problem) => card(c, c.t('ಹೊಸ ಗುಪ್ತಪದ ಆರಿಸಿ', 'Choose a new password'), html`${problem ? html`<p class="notice notice-bad" role="alert">${problem}</p>` : ''}<form method="post" action="${c.href('/users/password/edit')}" class="stack"><input type="hidden" name="token" value="${t}">${field(c.t('ಹೊಸ ಗುಪ್ತಪದ', 'New password'), html`type="password" name="password" required minlength="${MIN_PASSWORD}" autocomplete="new-password" autofocus`)}<button class="button">${c.t('ಉಳಿಸು', 'Save')}</button></form>`);
  const expired = (c, reply) => reply.flash(c.t('ಈ ಕೊಂಡಿಯ ಅವಧಿ ಮುಗಿದಿದೆ. ಹೊಸ ಕೊಂಡಿ ಕೇಳಿ.', 'This link has expired. Ask for a new one.'), 'error').go('/users/password/new');
  app.get('/users/password/edit', async (req, reply) => {
    reply.header('referrer-policy', 'no-referrer').header('cache-control', 'no-store');
    reply.private = true;
    return await byToken(req.query.reset_password_token) ? reply.page(choose(req.c, req.query.reset_password_token)) : expired(req.c, reply);
  });
  app.post('/users/password/edit', { preHandler: app.limit('reset', 10, 900) }, async (req, reply) => {
    const { c, body } = req;
    const user = await byToken(body?.token);
    if (!user) return expired(c, reply);
    const problem = passwordProblem(c, body.password);
    if (problem) return reply.code(422).page(choose(c, body.token, problem));
    await db.update('users', user.id, { encrypted_password: await hashPassword(body.password), reset_password_token: null, reset_password_sent_at: null });
    return reply.flash(c.t('ಗುಪ್ತಪದ ಬದಲಾಗಿದೆ. ಈಗ ಪ್ರವೇಶಿಸಿ.', 'The password is changed. You can sign in now.')).go('/login');
  });

  // ---- My account

  app.get('/users/edit', (req, reply) => reply.go('/account', 301));
  app.get('/account', { preHandler: app.only() }, async (req, reply) => {
    const { c } = req;
    const { user } = c;
    const notes = await db.all('SELECT a.*, v.vachana FROM annotations a JOIN vachanas v ON v.id = a.vachana_id WHERE a.user_id = ? ORDER BY a.id DESC LIMIT 200', user.id);
    return reply.page(layout(c, { title: c.t('ನನ್ನ ಖಾತೆ', 'My account'), noindex: true, body: html`<h1>${user.name || user.email}</h1>${c.isStaff ? html`<p><a class="button" href="${c.href(home(user))}">${c.t('ನನ್ನ ಕೆಲಸ', 'My work')}</a></p>` : ''}
      <section><h2>${c.t('ನನ್ನ ಟಿಪ್ಪಣಿಗಳು', 'My notes')}</h2>${notes.length ? html`<ul class="group group-tall">${notes.map((n) => html`<li><a href="${c.href(vachanaPath({ id: n.vachana_id, vachana: n.vachana }))}#note-${n.id}"><span><span lang="kn">“${shorten(n.quote.replace(/\s+/g, ' '), 90)}”</span><small>${n.body ? shorten(n.body, 160) : c.t('ಗುರುತು ಮಾತ್ರ', 'Highlight only')}${n.visibility === 'public' ? html` <b>${n.status === 'approved' ? c.t('ಸಾರ್ವಜನಿಕ', 'Public') : n.status === 'pending' ? c.t('ಒಪ್ಪಿಗೆಗೆ ಕಾಯುತ್ತಿದೆ', 'Waiting for approval') : c.t('ಒಪ್ಪಲಿಲ್ಲ', 'Not approved')}</b>` : ''}</small></span>${icon('chevron')}</a></li>`)}</ul><p><a href="${c.href('/account/notes.jsonld')}" download>${c.t('ಎಲ್ಲ ಟಿಪ್ಪಣಿಗಳನ್ನು ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ (W3C ಮಾದರಿ)', 'Download all notes (W3C format)')}</a></p>` : empty(c.t('ಇನ್ನೂ ಟಿಪ್ಪಣಿಗಳಿಲ್ಲ', 'No notes yet'), c.t('ವಚನವೊಂದನ್ನು ತೆರೆದು, ಅದರ ಭಾಗವನ್ನು ಆಯ್ಕೆ ಮಾಡಿ.', 'Open a vachana and select part of it.'), html`<p><a class="button" href="${c.href('/vachanas')}">${c.t('ವಚನಗಳು', 'Vachanas')}</a></p>`)}</section>
      <section><h2>${c.t('ವಿವರಗಳು', 'Details')}</h2><form method="post" action="${c.href('/account')}" class="stack narrow">${field(c.t('ಹೆಸರು', 'Name'), html`name="name" value="${user.name}" required maxlength="120" autocomplete="name"`)}${field(c.t('ಇಮೇಲ್', 'Email'), html`type="email" name="email" value="${user.email}" required autocomplete="email"`)}${field(c.t('ಹೊಸ ಗುಪ್ತಪದ (ಬದಲಿಸಬೇಕಿದ್ದರೆ)', 'New password (to change it)'), html`type="password" name="password" autocomplete="new-password"`)}${field(c.t('ಈಗಿನ ಗುಪ್ತಪದ', 'Current password'), html`type="password" name="current_password" required autocomplete="current-password"`)}<button class="button">${c.t('ಉಳಿಸು', 'Save')}</button></form>
      <form method="post" action="${c.href('/users/sign_out')}"><button class="button button-plain">${icon('out')}${c.t('ನಿರ್ಗಮಿಸಿ', 'Sign out')}</button></form></section>` }));
  });
  app.post('/account', { preHandler: [app.limit('account', 10, 300), app.only()] }, async (req, reply) => {
    const { c, body } = req;
    const { user } = c;
    const fail = (m) => reply.flash(m, 'error').go('/account');
    const email = cleanEmail(body.email);
    if (!await bcrypt.compare(String(body.current_password ?? ''), user.encrypted_password)) return fail(c.t('ಈಗಿನ ಗುಪ್ತಪದ ಸರಿಯಿಲ್ಲ.', 'The current password is not right.'));
    if (!squish(body.name) || !email) return fail(c.t('ಹೆಸರು ಮತ್ತು ಸರಿಯಾದ ಇಮೇಲ್ ನೀಡಿ.', 'Give a name and a valid email address.'));
    if (email !== user.email && await db.value('SELECT id FROM users WHERE email = ?', email)) return fail(c.t('ಈ ಇಮೇಲ್ ಬಳಸಲು ಆಗುವುದಿಲ್ಲ.', 'This email address cannot be used.'));
    const problem = body.password ? passwordProblem(c, body.password) : null;
    if (problem) return fail(problem);
    const row = { name: squish(body.name).slice(0, 120), email, ...(body.password && { encrypted_password: await hashPassword(body.password) }) };
    await db.update('users', user.id, row);
    return reply.signIn({ ...user, ...row }).flash(c.t('ಉಳಿಸಲಾಗಿದೆ.', 'Saved.')).go('/account');
  });
}
