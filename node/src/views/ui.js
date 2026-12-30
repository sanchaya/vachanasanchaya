import { html, icon, raw } from '../html.js';
import { LETTERS, SCRIPTS, kannadaDigits, latin, romanize, tokens, vachanaPath, vachanakaaraPath } from '../text.js';
import { READER } from '../engage.js';
import { GROUPS } from '../forms.js';

/** Vachana text as it is shown and as notes count its characters. */
export const verse = (s) => String(s ?? '').replace(/\r\n?/g, '\n').trim();
export const firstLine = (s) => verse(s).split('\n').find((l) => l.trim()) ?? '';
export const shorten = (s, n) => ([...s].length > n ? `${[...s].slice(0, n).join('').replace(/\s+\S*$/, '')}…` : s);

export const segmented = (label, items) => html`<nav class="segmented" aria-label="${label}">${items.filter(Boolean).map(([text, href, on]) => html`<a href="${href}"${on ? html` aria-current="page"` : ''}>${text}</a>`)}</nav>`;

/** The menu beside the pages of a section. Each item: address, Kannada, English, icon. */
export const sideMenu = (c, label, items, on) => html`<nav class="side" aria-label="${label}">${items.filter(Boolean).map(([p, kn, en, i]) => html`<a href="${c.href(p)}"${p === on ? html` aria-current="page"` : ''}>${icon(i)}<span>${c.t(kn, en)}</span></a>`)}</nav>`;
/** The research tools, then what scholars add to them: their work, and ways to join in. */
export const researchTabs = (c, on, { theses, weeklyWords } = c.site.literature) => sideMenu(c, c.t('ಸಂಶೋಧನೆ', 'Research'), [
  // Who studies the women alone keeps to them from one tool to the next.
  ...[['/research', 'ಪದಗಳು', 'Words', 'text'], ['/vachanas?view=kwic', 'ಸಂದರ್ಭ ಸೂಚಿ', 'Concordance', 'search'], ['/ngram', 'ಬಳಕೆಯ ಹೋಲಿಕೆ', 'Usage', 'chart'], ['/phrases', 'ಪದಗುಚ್ಛಗಳು', 'Phrases', 'note'], ['/compare', 'ವಚನಕಾರರ ಹೋಲಿಕೆ', 'Compare', 'people']]
    .map(([p, ...rest]) => [p === on || !c.women ? p : `${p}${p.includes('?') ? '&' : '?'}women=1`, ...rest]),
  theses && ['/theses', 'ಪ್ರಬಂಧಗಳು', 'Theses', 'book'], ['/cited-by', 'ಉಲ್ಲೇಖಿಸಿದ ಸಂಶೋಧನೆ', 'Cited by', 'quote'], ['/reading-lists', 'ಓದುವ ಪಟ್ಟಿಗಳು', 'Reading lists', 'list'],
  weeklyWords && ['/word-of-the-week', 'ವಾರದ ಪದ', 'Word of the week', 'spark'], ['/take-part', 'ಭಾಗವಹಿಸಿ', 'Take part', 'edit']], on);

export const MODES = [
  ['exact_search', 'ಪೂರ್ಣ ಪದ', 'Whole word', 'exact'], ['forms', 'ಪದದ ಎಲ್ಲ ರೂಪಗಳು', 'All forms of a word', 'forms'], ['starts', 'ಪದದ ಆರಂಭ', 'Word begins with', 'starts'],
  ['ends', 'ಪದದ ಕೊನೆ', 'Word ends with', 'ends'], ['like_search', 'ಪದದ ಯಾವುದೇ ಭಾಗ', 'Any part of a word', 'contains'],
  ['all', 'ಎಲ್ಲ ಪದಗಳು, ಯಾವ ಕ್ರಮದಲ್ಲಾದರೂ', 'All the words, in any order', 'all']];
export const engineMode = (type) => MODES.find(([v]) => v === type)?.[3] ?? 'exact';

