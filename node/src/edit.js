import { html } from './html.js';
import { sha256 } from './security.js';

/** What a form was showing when it was opened. Sent back with the form to notice changes made meanwhile. */
export const seenHash = (row, fields) => sha256(JSON.stringify(fields.map((f) => String(row?.[f] ?? '').replace(/\r\n?/g, '\n')))).slice(0, 32);

/** Words of two texts lined up: [["same" | "gone" | "new", text]]. */
export function diff(before, after) {
  const a = String(before ?? '').match(/\s+|\S+/g) ?? [];
  const b = String(after ?? '').match(/\s+|\S+/g) ?? [];
  if (a.length * b.length > 4e6) return [['gone', a.join('')], ['new', b.join('')]];
  const w = b.length + 1;
  const len = new Uint16Array((a.length + 1) * w);
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) len[i * w + j] = a[i] === b[j] ? len[(i + 1) * w + j + 1] + 1 : Math.max(len[(i + 1) * w + j], len[i * w + j + 1]);
  const out = [];
  const add = (kind, s) => (out.at(-1)?.[0] === kind ? (out.at(-1)[1] += s) : out.push([kind, s]));
  let i = 0; let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) { add('same', a[i]); i++; j++; }
    else if (j >= b.length || (i < a.length && len[(i + 1) * w + j] >= len[i * w + j + 1])) add('gone', a[i++]);
    else add('new', b[j++]);
  }
  return out;
}

/** The old and the new text next to each other, with the changed words marked. */
export function sideBySide(c, before, after, titles) {
  const parts = diff(before, after);
  const side = (hide, tag) => parts.filter(([k]) => k !== hide).map(([k, s]) => (k === 'same' || !s.trim() ? s : tag === 'del' ? html`<del>${s}</del>` : html`<ins>${s}</ins>`));
  return html`<div class="split diff"><section><h3>${titles?.[0] ?? c.t('ಈಗಿರುವುದು', 'Current')}</h3><div class="verse" lang="kn">${side('new', 'del')}</div></section><section><h3>${titles?.[1] ?? c.t('ಬದಲಾದದ್ದು', 'Changed')}</h3><div class="verse" lang="kn">${side('gone', 'ins')}</div></section></div>`;
}

/** Shown instead of saving when someone else changed the record while the form was open. */
export const conflict = (c, { fields, theirs, mine, action, hidden, link }) => html`<h1>${c.t('ಇದನ್ನು ಬೇರೊಬ್ಬರು ಈಗಷ್ಟೇ ಬದಲಿಸಿದ್ದಾರೆ', 'Someone else has just changed this')}</h1>
  <p class="lead">${c.t('ನಿಮ್ಮ ಬದಲಾವಣೆ ಇನ್ನೂ ಉಳಿದಿಲ್ಲ. ಎರಡೂ ಆವೃತ್ತಿಗಳನ್ನು ಹೋಲಿಸಿ, ಯಾವುದು ಇರಬೇಕು ಎಂದು ಆರಿಸಿ.', 'Your change is not saved yet. Compare the two versions and choose which one to keep.')}</p>
  ${fields.filter(([name]) => String(theirs[name] ?? '').replace(/\r\n?/g, '\n') !== String(mine[name] ?? '').replace(/\r\n?/g, '\n')).map(([name, label]) => html`<h2>${label}</h2>${sideBySide(c, theirs[name], mine[name], [c.t('ಅವರ ಆವೃತ್ತಿ', 'Their version'), c.t('ನಿಮ್ಮ ಆವೃತ್ತಿ', 'Your version')])}`)}
  <form method="post" action="${action}" class="actions">${fields.map(([name]) => html`<textarea name="${name}" hidden>
${mine[name]}</textarea>`)}${Object.entries({ ...hidden, seen: seenHash(theirs, fields.map(([n]) => n)) }).map(([k, v]) => html`<input type="hidden" name="${k}" value="${v}">`)}
  <a class="button" href="${link}">${c.t('ಅವರ ಆವೃತ್ತಿ ಇರಲಿ', 'Keep their version')}</a><button class="button button-plain">${c.t('ನನ್ನ ಆವೃತ್ತಿ ಉಳಿಸು', 'Save my version')}</button></form>`;
