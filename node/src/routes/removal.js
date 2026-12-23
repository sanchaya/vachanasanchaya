import { guard, suspicion } from '../engage.js';
import { html } from '../html.js';
import { squish } from '../text.js';
import { layout } from '../views/layout.js';
import { cleanEmail } from './account.js';

/** Why something should go. Also the choices in the admin. */
export const REASONS = [
  ['rights', 'ಅದು ನನ್ನ ಕೃತಿ, ಅಥವಾ ಅದರ ಹಕ್ಕು ನನ್ನದು', 'It is my work, or I hold the rights to it'],
  ['privacy', 'ಅದರಲ್ಲಿ ನನ್ನ ವೈಯಕ್ತಿಕ ವಿವರಗಳಿವೆ', 'It shows my personal details'],
  ['other', 'ಬೇರೆ ಕಾರಣ', 'Another reason'],
];

const CONTACT = 'info@sanchaya.org';

/** Anyone may ask for something to be taken off the site. Nothing is hidden by itself: an administrator reads and decides. */
export default async function removalRoutes(app, site) {
  const form = (c, b = {}, problem) => layout(c, { title: c.t('ತೆಗೆದುಹಾಕಲು ಮನವಿ', 'Ask for something to be removed'), body: html`<h1>${c.t('ತೆಗೆದುಹಾಕಲು ಮನವಿ', 'Ask for something to be removed')}</h1>
    <p class="lead">${c.t('ಈ ತಾಣದಲ್ಲಿ ಇರಬಾರದ್ದು ಏನಾದರೂ ಇದ್ದರೆ ತಿಳಿಸಿ. ನಿರ್ವಾಹಕರು ಮನವಿಯನ್ನು ಓದಿ ನಿರ್ಧರಿಸುತ್ತಾರೆ.', 'Tell us if something on this site should not be here. The administrators read each request and decide.')}</p>
    <p>${c.t('೧೫ ರಿಂದ ೨೦ ದಿನಗಳಲ್ಲಿ ಉತ್ತರ ನಿರೀಕ್ಷಿಸಬಹುದು. ಇಮೇಲ್ ಮೂಲಕವೂ ಬರೆಯಬಹುದು:', 'You can expect a reply in 15 to 20 days. You can also write to')} <a href="mailto:${CONTACT}">${CONTACT}</a></p>
    <p>${c.t('ಇಂಟರ್ನೆಟ್ ಆರ್ಕೈವ್‌ನ ಪುಸ್ತಕಗಳು ಅಲ್ಲಿಯೇ ಇವೆ, ಈ ತಾಣದಲ್ಲಿಲ್ಲ. ನಾವು ಕೊಂಡಿಯನ್ನು ಮಾತ್ರ ತೆಗೆಯಬಹುದು. ಪುಸ್ತಕವನ್ನೇ ತೆಗೆಸಲು ಆರ್ಕೈವ್‌ಗೂ ಬರೆಯಿರಿ.', 'Books from the Internet Archive are kept there, not on this site. We can only take away the link. To have the book itself removed, write to the Archive as well.')}</p>
    ${problem ? html`<p class="notice notice-bad" role="alert">${problem}</p>` : ''}
    <form method="post" action="${c.href('/removal-request')}" class="stack" data-guard data-busy>${guard(site)}
      <label class="field"><span>${c.t('ಯಾವುದನ್ನು ತೆಗೆಯಬೇಕು? ಪುಟದ ವಿಳಾಸ, ಅಥವಾ ಅದು ಎಲ್ಲಿದೆ ಎಂಬ ವಿವರ', 'What should be removed? The address of the page, or where to find it')}</span><textarea name="item" rows="2" maxlength="2000" required>
${b.item}</textarea></label>
      <label class="field"><span>${c.t('ಕಾರಣ', 'Reason')}</span><select name="reason" required><option value="">${c.t('ಆರಿಸಿ', 'Choose')}</option>${REASONS.map(([v, kn, en]) => html`<option value="${v}"${b.reason === v ? html` selected` : ''}>${c.t(kn, en)}</option>`)}</select></label>
      <label class="field"><span>${c.t('ವಿವರಣೆ. ಹಕ್ಕಿನ ಪ್ರಶ್ನೆಯಾದರೆ, ಕೃತಿಯ ಹೆಸರು ಮತ್ತು ಹಕ್ಕು ಯಾರದು ಎಂದು ತಿಳಿಸಿ', 'Explanation. If it is about rights, name the work and who holds them')}</span><textarea name="details" rows="5" maxlength="4000" required data-ime>
${b.details}</textarea></label>
      <div class="filters"><label class="field"><span>${c.t('ನಿಮ್ಮ ಹೆಸರು', 'Your name')}</span><input name="name" maxlength="120" autocomplete="name" required value="${b.name ?? c.user?.name}"></label>
        <label class="field"><span>${c.t('ಇಮೇಲ್', 'Email')}</span><input type="email" name="email" maxlength="200" autocomplete="email" required value="${b.email ?? c.user?.email}"></label></div>
      <p class="hint quiet">${c.t('ನಿಮ್ಮ ಹೆಸರು ಮತ್ತು ಇಮೇಲ್ ನಿರ್ವಾಹಕರಿಗೆ ಮಾತ್ರ ಕಾಣುತ್ತವೆ. ಈ ಮನವಿಯ ಬಗ್ಗೆ ನಿಮಗೆ ಬರೆಯಲು ಮಾತ್ರ ಬಳಸುತ್ತೇವೆ.', 'Only the administrators see your name and email. We use them only to write to you about this request.')}</p>
      <button class="button">${c.t('ಕಳುಹಿಸು', 'Send')}</button></form>` });

  app.get('/removal-request', async (req, reply) => {
    reply.private = true; // the form carries the time it was opened
    return reply.page(form(req.c));
  });
  app.post('/removal-request', { preHandler: app.limit('removal', 6, 600) }, async (req, reply) => {
    const { c } = req;
    const b = req.body ?? {};
    const long = (s, max) => String(s ?? '').replace(/\r\n?/g, '\n').trim().slice(0, max);
    const row = { item: long(b.item, 2000), reason: REASONS.some(([v]) => v === b.reason) ? b.reason : null, details: long(b.details, 4000), name: squish(b.name).slice(0, 120), email: cleanEmail(b.email) };
    const thanks = () => reply.flash(c.t('ನಿಮ್ಮ ಮನವಿ ತಲುಪಿದೆ. ೧೫ ರಿಂದ ೨೦ ದಿನಗಳಲ್ಲಿ ಉತ್ತರ ನಿರೀಕ್ಷಿಸಬಹುದು.', 'Your request has reached us. You can expect a reply in 15 to 20 days.')).go('/removal-request');
    // The addresses of the pages may be many, so links are only counted in the explanation.
    const problem = suspicion(site, c, b, [row.details, row.name])
      ?? (Object.values(row).every(Boolean) ? null : c.t('ಎಲ್ಲ ವಿವರಗಳನ್ನೂ ತುಂಬಿ, ಸರಿಯಾದ ಇಮೇಲ್ ಕೊಡಿ.', 'Please fill in everything, with a valid email address.'));
    if (problem === 'robot') return thanks();
    if (problem) return reply.code(422).page(form(c, b, problem));
    if (!await site.inbox.value("SELECT id FROM removal_requests WHERE status = 'pending' AND item = ? AND details = ? AND email = ?", row.item, row.details, row.email)) await site.inbox.insert('removal_requests', row);
    return thanks();
  });
}