const FORMS_SHOWN = 24; // in each group, until the reader asks for all
const FORMS_MOST = 500; // as for the lists of words
/** The forms that a search counts, by case or tense. Each is a link that leaves it out or brings it back. */
export function formsPanel(c, asked) {
  const skip = String(c.query.skip ?? '').split(',').filter(Boolean);
  const change = (key, off) => c.with({ skip: (off ? skip.filter((x) => x !== key) : [...skip, key]).join(), page: null });
  const every = c.query.all_forms === '1';
  return html`${asked.filter((a) => a.kind && a.forms.length).map(({ word, kind, forms }) => {
    const verb = kind === 'verb';
    const used = forms.filter((f) => !f.off);
    const groups = Object.entries(GROUPS[kind]).map(([id, name]) => [id, name, forms.filter((f) => f.group === id)]).filter(([, , list]) => list.length);
    const most = every ? Math.floor(FORMS_MOST / groups.length) : FORMS_SHOWN;
    return html`<details class="disclosure forms${every ? ' forms-all' : ''}"${skip.length || every || c.query.as ? html` open` : ''}><summary><span>${c.t(`"${c.u(word)}" ${verb ? 'ಕ್ರಿಯಾಪದದ' : 'ನಾಮಪದದ'} ${c.n(used.length)} ರೂಪಗಳು`, `${c.n(used.length)} ${used.length === 1 ? 'form' : 'forms'} of the ${verb ? 'verb' : 'noun'} ${c.u(word)}`)}. ${c.t('ಯಾವುದನ್ನು ಎಣಿಸಬೇಕೆಂದು ಆರಿಸಿ', 'Choose which to count')}</span></summary>
      <div><div class="actions">${segmented(c.t('ಪದದ ಬಗೆ', 'Kind of word'), [[c.t('ನಾಮಪದ', 'Noun'), 'noun'], [c.t('ಕ್ರಿಯಾಪದ', 'Verb'), 'verb']].map(([name, k]) => [name, c.with({ as: k, skip: null, page: null }), k === kind]))}${skip.length ? html`<a class="button button-plain" href="${c.with({ skip: null, page: null })}">${c.t('ಎಲ್ಲವನ್ನೂ ಎಣಿಸು', 'Count all again')}</a>` : ''}</div>
      <p class="quiet">${c.t('ರೂಪಗಳನ್ನು ವ್ಯಾಕರಣದ ನಿಯಮಗಳಿಂದ ಗುರುತಿಸಿದೆ. ಬೇರೆ ಪದವೂ ಸೇರಿರಬಹುದು: ಅದನ್ನು ಒತ್ತಿ ಬಿಡಿ. ಸಂಖ್ಯೆ ಎಲ್ಲ ವಚನಗಳಲ್ಲಿನ ಬಳಕೆ.', 'Found by rules of grammar, so another word may be among them: press it to leave it out. The numbers count its uses in all vachanas.')}</p>
      ${groups.map(([id, name, list]) => { const off = skip.includes(`+${id}`); return html`<section><h3>${c.t(...name)} <span class="quiet">${c.n(list.reduce((n, f) => n + f.count, 0))}</span> <a href="${change(`+${id}`, off)}" aria-label="${c.t(...name)}: ${off ? c.t('ಎಣಿಸು', 'Count') : c.t('ಬಿಡು', 'Leave out')}">${off ? c.t('ಎಣಿಸು', 'Count') : c.t('ಬಿಡು', 'Leave out')}</a></h3>
        <p>${list.slice(0, most).map((f) => (off ? html`<span class="chip off" lang="kn">${f.word}</span> ` : html`<a class="chip${f.off ? ' off' : ''}" rel="nofollow" href="${change(f.word, f.off)}" aria-label="${f.word} ${c.n(f.count)}: ${f.off ? c.t('ಎಣಿಸು', 'Count') : c.t('ಬಿಡು', 'Leave out')}"><span lang="kn">${f.word}</span> <small>${c.n(f.count)}</small></a> `))}${list.length > most ? (every ? html`<span class="quiet">${c.t(`ಇನ್ನೂ ${c.n(list.length - most)}`, `and ${c.n(list.length - most)} more`)}</span>` : html`<a href="${c.with({ all_forms: 1 })}">${c.t(`ಇನ್ನೂ ${c.n(list.length - most)}`, `${c.n(list.length - most)} more`)}</a>`) : ''}</p></section>`; })}</div></details>`;
  })}`;
}

