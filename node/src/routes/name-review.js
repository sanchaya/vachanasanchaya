import { createHmac, timingSafeEqual } from 'node:crypto';
import { html, icon } from '../html.js';
import { layout } from '../views/layout.js';
import { VACHANAS, vachanaPath, verse } from '../views/ui.js';

/** The end of the private address. It follows from the secret key, so the same key always gives the same address. */
export const reviewKey = (secret) => createHmac('sha256', secret).update('review of names').digest('base64url').slice(0, 24);
const OTHER = 'ಬೇರೆ';
const PARTS = [
  ['ಪುಸ್ತಕದ ಹೆಸರು ಬೇರೆ ಇರುವ ವಚನಗಳು', 'The book gives another name'],
  ['ತಮ್ಮ ಅಭಿಪ್ರಾಯ ಹೆಚ್ಚು ಮುಖ್ಯವಾದ ಪ್ರಶ್ನೆಗಳು', 'Questions that most need a scholar'],
  ['ಬೇರೊಂದು ವಚನದ ತುಣುಕುಗಳು', 'Pieces of other vachanas'],
];

/** Questions for one scholar about whose vachana it is. Whoever has the address may answer; answers change no vachana. */
export default async function nameReviewRoutes(app, site) {
  const questions = site.literature.nameQuestions;
  if (!questions) return;
  const { db, inbox } = site;
  const key = Buffer.from(reviewKey(site.config.secret));
  const enter = async (req, reply) => {
    const given = Buffer.from(String(req.params.key));
    if (given.length !== key.length || !timingSafeEqual(given, key)) return reply.callNotFound();
    reply.private = true;
  };
  const base = `/name-review/${key}`;
  const numbered = (req) => (/^\d{1,3}$/.test(req.params.n) && questions[req.params.n - 1] ? Number(req.params.n) : 0);
  /** Every answer is kept; the last one to a question counts. */
  const answers = async () => new Map((await inbox.all('SELECT question, answer, note FROM name_answers ORDER BY id')).map((a) => [a.question, a]));
  const page = (c, title, body) => layout(c, { title, noindex: true, untracked: true, body });

  app.get('/name-review/:key', { preHandler: enter }, async (req, reply) => {
    const { c } = req;
    const done = await answers();
    const next = questions.findIndex((_, i) => !done.has(i + 1)) + 1;
    const title = c.t('ವಚನಕಾರರ ಹೆಸರುಗಳ ಪರಿಶೀಲನೆ', 'Review of vachanakara names');
    return reply.page(page(c, title, html`<h1>${title}</h1>
      <p class="lead">${c.t('ಪೋರ್ಟಲ್‌ನಲ್ಲಿರುವ ವಚನಕಾರರ ಹೆಸರು ‘ಸಮಗ್ರ ವಚನ ಸಂಪುಟ’ಗಳ ಹೆಸರಿಗಿಂತ ಬೇರೆ ಇರುವ ವಚನಗಳು ಇಲ್ಲಿವೆ. ಪ್ರತಿ ಪ್ರಶ್ನೆಗೂ ಒಂದು ಉತ್ತರ ಆರಿಸಿದರೆ ಸಾಕು. ಯಾವಾಗ ಬೇಕಾದರೂ ನಿಲ್ಲಿಸಿ, ಇದೇ ಕೊಂಡಿಯಿಂದ ಮುಂದುವರಿಸಬಹುದು. ಉತ್ತರಗಳು ವಚನಗಳನ್ನು ತಾವಾಗಿಯೇ ಬದಲಿಸುವುದಿಲ್ಲ.', 'These are vachanas whose vachanakara on the portal differs from the one in the Samagra Vachana Samputa volumes. One answer to each question is enough. Stop whenever you like and go on later from the same link. Answers do not change any vachana by themselves.')}</p>
      <p><b>${c.t(`${c.n(questions.length)} ಪ್ರಶ್ನೆಗಳಲ್ಲಿ ${c.n(done.size)} ಉತ್ತರಿಸಲಾಗಿದೆ`, `${done.size} of ${questions.length} questions answered`)}</b></p>
      ${next ? html`<p><a class="button" href="${c.href(`${base}/${next}`)}">${done.size ? c.t('ಮುಂದುವರಿಸಿ', 'Continue') : c.t('ಆರಂಭಿಸಿ', 'Start')}</a></p>` : html`<p class="notice">${c.t('ಎಲ್ಲ ಪ್ರಶ್ನೆಗಳಿಗೂ ಉತ್ತರ ಸಿಕ್ಕಿದೆ. ಧನ್ಯವಾದ.', 'Every question is answered. Thank you.')}</p>`}
      ${PARTS.map((name, p) => html`<section><h2>${c.t(...name)}</h2><ul class="group group-tall">${questions.map((q, i) => {
        const a = done.get(i + 1);
        return q.part === p + 1 ? html`<li><a href="${c.href(`${base}/${i + 1}`)}"><span>${c.n(i + 1)}. <span lang="kn">${q.portal}</span><small lang="kn">${q.where}. ${c.t('ಪುಸ್ತಕದಲ್ಲಿ', 'In the book')}: ${q.book}</small>${a ? html`<small lang="kn"><b>${c.t('ಉತ್ತರ', 'Answer')}: ${a.answer}</b>${a.note ? html`. ${a.note}` : ''}</small>` : ''}</span>${icon(a ? 'check' : 'chevron')}</a></li>` : '';
      })}</ul></section>`)}`));
  });

  const question = async (c, n, a = {}, problem) => {
    const q = questions[n - 1];
    const numbers = new Map(q.vachanas);
    const rows = await db.byIds(VACHANAS, [...numbers.keys()]);
    return page(c, c.t(`ಪ್ರಶ್ನೆ ${c.n(n)}`, `Question ${n}`), html`<p><a class="backlink" href="${c.href(base)}">${icon('back')}${c.t('ಎಲ್ಲ ಪ್ರಶ್ನೆಗಳು', 'All questions')}</a></p>
      <h1>${c.t(`ಪ್ರಶ್ನೆ ${c.n(n)} / ${c.n(questions.length)}`, `Question ${n} of ${questions.length}`)}</h1><p class="quiet" lang="kn">${q.where}</p>
      <dl class="names" lang="kn"><div><dt>${c.t('ಪೋರ್ಟಲ್‌ನಲ್ಲಿ', 'On the portal')}</dt><dd>${q.portal}</dd></div><div><dt>${c.t('ಪುಸ್ತಕದಲ್ಲಿ', 'In the book')}</dt><dd>${q.book}</dd></div></dl>
      <p lang="kn">${q.why}</p>
      <p><a href="${q.scan}" target="_blank" rel="noopener">${c.t('ಪುಸ್ತಕದ ಸ್ಕ್ಯಾನ್ ನೋಡಿ', 'See the scanned book')}</a>${q.page ? html` <span class="quiet" lang="kn">${q.page}</span>` : ''}</p>
      <ol class="verses">${rows.map((v) => html`<li class="verse-item"><p class="verse-text" lang="kn">${verse(v.vachana)}</p><p class="quiet verse-note">${c.t('ಪುಸ್ತಕದಲ್ಲಿ ವಚನ', 'Number in the book:')} ${c.n(numbers.get(v.id))}. <a href="${c.href(vachanaPath(v))}" target="_blank">${c.t('ಪೋರ್ಟಲ್‌ನಲ್ಲಿ ನೋಡಿ', 'See it on the portal')}</a></p></li>`)}
        ${rows.length < numbers.size ? html`<li class="verse-item"><p class="notice notice-bad">${c.t('ಕೆಲವು ವಚನಗಳು ಈಗ ಪೋರ್ಟಲ್‌ನಲ್ಲಿ ಸಿಗುತ್ತಿಲ್ಲ.', 'Some of these vachanas are no longer on the portal.')}</p></li>` : ''}
        ${q.bookText ? html`<li class="verse-item"><p class="quiet">${c.t('ಪುಸ್ತಕದ ಪಾಠ', 'Text of the book')}</p><p class="verse-text" lang="kn">${q.bookText}</p></li>` : ''}</ol>
      ${problem ? html`<p class="notice notice-bad" role="alert">${problem}</p>` : ''}
      <form method="post" action="${c.href(`${base}/${n}`)}" class="stack" data-guard data-busy>
        <fieldset class="plain"><legend>${c.t('ತಮ್ಮ ಉತ್ತರ', 'Your answer')}</legend>${[...q.options, OTHER].map((o) => html`<label class="check"><input type="radio" name="answer" value="${o}" required${o === a.answer ? html` checked` : ''}> <span lang="kn">${o === OTHER ? c.t('ಬೇರೆ, ಅಥವಾ ಖಚಿತವಿಲ್ಲ (ಟಿಪ್ಪಣಿಯಲ್ಲಿ ಬರೆಯಿರಿ)', 'Something else, or not sure (say so in the note)') : o}</span></label>`)}</fieldset>
        <label class="field"><span>${q.vachanas.length > 1 ? c.t('ಟಿಪ್ಪಣಿ (ಬೇಕಿದ್ದರೆ). ಕೆಲವು ವಚನಗಳಿಗೆ ಮಾತ್ರ ಉತ್ತರ ಬೇರೆಯಾದರೆ ಅವುಗಳ ಸಂಖ್ಯೆ ಬರೆಯಿರಿ', 'Note (optional). If the answer differs for some of the vachanas, give their numbers') : c.t('ಟಿಪ್ಪಣಿ (ಬೇಕಿದ್ದರೆ)', 'Note (optional)')}</span><textarea name="note" rows="3" maxlength="4000" data-ime>
${a.note}</textarea></label>
        <div class="actions"><button class="button">${c.t('ಉಳಿಸಿ ಮುಂದೆ ಹೋಗಿ', 'Save and go on')}</button>${n < questions.length ? html`<a class="button button-plain" href="${c.href(`${base}/${n + 1}`)}">${c.t('ಸದ್ಯಕ್ಕೆ ಬಿಡಿ', 'Skip for now')}</a>` : ''}</div></form>`);
  };
  app.get('/name-review/:key/:n', { preHandler: enter }, async (req, reply) => {
    const n = numbered(req);
    return n ? reply.page(await question(req.c, n, (await answers()).get(n))) : reply.callNotFound();
  });
  app.post('/name-review/:key/:n', { preHandler: [enter, app.limit('name review', 300, 3600)] }, async (req, reply) => {
    const { c } = req;
    const n = numbered(req);
    if (!n) return reply.callNotFound();
    const a = { answer: String(req.body?.answer ?? ''), note: String(req.body?.note ?? '').replace(/\r\n?/g, '\n').trim().slice(0, 4000) || null };
    const problem = ![...questions[n - 1].options, OTHER].includes(a.answer) ? c.t('ಒಂದು ಉತ್ತರ ಆರಿಸಿ.', 'Please choose an answer.')
      : a.answer === OTHER && !a.note ? c.t('ಟಿಪ್ಪಣಿಯಲ್ಲಿ ಒಂದೆರಡು ಮಾತು ಬರೆಯಿರಿ.', 'Please write a few words in the note.') : null;
    if (problem) return reply.code(422).page(await question(c, n, a, problem));
    const done = await answers();
    const was = done.get(n);
    if (was?.answer !== a.answer || was.note !== a.note) await inbox.insert('name_answers', { question: n, ...a });
    done.set(n, a);
    const open = questions.map((_, i) => i + 1).filter((i) => !done.has(i));
    const next = open.find((i) => i > n) ?? open[0];
    return reply.go(next ? `${base}/${next}` : base);
  });
}
