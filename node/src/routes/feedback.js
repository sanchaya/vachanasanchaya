import { appendFile, stat } from 'node:fs/promises';
import { html, icon } from '../html.js';
import { squish } from '../text.js';
import { layout } from '../views/layout.js';
import { csv } from '../views/ui.js';

const FULL = 20e6; // bytes, so that nobody can fill the disk
const QUESTIONS = [
  ['tried', 'ನೀವು ಏನು ಮಾಡಲು ಪ್ರಯತ್ನಿಸಿದಿರಿ?', 'What did you try to do?'],
  ['worked', 'ಯಾವುದು ಚೆನ್ನಾಗಿತ್ತು?', 'What worked well?'],
  ['hindered', 'ಎಲ್ಲಿ ತೊಡಕಾಯಿತು?', 'What got in the way?'],
  ['wanted', 'ಇನ್ನೇನು ಇರಬೇಕು?', 'What would you like to see?'],
];
const ABOUT = [
  ['name', 'ಹೆಸರು', 'Name', 'name'],
  ['institution', 'ಸಂಸ್ಥೆ', 'Institution', 'organization'],
  ['contact', 'ಇಮೇಲ್ ಅಥವಾ ಫೋನ್', 'Email or phone', 'off'],
];
const HEADS = ['date (UTC)', 'language', ...QUESTIONS.map((q) => q[2]), ...ABOUT.map((a) => a[2]), 'may be quoted'];

/** What readers think of the site. Answers are added to a spreadsheet file outside the database, and no page shows them. */
export default async function feedbackRoutes(app, site) {
  const file = site.config.feedbackFile;
  if (!file) return;
  const form = (c, was = {}, problem) => layout(c, { title: c.t('ನಿಮ್ಮ ಅಭಿಪ್ರಾಯ', 'Your feedback'), active: '/feedback', noindex: true, body: html`<h1>${c.t('ನಿಮ್ಮ ಅಭಿಪ್ರಾಯ', 'Your feedback')}</h1>
    <p class="lead">${c.t('ಈ ತಾಣವನ್ನು ಬಳಸಿ ನೋಡಿದ್ದಕ್ಕೆ ಧನ್ಯವಾದ. ಒಂದು ಪ್ರಶ್ನೆಗೆ ಉತ್ತರಿಸಿದರೂ ಸಾಕು.', 'Thank you for trying this site. An answer to one question is enough.')}</p>
    ${problem ? html`<p class="notice notice-bad" role="alert">${problem}</p>` : ''}
    <form method="post" action="${c.href('/feedback')}" class="stack">
      <label class="hp" aria-hidden="true">Leave empty <input name="gotcha" tabindex="-1" autocomplete="off"></label>
      ${QUESTIONS.map(([name, kn, en]) => html`<label class="field"><span>${c.t(kn, en)}</span><textarea name="${name}" rows="3" maxlength="3000" data-ime>${was[name] ?? ''}</textarea></label>`)}
      <fieldset class="stack plain"><legend>${c.t('ನಿಮ್ಮ ಬಗ್ಗೆ (ಬೇಕಿದ್ದರೆ ಮಾತ್ರ)', 'About you (optional)')}</legend>
        <p class="hint quiet">${c.t('ನಿಮ್ಮ ಅಭಿಪ್ರಾಯದ ಬಗ್ಗೆ ಮತ್ತೆ ಕೇಳಬೇಕಾದರೆ ಮಾತ್ರ ಇದನ್ನು ಬಳಸುತ್ತೇವೆ. ಇದು ತಾಣದಲ್ಲಿ ಕಾಣುವುದಿಲ್ಲ.', 'Used only to get back to you about your feedback. It is not shown on the site.')}</p>
        ${ABOUT.map(([name, kn, en, fill]) => html`<label class="field"><span>${c.t(kn, en)}</span><input name="${name}" maxlength="200" autocomplete="${fill}" value="${was[name] ?? ''}"></label>`)}
        <label class="check"><input type="checkbox" name="quote" value="1"${was.quote ? html` checked` : ''}><span>${c.t('ನನ್ನ ಮಾತುಗಳನ್ನು ನನ್ನ ಹೆಸರಿನೊಂದಿಗೆ ಉಲ್ಲೇಖಿಸಬಹುದು', 'My words may be quoted with my name')}</span></label></fieldset>
      <button class="button">${c.t('ಕಳುಹಿಸು', 'Send')}</button></form>` });

  app.get('/feedback', async (req, reply) => {
    const { c } = req;
    if (req.query.sent) return reply.page(layout(c, { title: c.t('ಧನ್ಯವಾದ', 'Thank you'), noindex: true, body: html`<div class="empty">${icon('check')}<h1>${c.t('ಧನ್ಯವಾದ', 'Thank you')}</h1><p>${c.t('ನಿಮ್ಮ ಅಭಿಪ್ರಾಯ ತಲುಪಿದೆ.', 'Your feedback has reached us.')}</p><p><a class="button" href="${c.href('/')}">${c.t('ಮುಖಪುಟ', 'Home page')}</a></p></div>` }));
    return reply.page(form(c));
  });
  app.post('/feedback', { preHandler: app.limit('feedback', 5, 600) }, async (req, reply) => {
    const { c } = req;
    const b = { ...req.body };
    const answers = QUESTIONS.map(([name]) => String(b[name] ?? '').trim().slice(0, 3000));
    const again = (code, problem) => { reply.private = true; return reply.code(code).page(form(c, b, problem)); };
    if (!answers.some(Boolean)) return again(400, c.t('ಒಂದು ಪ್ರಶ್ನೆಗಾದರೂ ಉತ್ತರ ಬರೆಯಿರಿ.', 'Please answer at least one question.'));
    if (!b.gotcha) {
      try {
        const size = (await stat(file).catch((e) => { if (e.code === 'ENOENT') return { size: 0 }; throw e; })).size;
        if (size > FULL) throw new Error('The feedback file is full.');
        const row = csv([[new Date().toISOString().slice(0, 16).replace('T', ' '), c.locale, ...answers, ...ABOUT.map(([name]) => squish(b[name]).slice(0, 200)), b.quote ? 'yes' : 'no']]).slice(1);
        await appendFile(file, (size ? '' : csv([HEADS])) + row, { mode: 0o600 });
      } catch (e) {
        req.log.error(e);
        return again(503, c.t('ಉಳಿಸಲು ಆಗಲಿಲ್ಲ. ನೀವು ಬರೆದದ್ದು ಕೆಳಗೆ ಇದೆ. ಸ್ವಲ್ಪ ಬಿಟ್ಟು ಮತ್ತೆ ಕಳುಹಿಸಿ.', 'This could not be saved. What you wrote is still below. Please send it again in a moment.'));
      }
    }
    return reply.go('/feedback?sent=1');
  });
}