/** The one search field, with a Kannada keyboard and suggestions. */
export const searchField = (c, { name = 'vachana', value = '', label, placeholder, big, focus, suggest = true }) => html`<div class="search${big ? ' search-big' : ''}" role="search">
  ${icon('search')}<input type="search" name="${name}" value="${value}" aria-label="${label}" placeholder="${placeholder ?? label}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" data-ime${suggest ? html` data-suggest="${c.href('/vachanas/autocomplete')}"` : ''}${focus ? html` autofocus` : ''}>
  <button type="submit" class="button">${c.t('ಹುಡುಕು', 'Search')}</button></div>`;

/** submit: choosing an entry is enough, there is nothing else to fill in. */
export const select = (name, label, options, value, submit) => html`<label class="field"><span>${label}</span><select name="${name}"${submit ? html` data-submit` : ''}>${options.map(([v, text]) => html`<option value="${v}"${String(v) === String(value ?? '') ? html` selected` : ''}>${text}</option>`)}</select></label>`;

export const poetOptions = (c, blank) => [['', blank], ...[...c.site.corpus.poets.values()].sort((a, b) => (a.name < b.name ? -1 : 1)).map((p) => [p.id, p.name])];

/** The box that keeps a page to the women. A site that does not know who they are has none. */
export const womenBox = (c, submit) => (c.site.corpus.women.length ? html`<label class="check women"><input type="checkbox" name="women" value="1"${c.women ? html` checked` : ''}${submit ? html` data-submit` : ''}> <span>${c.t('ವಚನಕಾರ್ತಿಯರು ಮಾತ್ರ', 'Women only')}</span></label>` : '');
/** Beside a heading, whose texts the page is about. */
export const ofWomen = (c) => (c.women ? html` <span class="other-name">${c.t('ವಚನಕಾರ್ತಿಯರು', 'Women vachanakaras')}</span>` : '');
/** The poets a page is about: the chosen ones, and with the box ticked only the women among them. -1 is no one, because an empty list is everyone. */
export const among = (c, poet) => {
  const chosen = [poet ?? []].flat();
  if (!c.women) return chosen;
  const some = chosen.length ? chosen.filter((id) => c.women.includes(id)) : c.women;
  return some.length ? some : [-1];
};

/** counts: a Map from letter to number, or a Set of the letters that have something. */
export const letters = (c, on, link, counts) => html`<nav class="letters" aria-label="${c.t('ಮೊದಲ ಅಕ್ಷರ', 'First letter')}">${LETTERS.filter((l) => !counts || counts.has(l)).map((l) => html`<a href="${link(l)}"${l === on ? html` aria-current="true"` : ''}>${l}${counts?.get ? html`<small>${c.n(counts.get(l))}</small>` : ''}</a>`)}</nav>`;

/** Previous, next and the page numbers near this one. */
export function pager(c, page, total, per) {
  const last = Math.ceil(total / per);
  if (last <= 1) return '';
  const to = (p) => c.with({ page: p === 1 ? null : p });
  const near = [...new Set([1, page - 1, page, page + 1, last])].filter((p) => p >= 1 && p <= last).sort((a, b) => a - b);
  return html`<nav class="pager" aria-label="${c.t('ಪುಟಗಳು', 'Pages')}">
    ${page > 1 ? html`<a class="round" rel="prev" href="${to(page - 1)}" aria-label="${c.t('ಹಿಂದಿನ ಪುಟ', 'Previous page')}">${icon('back')}</a>` : ''}
    ${near.map((p, i) => html`${i && p - near[i - 1] > 1 ? html`<span aria-hidden="true">…</span>` : ''}<a href="${to(p)}"${p === page ? html` aria-current="page"` : ''}>${c.n(p)}</a>`)}
    ${page < last ? html`<a class="round" rel="next" href="${to(page + 1)}" aria-label="${c.t('ಮುಂದಿನ ಪುಟ', 'Next page')}">${icon('chevron')}</a>` : ''}
  </nav>`;
}
export const pageNumber = (q) => Math.min(100000, Math.max(1, Math.floor(Number(q.page)) || 1));

export const empty = (title, help, action) => html`<div class="empty"><h2>${title}</h2><p>${help}</p>${action ?? ''}</div>`;

/** Text with some of its words marked. at: word numbers; length: how many words each mark covers. */
export function mark(text, at, length = 1) {
  const words = [...tokens(text)];
  const out = [];
  let from = 0;
  for (const i of at) {
    const a = words[i];
    const b = words[i + length - 1];
    if (!a || !b || a.start < from) continue;
    out.push(text.slice(from, a.start), html`<mark>${text.slice(a.start, b.end)}</mark>`);
    from = b.end;
  }
  return [...out, text.slice(from)];
}

export const saveButton = (c, id) => html`<button type="button" class="round" data-save="${id}" aria-pressed="false" aria-label="${c.t('ವಚನವನ್ನು ಉಳಿಸು', 'Save this vachana')}">${icon('bookmark')}</button>`;

/** The same words in Kannada or in letters the reader knows. Shown by app.js. */
export const scriptMenu = (c, look, scripts) => html`<label class="${look}" data-script hidden>${icon('latin')}<span>${c.t('ಲಿಪಿ', 'Script')}</span><select>${scripts.map(([value, name, lang]) => html`<option value="${value}" lang="${lang}">${name}</option>`)}</select></label>`;

/** What a reader can do with a vachana: icons with their names in a tooltip, or below the icon where there is no pointer to rest on it. */
export function verseTools(c, v, { meanings = true, script = false, suggest = false } = {}) {
  const tool = (attribute, name, kn, en, hidden = true) => html`<button type="button" class="tool" ${raw(attribute)}${hidden ? html` hidden` : ''}>${icon(name)}<span>${c.t(kn, en)}</span></button>`;
  return html`<div class="tools" role="group" aria-label="${c.t('ಈ ವಚನಕ್ಕೆ', 'For this vachana')}">${meanings ? tool(`data-meanings="${Number(v.id)}" aria-expanded="false"`, 'book', 'ಅರ್ಥ', 'Meaning') : ''}${script ? scriptMenu(c, 'tool', SCRIPTS) : ''}${tool(`data-save="${Number(v.id)}" aria-pressed="false"`, 'bookmark', 'ಉಳಿಸು', 'Save', false)}${tool('data-speak aria-pressed="false"', 'speaker', 'ಕೇಳಿ', 'Listen')}${tool('data-copy-verse', 'copy', 'ನಕಲಿಸು', 'Copy')}${tool('data-share', 'share', 'ಹಂಚಿ', 'Share')}<a class="tool" data-cite href="${c.href(`${vachanaPath(v)}/cite`)}">${icon('quote')}<span>${c.t('ಉಲ್ಲೇಖ', 'Cite')}</span></a>${suggest ? html`<a class="tool" rel="nofollow" href="${c.href(`${vachanaPath(v)}/suggest`)}">${icon('edit')}<span>${c.t('ತಿದ್ದುಪಡಿ', 'Correct')}</span></a>` : ''}</div>`;
}

/** Shares the page with its settings. Shown by app.js. */
export const shareButton = (c) => html`<button type="button" class="button button-plain" data-share-page hidden>${icon('share')}${c.t('ಹಂಚಿ', 'Share')}</button>`;

// ---- What the picture beside a shared link shows; src/share.js draws it

const nameFor = (c, name) => (c.en ? latin(name) : name);
export function shareVerse(c, v) {
  const lines = verse(v.vachana).split('\n').map((l) => l.trim()).filter(Boolean);
  return { l: lines.slice(0, 5).map((l) => shorten(l, 110)), more: lines.length > 5, b: c.en ? `${latin(v.poet)}  ${v.poet}` : v.poet, n: v.vachanaid ? c.t(`ವಚನ ${c.n(v.vachanaid)}`, `Vachana ${v.vachanaid}`) : undefined };
}
/** Names or words with a count each, as bars, the largest first. */
export const shareRows = (c, all, most, names = true) => { const list = [...all].sort((a, b) => b.count - a.count).slice(0, most); const max = Math.max(...list.map((r) => r.count), 1); return list.map((r) => [names ? nameFor(c, r.name) : r.word, c.n(r.count), Number((r.count / max).toFixed(3))]); };
/** How often a word is used, in how many vachanas and by how many people. */
export const shareUses = (c, uses, docs, poets) => [[c.n(uses), c.t('ಬಳಕೆ', 'Uses')], [c.n(docs), c.t('ವಚನಗಳು', 'Vachanas')], ...(poets > 1 ? [[c.n(poets), c.t('ವಚನಕಾರರು', 'Vachanakaras')]] : [])];

/** The printed book a vachana was added from, with its number and page there. Empty for the others. */
export const sourceOf = (v) => (v.source_book ? [v.source_book, v.source_volume !== v.source_book && v.source_volume, v.vachanaid && `ವಚನ ${kannadaDigits(v.vachanaid)}`, v.source_page && `ಪುಟ ${kannadaDigits(v.source_page)}`].filter(Boolean).join(', ') : '');
/** The same for a reader, as a link to the scanned page, saying so while no scholar has gone through the text. */
export const sourceNote = (c, v) => (v.source_book ? html`<p class="quiet">${c.t('ಆಕರ', 'Source')}: <span lang="kn">${v.source_url ? html`<a href="${v.source_url}">${sourceOf(v)}</a>` : sourceOf(v)}</span>.${v.reviewed ? '' : c.t(' ಈ ಪುಟದ ಆಧಾರದಲ್ಲಿ ಸೇರಿಸಿದೆ. ವಿದ್ವಾಂಸರ ಪರಿಶೀಲನೆ ಬಾಕಿ ಇದೆ.', ' Placed here on the evidence of this page. Review by scholars is still to come.')}</p>` : '');

/** One vachana in a list, in full. */
export const vachanaItem = (c, v, { at = [], length, count, query } = {}) => html`<li class="verse-item"><a class="verse-link" href="${c.href(vachanaPath(v))}${query ? `?${query}` : ''}"><p class="verse-text" lang="kn">${mark(verse(v.vachana), at, length)}</p></a>
  <div class="verse-foot"><span><a href="${c.href(vachanakaaraPath({ id: v.vachanakaara_id, name: v.poet }))}">${v.poet}</a>${v.vachanaid ? html`<span class="quiet"> ${c.t('ವಚನ', 'Vachana')} ${c.n(v.vachanaid)}</span>` : ''}${count > 1 ? html`<span class="quiet"> ${c.t(`${c.n(count)} ಬಾರಿ`, `${count} times`)}</span>` : ''}</span><span class="tool-row"><a class="round" data-cite href="${c.href(`${vachanaPath(v)}/cite`)}" aria-label="${c.t('ಉಲ್ಲೇಖಿಸಿ', 'Cite')}">${icon('quote')}</a>${saveButton(c, v.id)}</span></div></li>`;

export const VACHANAS = 'SELECT v.id, v.vachanaid, v.vachana, v.name, v.meaning, v.vachanakaara_id, v.updated_at, p.name AS poet, p.ankitha_naama, v.reviewed, v.source_page, v.source_url, s.book_name AS source_book, s.book_volume AS source_volume, s.publisher AS source_publisher, s.published_year AS source_year FROM vachanas v LEFT JOIN vachanakaaras p ON p.id = v.vachanakaara_id LEFT JOIN reference_books s ON s.id = v.source_book_id WHERE v.id';

/**
 * Horizontal bars with their numbers: chart and table in one.
 * rows: [{ label, href, value, text, note }].
 */
export function bars(caption, heads, rows, lang) {
  const max = Math.max(...rows.map((r) => r.value), 1e-9);
  return html`<table class="bars"><caption>${caption}</caption><thead class="sr"><tr>${heads.map((h) => html`<th scope="col">${h}</th>`)}</tr></thead><tbody>
  ${rows.map((r) => html`<tr${r.note ? html` title="${r.note}"` : ''}><th scope="row"${lang ? html` lang="${lang}"` : ''}>${r.href ? html`<a href="${r.href}">${r.label}</a>` : r.label}</th><td><span class="track"><i style="width:${((r.value / max) * 100).toFixed(1)}%"></i></span></td><td class="num">${r.text}</td></tr>`)}</tbody></table>`;
}

export const roman = (word) => html`<span class="roman" lang="kn-Latn">${romanize(word)}</span>`;
export const wordPath = (word) => `/research/${encodeURIComponent(word)}`;
export const csv = (rows) => `\ufeff${rows.map((r) => r.map((v) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s) && Number.isNaN(Number(s))) s = `'${s}`; // spreadsheets would run it as a formula
  return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}).join(',')).join('\r\n')}\r\n`;
export const download = (reply, name, type, body) => reply.header('content-disposition', `attachment; filename="${name}"`).type(`${type}; charset=utf-8`).send(body);
export { vachanaPath, vachanakaaraPath, icon };

// ---- Entries of a printed glossary

/** The text of an entry with its references as links: (೮:೮೮೯) to the vachana, "ನೋಡಿ:" to the other entries. A long entry opens further on request. */
export function termText(c, text, numbers) {
  const linked = (s) => {
    const out = []; let at = 0;
    for (const m of s.matchAll(/([೦-೯]+:[೦-೯]+)|(?<=\(ನೋಡಿ:)([^)]+)/g)) {
      out.push(s.slice(at, m.index));
      if (m[1]) { const id = numbers?.get(m[1]); out.push(id ? html`<a href="${c.href(`/vachanas/${id}`)}">${m[1]}</a>` : m[1]); }
      else out.push(m[2].split(',').map((w, i) => html`${i ? ',' : ''}${/[೦-೯]/.test(w) ? w : html` <a href="${c.href(`/glossaries?q=${encodeURIComponent(w.trim())}`)}">${w.trim()}</a>`}`));
      at = m.index + m[0].length;
    }
    return [...out, s.slice(at)];
  };
  if (text.length <= 700) return linked(text);
  const cut = text.lastIndexOf('. ', 500) > 200 ? text.lastIndexOf('. ', 500) + 1 : text.lastIndexOf(' ', 500);
  return html`${linked(text.slice(0, cut))}<details class="rest"><summary>${c.t('ಮುಂದೆ ಓದಿ', 'Read on')}</summary>${linked(text.slice(cut).trim())}</details>`;
}
export const hiddenName = (c, { source, hidden }) => (hidden ? c.site.literature.hiddenMark[1] : c.site.literature.dictionaries?.[source]?.hidden);
/** A label for meanings that are not the ordinary ones. */
export function hiddenLabel(c, m) {
  const label = hiddenName(c, m);
  return label ? html`<span class="hidden-sense" lang="${c.locale}">${c.t(...label)}</span> ` : '';
}
/** Meanings from the other dictionaries, apart from those of the literature's own glossaries. Open when there is nothing before them. */
export const moreMeanings = (c, count, open, body) => html`<details class="disclosure"${open ? html` open` : ''}><summary>${c.t(`ಇತರ ನಿಘಂಟುಗಳ ಹೆಚ್ಚುವರಿ ಅರ್ಥಗಳು (${c.n(count)})`, `Additional meanings from other dictionaries (${c.n(count)})`)}</summary>${body}</details>`;
/** Asks the reader for the meaning of a word that has none here. */
export const askMeaning = (c, word) => html`<a class="backlink" rel="nofollow" href="${c.href(`/glossaries/suggest?word=${encodeURIComponent(word)}`)}">${icon('edit')}&nbsp;${c.t('ಅರ್ಥ ಗೊತ್ತೇ? ಸೂಚಿಸಿ', 'Do you know its meaning? Suggest it')}</a>`;
/** Where an entry comes from: the book, the printed page and the licence, each as a link. */
export function sourceLine(c, { source, page, by }) {
  if (source === READER) return [c.t('ಓದುಗರು ಸೂಚಿಸಿದ ಅರ್ಥ', 'Meaning suggested by a reader'), by].filter(Boolean).join(': ');
  const book = c.site.literature.dictionaries?.[source];
  return html`${book ? html`<a href="${book.url ?? c.href(`/books/read/${book.read}`)}">${source}</a>` : source}${page ? html`, ${book ? html`<a href="${book.page(page)}">${c.t('ಪುಟ', 'page')} ${c.n(page)}</a>` : `${c.t('ಪುಟ', 'page')} ${c.n(page)}`}` : ''}${book?.licence ? html`, <a href="${book.licence[1]}" rel="license">${book.licence[0]}</a>` : ''}`;
}
