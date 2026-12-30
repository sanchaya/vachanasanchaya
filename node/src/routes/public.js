import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { html, icon, raw } from '../html.js';
import { SCRIPTS, fold, isKannada, istDate, latin, now, romanize, squish, tokens, wordKey } from '../text.js';
import { headKey, onlyPoints } from '../lexicon.js';
import { layout } from '../views/layout.js';
import { among, ofWomen, womenBox, askMeaning, moreMeanings, MODES, VACHANAS, bars, download, empty, engineMode, firstLine, letters, mark, pageNumber, pager, poetOptions, roman, saveButton, scriptMenu, searchField, segmented, select, shareButton, shareRows, shareUses, shareVerse, shorten, hiddenLabel, sourceLine, sourceNote, termText, vachanaItem, vachanaPath, vachanakaaraPath, verse, verseTools, wordPath } from '../views/ui.js';
import { tally } from '../corpus.js';
import { choices, filterNames, narrow, amazonSearch, archiveName, cover, readAddress, stores } from '../books.js';
import { bibtex, citations } from '../cite.js';
import { MEANINGS_AN_HOUR, sha256 } from '../security.js';
import { formSets } from '../forms.js';
import { formsPanel } from '../views/ui.js';
import { byline, creditsFor, weeklyWord } from '../engage.js';
import { HELP } from '../views/pages.js';
import { lineItem, lineRow } from './research.js';

const PUBLIC = new URL('../../public/', import.meta.url).pathname;
const PER_PAGE = 10; // whole vachanas are long; app.js brings more as the reader scrolls
const isWay = (type) => MODES.some(([v]) => v === type);
/** The ways to match as buttons, each with what it finds, for readers who are new here. The rarer ones open on request, the chosen one is always in sight. brief: without the examples, to leave the room to the vachanas. people: a name can be looked for as well. */
const matchButtons = (c, type = 'like_search', brief = false, people = false) => {
  const kn = (words) => html`<span lang="kn">${words}</span>`;
  const examples = { name: ['ಬಸವ', kn('ಬಸವಣ್ಣ')], like_search: ['ಹಂಗು', kn('ರುದ್ರನಹಂಗು')], exact_search: ['ಹಂಗು', c.en ? html`only ${kn('ಹಂಗು')}` : 'ಹಂಗು ಮಾತ್ರ'], forms: ['ಹಂಗು', kn('ಹಂಗಿನ, ಹಂಗಿಲ್ಲ')],
    starts: ['ಹಂಗಿ', kn('ಹಂಗಿನ, ಹಂಗಿಲ್ಲ')], ends: ['ದಲ್ಲಿ', kn('ಕಾಯಕದಲ್ಲಿ')], all: ['ಗುರು ಲಿಂಗ', c.t('ಎರಡೂ ಇರುವ ವಚನಗಳು', 'vachanas with both')] };
  const label = (v) => (v === 'name' ? c.t('ಹೆಸರು ಅಥವಾ ಅಂಕಿತನಾಮ', 'Name or signature name') : c.t(...MODES.find(([m]) => m === v).slice(1, 3)));
  const button = (v) => html`<label><input type="radio" name="search_type" value="${v}"${v === type ? html` checked` : ''}><span><b>${label(v)}</b>${brief ? '' : html` <small>${kn(examples[v][0])} → ${examples[v][1]}</small>`}</span></label>`;
  const rare = ['starts', 'ends', 'all'];
  return html`<fieldset class="modes${brief ? ' modes-brief' : ''}"><legend class="sr">${c.t('ಹೊಂದಿಕೆ', 'Match')}</legend>
    ${[...(people ? ['name'] : []), 'like_search', 'exact_search', 'forms', ...rare.filter((v) => v === type)].map(button)}
    <details class="disclosure"><summary>${c.t('ಇನ್ನಷ್ಟು', 'More')}</summary><div>${rare.filter((v) => v !== type).map(button)}</div></details></fieldset>`;
};
// Several vachanakaras can be chosen. The chosen ones stand below the form as tags, and the menu adds one more.
const poetSelect = (c, chosen = []) => html`<label class="field" data-many><span>${c.t('ವಚನಕಾರ', 'Vachanakara')}</span><select name="vachanakaara">${poetOptions(c, chosen.length ? c.t('ಇನ್ನೊಬ್ಬರನ್ನು ಸೇರಿಸಿ', 'Add another') : c.t('ಎಲ್ಲರೂ', 'Everyone')).map(([v, name]) => html`<option value="${v}">${name}</option>`)}</select></label>`;
const poetTags = (c, chosen = []) => html`<div class="tags">${chosen.map((id) => html`<span class="tag"><input type="hidden" name="vachanakaara" value="${id}"><span lang="kn">${c.site.corpus.poets.get(id).name.trim()}</span><a href="${c.with({ vachanakaara: chosen.filter((x) => x !== id).join(), page: null })}" aria-label="${c.t(`${c.u(c.site.corpus.poets.get(id).name.trim())} ತೆಗೆ`, `Remove ${c.u(c.site.corpus.poets.get(id).name.trim())}`)}">${icon('close')}</a></span>`)}</div>`;

/** The vachana of the day: chosen once, the same for everyone, new at midnight in India. */
export async function dailyVachana({ db, corpus }) {
  const last = await db.get('SELECT vachana_id, created_at FROM daily_vachanas ORDER BY id DESC LIMIT 1');
  if (last && istDate(new Date(`${last.created_at.replace(' ', 'T')}Z`)) === istDate()) {
    const v = await db.get(`${VACHANAS} = ?`, last.vachana_id);
    if (v) return v;
  }
  const v = await db.get(`${VACHANAS} = ?`, corpus.random() ?? 0);
  if (v) await db.insert('daily_vachanas', { vachana_id: v.id });
  return v;
}
export default async function publicRoutes(app, site) {
  const { db } = site;

  /** Vachanas on the right, and on the left how many begin with each letter. */
  /** The layout that the lists of vachanas and vachanakaras share: first letters with counts on the left, the list on the right. */
  const indexed = (c, title, index, count, list) => html`<div class="concord"><aside class="concord-index index-short"><section><h2>${title}</h2>${index}</section></aside><div>${count ? html`<p class="count" role="status">${count}</p>` : ''}${list}</div></div>`;
  const byIndex = (c, letter, counts, total, list, link = (l) => c.with({ start_letter: l, page: null, focus: null })) => indexed(c, c.t('ವಚನದ ಮೊದಲ ಅಕ್ಷರ', 'Vachana begins with'), letters(c, letter, (l) => link(l === letter ? null : l), counts),
    letter ? c.t(`"${c.u(letter)}" ಅಕ್ಷರದಿಂದ ಆರಂಭವಾಗುವ ${c.n(counts.get(letter) ?? 0)} ವಚನಗಳು`, `${c.n(counts.get(letter) ?? 0)} vachanas beginning with ${c.u(letter)}`) : total !== null && c.t(`${c.n(total)} ವಚನಗಳು`, `${c.n(total)} vachanas`), list);

  const todayCard = (c, v) => html`<figure class="today" data-today>
    <blockquote class="verse" lang="kn" data-url="${site.url(vachanaPath(v))}" data-poet="${v.poet}">${verse(v.vachana)}</blockquote>
    <figcaption><a href="${c.href(vachanakaaraPath({ id: v.vachanakaara_id, name: v.poet }))}">${v.poet}</a>${v.ankitha_naama ? html`<span class="quiet"> ${c.t('ಅಂಕಿತ', 'Signature')}: ${v.ankitha_naama}</span>` : ''}</figcaption>
    <p class="actions"><a class="button" href="${c.href(vachanaPath(v))}">${c.t('ಓದಿ ಮತ್ತು ಅಧ್ಯಯನ ಮಾಡಿ', 'Read and study')}</a><a class="button button-plain" href="${c.href('/vachanas/random')}" data-another>${icon('shuffle')}${c.t('ಇನ್ನೊಂದು ವಚನ', 'Another vachana')}</a></p>
    ${verseTools(c, v, { meanings: false, script: true })}
  </figure>`;

  app.get('/', async (req, reply) => {
    const { c } = req;
    const v = await dailyVachana(site);
    const week = site.literature.weeklyWords && await weeklyWord(site);
    const { size } = site.corpus;
    const poets = [...site.corpus.poets.values()].sort((a, b) => b.docs - a.docs).slice(0, 8);
    return reply.page(layout(c, {
      active: '/', canonical: '/', wide: true,
      data: { '@context': 'https://schema.org', '@type': 'WebSite', name: site.literature.name[1], alternateName: [site.literature.name[0], ...(site.literature.seo?.otherNames ?? [])], description: site.literature.seo?.description[c.en ? 1 : 0], url: site.url('/'), inLanguage: ['kn', 'en'],
        potentialAction: { '@type': 'SearchAction', target: site.url(`/vachanas?vachana={q}`), 'query-input': 'required name=q' } },
      body: html`<div class="front"><section class="hero"><h1>${c.name} <span class="other-name" lang="${c.t('en', 'kn')}">${site.literature.name[c.en ? 0 : 1]}</span></h1>
        <form action="${c.href('/vachanas')}" class="hero-form">${searchField(c, { label: c.t('ಪದ ಅಥವಾ ಸಾಲು', 'A word or a phrase'), placeholder: `${c.t('ಉದಾ:', 'For example')} ${site.literature.hint}`, big: true })}
          ${matchButtons(c)}<div class="filters">${poetSelect(c)}${womenBox(c)}<p class="quiet">${c.t(`${c.n(size.poets)} ವಚನಕಾರರ ${c.n(size.docs)} ವಚನಗಳು, ${c.n(size.tokens)} ಪದಗಳು. ಕನ್ನಡದಲ್ಲಿ ಅಥವಾ ಇಂಗ್ಲಿಷ್ ಅಕ್ಷರಗಳಲ್ಲಿ ಬರೆಯಿರಿ.`, `${c.n(size.docs)} vachanas by ${c.n(size.poets)} poets, ${c.n(size.tokens)} words in all. Type in Kannada or in Latin letters.`)}${week ? html` <a href="${c.href('/word-of-the-week')}">${c.t('ವಾರದ ಪದ', 'Word of the week')}: <span lang="kn">${week.word}</span></a>` : ''}</p></div>${poetTags(c)}</form>
        <div class="tabbed"><fieldset class="segmented"><legend class="sr">${c.t('ಏನನ್ನು ತೋರಿಸಬೇಕು', 'What to show')}</legend>${[c.t('ಮೊದಲ ಅಕ್ಷರ', 'First letter'), c.t('ವಚನಕಾರರು', 'Vachanakaras'), c.t('ಸಂಶೋಧನೆಗೆ', 'For research')].map((name, i) => html`<label><input type="radio" name="tab"${i ? '' : html` checked`}><span>${name}</span></label>`)}</fieldset>
        <section><h2 class="sr">${c.t('ಮೊದಲ ಅಕ್ಷರದಿಂದ ಓದಿ', 'Browse by first letter')}</h2>${letters(c, null, (l) => c.href(`/vachanas?start_letter=${l}`), site.corpus.vachanaLetters())}</section>
        <section><h2 class="sr">${c.t('ವಚನಕಾರರು', 'Vachanakaras')}</h2><ul class="group group-two">${poets.map((p) => html`<li><a href="${c.href(vachanakaaraPath(p))}"><span>${p.name}</span><span class="quiet">${c.n(p.docs)}</span>${icon('chevron')}</a></li>`)}<li><a href="${c.href('/vachanakaaras')}"><span>${c.t('ಎಲ್ಲ ವಚನಕಾರರು', 'All vachanakaras')}</span>${icon('chevron')}</a></li></ul></section>
        <section><h2 class="sr">${c.t('ಸಂಶೋಧನೆಗೆ', 'For research')}</h2><ul class="group group-tall">
          ${[['/research', 'ಪದಗಳ ಬಳಕೆ', 'Word frequencies', 'ಯಾವ ಪದ ಎಷ್ಟು ಬಾರಿ, ಆರಂಭ ಅಥವಾ ಕೊನೆಯ ಪ್ರಕಾರ', 'Counts for every word, by beginning or ending'],
            ['/vachanas?view=kwic', 'ಸಂದರ್ಭ ಸೂಚಿ', 'Concordance', 'ಪದದ ಪ್ರತಿ ಬಳಕೆಯನ್ನು ಅದರ ಸುತ್ತಲಿನ ಪದಗಳೊಂದಿಗೆ ನೋಡಿ', 'Every use of a word with the words around it'],
            ['/phrases', 'ಮರುಕಳಿಸುವ ಪದಗುಚ್ಛಗಳು', 'Repeated phrases', 'ಎರಡರಿಂದ ಐದು ಪದಗಳ ಗುಚ್ಛಗಳು', 'Runs of two to five words that recur'],
            ['/compare', 'ವಚನಕಾರರ ಹೋಲಿಕೆ', 'Compare vachanakaras', 'ಒಬ್ಬರು ಇನ್ನೊಬ್ಬರಿಗಿಂತ ಹೆಚ್ಚು ಬಳಸುವ ಪದಗಳು', 'Words one poet uses more than another'],
            ...(site.corpus.women.length ? [['/research?women=1', 'ವಚನಕಾರ್ತಿಯರ ವಚನಗಳ ಅಧ್ಯಯನ', 'Study the women vachanakaras', 'ಮಹಿಳೆಯರ ವಚನಗಳ ಪದಗಳು, ಪದಗುಚ್ಛಗಳು ಮತ್ತು ಹೋಲಿಕೆ', 'Words, phrases and comparisons in the vachanas of women alone']] : []),
            ['/ngram', 'ಪದಗಳ ಬಳಕೆಯ ಹೋಲಿಕೆ', 'Compare words', 'ಶತಮಾನ ಮತ್ತು ವಚನಕಾರರ ಪ್ರಕಾರ', 'By century and by poet'],
            ...(site.literature.theses ? [['/theses', 'ಸಂಶೋಧನ ಪ್ರಬಂಧಗಳು', 'Theses', 'ವಿಶ್ವವಿದ್ಯಾಲಯಗಳಲ್ಲಿ ನಡೆದ ಸಂಶೋಧನೆ, ಉಚಿತವಾಗಿ ಓದಲು', 'University research, free to read']] : []),
            ['/take-part', 'ಭಾಗವಹಿಸಿ', 'Take part', 'ತಿದ್ದುಪಡಿ, ಓದುವ ಪಟ್ಟಿಗಳು ಮತ್ತು ಈ ತಾಣ ಬಳಸಿದ ಸಂಶೋಧನೆ', 'Corrections, reading lists and research that cites this site'],
          ].map(([p, kn, en, dk, de]) => html`<li><a href="${c.href(p)}"><span>${c.t(kn, en)}<small>${c.t(dk, de)}</small></span>${icon('chevron')}</a></li>`)}</ul></section></div></section>
      ${v ? html`<section><h2>${c.t('ಇಂದಿನ ವಚನ', 'Vachana of the day')}</h2>${todayCard(c, v)}</section>` : ''}</div>
      ${site.literature.seo ? html`<section class="intro">${site.literature.seo.intro(c)}</section>` : ''}`,
    }));
  });
  app.get('/home/index', (req, reply) => reply.go('/', 301));

  // ---- Search and browse

  app.get('/vachanas', { preHandler: async (req, reply) => (req.query.vachana ? app.limit('search', 60, 60)(req, reply) : undefined) }, async (req, reply) => {
    const { c, query } = req;
    const q = squish(query.vachana).slice(0, 200);
    // As on the old site: links without a type mean the whole word, the form starts with any part of a word.
    const type = isWay(query.search_type) ? query.search_type : q ? 'exact_search' : 'like_search';
    const letter = String(query.start_letter ?? '').slice(0, 2);
    const poet = [...new Set([query.vachanakaara ?? []].flat().flatMap((s) => String(s).split(',')).map((s) => parseInt(s, 10)))].filter((id) => site.corpus.poets.has(id)).slice(0, 20);
    // Whose vachanas to look in: the chosen vachanakaras, the women, or both at once.
    const whose = among(c, poet);
    const cent = parseInt(query.century, 10) || null;
    const view = ['kwic', 'spread', 'near'].includes(query.view) ? query.view : 'list';
    const page = pageNumber(query);
    const kwic = view === 'kwic';
    const form = html`<form class="searchform" action="${c.href('/vachanas')}">
      ${view !== 'list' ? html`<input type="hidden" name="view" value="${view}">` : ''}
      ${searchField(c, { value: q, label: c.t('ಪದ ಅಥವಾ ಸಾಲು', 'A word or a phrase'), focus: Boolean(query.focus) })}
      <div class="filters">${poetSelect(c, poet)}${womenBox(c)}
      ${view === 'list' ? '' : select('start_letter', c.t('ವಚನದ ಮೊದಲ ಅಕ್ಷರ', 'Vachana begins with'), [['', c.t('ಯಾವುದಾದರೂ', 'Any letter')], ...[...new Set([...(letter ? [letter] : []), ...site.corpus.letters])].map((l) => [l, l])], letter)}</div>${matchButtons(c, type, Boolean(q))}${poetTags(c, poet)}</form>`;

    if (!q) {
      if (kwic) return reply.page(layout(c, { title: c.t('ಸಂದರ್ಭ ಸೂಚಿ', 'Concordance'), description: c.t('ಒಂದು ಪದವನ್ನು ವಚನಗಳಲ್ಲಿ ಎಲ್ಲೆಲ್ಲಿ ಬಳಸಲಾಗಿದೆ ಎಂದು ಅದರ ಸಾಲಿನೊಂದಿಗೆ ನೋಡಿ.', 'See every use of a word in the vachanas, each in its line.'), tab: '/vachanas?view=kwic', body: html`<h1>${c.t('ಸಂದರ್ಭ ಸೂಚಿ', 'Concordance')}${ofWomen(c)}</h1>
        <p class="lead">${c.t('ಒಂದು ಪದದ ಪ್ರತಿ ಬಳಕೆಯನ್ನು ಒಂದರ ಕೆಳಗೊಂದು ಸಾಲಾಗಿ ನೋಡಿ. ಎಡ ಅಥವಾ ಬಲಗಡೆಯ ಪದದ ಪ್ರಕಾರ ಜೋಡಿಸಿದರೆ ಬಳಕೆಯ ಮಾದರಿಗಳು ಕಾಣುತ್ತವೆ.', 'See every use of a word lined up in a column. Sort by the word to its left or right and patterns of use become visible.')}</p>${form}
        <p>${c.t('ಆರಂಭಿಸಲು:', 'Start with:')} ${site.literature.examples.map((w) => html`<a class="chip" lang="kn" href="${c.href(`/vachanas?view=kwic&vachana=${w}${c.women ? '&women=1' : ''}`)}">${w}</a> `)}</p>` }));
      const where = `${whose.length ? `AND v.vachanakaara_id IN (${whose.map(() => '?')})` : ''} ${letter ? 'AND v.vachana_first_letter = ?' : ''}`;
      const args = [...whose, letter].filter(Boolean);
      const total = await db.value(`SELECT COUNT(*) FROM vachanas v WHERE v.vachana > '' ${where}`, ...args);
      const rows = await db.all(`${VACHANAS} > 0 AND v.vachana > '' ${where} ORDER BY ${letter ? 'substr(v.vachana, 1, 40), v.id' : 'v.id'} LIMIT ? OFFSET ?`, ...args, PER_PAGE, (page - 1) * PER_PAGE);
      return reply.page(layout(c, {
        title: letter ? c.t(`"${c.u(letter)}" ಅಕ್ಷರದಿಂದ ಆರಂಭವಾಗುವ ವಚನಗಳು`, `Vachanas beginning with ${c.u(letter)}`) : c.t('ಕನ್ನಡ ವಚನಗಳು (Kannada Vachanas)', 'Vachanas in Kannada'), active: '/vachanas',
        description: c.t(`${c.n(total)} ವಚನಗಳನ್ನು ಮೊದಲ ಅಕ್ಷರ, ಪದ ಅಥವಾ ವಚನಕಾರರ ಪ್ರಕಾರ ಓದಿ. ಪ್ರತಿ ವಚನದಲ್ಲೂ ಪದಗಳ ಅರ್ಥ ನೋಡಬಹುದು.`, `Read ${c.n(total)} vachanas in Kannada by first letter, word or vachanakara, with the meanings of their words.`), canonical: c.with({ focus: null }).replace(/^\/en/, '') || '/',
        wide: true, noindex: poet.length > 1,
        body: html`<h1>${c.t('ವಚನಗಳು', 'Vachanas')}${ofWomen(c)}</h1>${form}
        ${byIndex(c, letter, site.corpus.vachanaLetters(...whose), total, rows.length ? html`<ul class="verses">${rows.map((v) => vachanaItem(c, v))}</ul>${pager(c, page, total, PER_PAGE)}` : empty(c.t('ಇಲ್ಲಿ ವಚನಗಳಿಲ್ಲ', 'No vachanas here'), c.t('ಬೇರೆ ಅಕ್ಷರ ಅಥವಾ ವಚನಕಾರರನ್ನು ಆರಿಸಿ.', 'Choose another letter or vachanakara.')))}`,
      }));
    }

    reply.private = true; // each search is counted
    if (page === 1 && view === 'list' && !query.format) await countSearch(q, type);
    const { corpus } = site;
    // A search for one whole word is about that word, and the word has a page of its own.
    const known = type === 'exact_search' && isKannada(q) && corpus.wordId(q) >= 0;
    const inflected = type === 'forms' ? await formSets(site, q, query) : null;
    /** The same search among other vachanakaras or letters. */
    const search = (narrow) => corpus.search(q, engineMode(type), { ...narrow, century: cent, sets: inflected?.sets });
    const found = search({ poet: whose, letter });
    const hits = corpus.byVachana(found);

    if (query.format === 'bib') return download(reply, 'vachanas-search.bib', 'text/plain', (await db.byIds(VACHANAS, hits.slice(0, 500).map((h) => h.id))).map((v) => bibtex(site, v)).join('\n'));

    const poetsHit = corpus.distribution(found);
    // The whole word is often a small part of its use: its inflected and compound forms are counted beside it.
    const anyPart = (narrow) => corpus.search(q, engineMode('like_search'), { century: cent, letter, ...narrow });
    const wider = type === 'exact_search' && found.hits.length ? anyPart({ poet: whose }) : null;
    const more = wider && wider.hits.length > found.hits.length ? corpus.byVachana(wider).length : 0;
    const chosen = poet.map((id) => corpus.poets.get(id)?.name ?? '').map((name) => (c.en ? latin(name) : name)).join(', ') || (c.women ? c.t('ವಚನಕಾರ್ತಿಯರು', 'Women vachanakaras') : '');
    // Figures stand out as they did on the old site; c.t words them for each literature.
    const totals = c.t(`ಒಟ್ಟು ${c.n(found.hits.length)} ಕಡೆ, ${c.n(poetsHit.poets.length)} ವಚನಕಾರರ ${c.n(hits.length)} ವಚನಗಳಲ್ಲಿ`, `${c.n(found.hits.length)} times in ${c.n(hits.length)} ${hits.length === 1 ? 'vachana' : 'vachanas'} by ${c.n(poetsHit.poets.length)} ${poetsHit.poets.length === 1 ? 'vachanakara' : 'vachanakaras'}`);
    const summary = html`<p class="count totals" role="status">${totals.split(/([\d,೦-೯]*[\d೦-೯])/).map((x, i) => (i % 2 ? html`<b>${x}</b>` : x))}${!isKannada(q) && found.hits.length ? html` <span class="quiet">${c.t('ಹೊಂದಿದ ಪದಗಳು:', 'Matched:')} ${[...new Set(found.matched)].slice(0, 5).map((i, k) => html`${k ? ', ' : ''}<span lang="kn">${corpus.words[i]}</span>`)}</span>` : ''}${more ? html` <a class="wider" href="${c.with({ search_type: 'like_search', page: null })}">${c.t(`ಪದದ ಯಾವುದೇ ಭಾಗದಲ್ಲಿ: ${c.n(wider.hits.length)} ಕಡೆ, ${c.n(more)} ವಚನಗಳು`, `Any part of a word: ${c.n(wider.hits.length)} times in ${c.n(more)} vachanas`)}</a>` : ''}${known && found.terms.length === 1 ? html` <a class="wider" href="${c.with({ search_type: 'forms', page: null })}">${c.t('ಪದದ ಎಲ್ಲ ರೂಪಗಳು', 'All forms of the word')}</a>` : ''}</p>`;
    const views = segmented(c.t('ನೋಟ', 'View'), [['list', 'ವಚನಗಳು', 'Vachanas'], ['kwic', 'ಸಂದರ್ಭ ಸೂಚಿ', 'Concordance'], ['spread', 'ಹರಡಿಕೆ', 'Spread'], ['near', 'ಜೊತೆಯ ಪದಗಳು', 'Nearby words']]
      .map(([v, kn, en]) => [c.t(kn, en), c.with({ view: v === 'list' ? null : v, page: null, sort: null, format: null }), v === view]));
    const link = new URLSearchParams({ q, m: type, ...(inflected && query.as && { as: query.as }), ...(inflected && query.skip && { skip: query.skip }) }).toString();
    let result;
    if (!found.hits.length) {
      const near = found.terms.length === 1 ? corpus.suggest(found.terms[0].replaceAll('*', '')) : [];
      result = empty(c.t(`"${c.u(q)}" ಸಿಗಲಿಲ್ಲ`, `No match for "${c.u(q)}"`),
        type === 'exact_search' ? c.t('ಪದದ ಯಾವುದೇ ಭಾಗ ಹೊಂದುವಂತೆ ಹುಡುಕಿ ನೋಡಿ, ಅಥವಾ ಬೇರೆ ಕಾಗುಣಿತ ಬಳಸಿ.', 'Try matching any part of a word, or another spelling.') : c.t('ಚಿಕ್ಕ ಪದ ಅಥವಾ ಬೇರೆ ಕಾಗುಣಿತ ಬಳಸಿ ನೋಡಿ.', 'Try a shorter word or another spelling.'),
        html`${near.length ? html`<p>${c.t('ಹತ್ತಿರದ ಪದಗಳು:', 'Close words:')} ${near.map((w) => html`<a class="chip" lang="kn" href="${c.with({ vachana: w, page: null })}">${w}</a> `)}</p>` : ''}${type === 'exact_search' ? html`<p><a class="button" href="${c.with({ search_type: 'like_search' })}">${c.t('ಯಾವುದೇ ಭಾಗದಲ್ಲಿ ಹುಡುಕು', 'Match any part of a word')}</a></p>` : ''}`);
    } else if (kwic) {
      const sort = ['left', 'right', 'poet'].includes(query.sort) ? query.sort : 'text';
      const lines = corpus.concordance(found, { sort, offset: (page - 1) * 50, limit: 50 });
      const text = new Map((await db.byIds('SELECT id, vachana FROM vachanas WHERE id', [...new Set(lines.map((l) => l.id))])).map((v) => [v.id, v]));
      const aligned = query.lines === 'aligned';
      result = html`<div class="actions">${segmented(c.t('ಜೋಡಣೆ', 'Sort'), [['text', 'ಪಠ್ಯದ ಕ್ರಮ', 'Text order'], ['left', 'ಎಡದ ಪದ', 'Word before'], ['right', 'ಬಲದ ಪದ', 'Word after'], ['poet', 'ವಚನಕಾರ', 'Vachanakara']].map(([v, kn, en]) => [c.t(kn, en), c.with({ sort: v === 'text' ? null : v, page: null }), v === sort]))}
        ${segmented(c.t('ಸಾಲುಗಳು', 'Lines'), [[c.t('ಪೂರ್ಣ ಸಾಲು', 'Whole lines'), c.with({ lines: null }), !aligned], [c.t('ಪದ ನಡುವೆ', 'Word in the middle'), c.with({ lines: 'aligned' }), aligned]])}</div>
        <div class="pane">${aligned ? html`<div class="scroll" tabindex="0" role="region" aria-label="${c.t('ಸಂದರ್ಭ ಸೂಚಿ', 'Concordance')}"><table class="kwic"><thead class="sr"><tr><th>${c.t('ಮೊದಲು', 'Before')}</th><th>${c.t('ಪದ', 'Word')}</th><th>${c.t('ನಂತರ', 'After')}</th><th>${c.t('ವಚನಕಾರ', 'Vachanakara')}</th></tr></thead>
        <tbody lang="kn">${lines.map((l) => lineRow(c, text.get(l.id), l, link))}</tbody></table></div>`
          : html`<div class="beside"><ol class="lines" lang="kn">${lines.map((l) => lineItem(c, text.get(l.id), l, link))}</ol><aside class="reading" hidden></aside></div>`}${pager(c, page, found.hits.length, 50)}</div>`;
    } else if (view === 'spread') {
      const { poets, centuries, dated } = poetsHit;
      const byRate = query.sort === 'rate';
      const shown = (byRate ? poets.filter((p) => corpus.poets.get(p.id).tokens >= 1000).sort((a, b) => b.rate - a.rate) : poets).slice(0, 40);
      result = html`${segmented(c.t('ಅಳತೆ', 'Measure'), [[c.t('ಒಟ್ಟು ಬಳಕೆ', 'Total uses'), c.with({ sort: null }), !byRate], [c.t('೧೦,೦೦೦ ಪದಗಳಿಗೆ', 'Per 10,000 words'), c.with({ sort: 'rate' }), byRate]])}
        <div class="pane stack">${bars(c.t('ವಚನಕಾರರ ಪ್ರಕಾರ', 'By vachanakara'), [c.t('ವಚನಕಾರ', 'Vachanakara'), c.t('ಪಟ್ಟಿ', 'Bar'), c.t('ಸಂಖ್ಯೆ', 'Number')], shown.map((p) => ({ label: p.name, href: c.with({ vachanakaara: p.id, view: null, sort: null, page: null }), value: byRate ? p.rate : p.count, text: byRate ? c.d(p.rate) : c.n(p.count), note: c.t(`${c.n(p.count)} ಬಾರಿ, ${c.n(p.docs)} ವಚನಗಳಲ್ಲಿ, ೧೦,೦೦೦ ಪದಗಳಿಗೆ ${c.d(p.rate)}`, `${c.n(p.count)} times in ${c.n(p.docs)} vachanas, ${c.d(p.rate)} per 10,000 words`) })), 'kn')}
        ${byRate ? html`<p class="quiet">${c.t('೧,೦೦೦ ಪದಗಳಿಗಿಂತ ಕಡಿಮೆ ಪಠ್ಯವಿರುವ ವಚನಕಾರರನ್ನು ಸೇರಿಸಿಲ್ಲ.', 'Vachanakaras with fewer than 1,000 words of text are left out.')}</p>` : ''}
        ${bars(c.t('ಶತಮಾನದ ಪ್ರಕಾರ, ೧೦,೦೦೦ ಪದಗಳಿಗೆ', 'By century, per 10,000 words'), [c.t('ಶತಮಾನ', 'Century'), c.t('ಪಟ್ಟಿ', 'Bar'), c.t('ದರ', 'Rate')], centuries.filter((x) => x.tokens >= 1000).map((x) => ({ label: c.t(`${c.n(x.century)}ನೇ ಶತಮಾನ`, `${x.century}th century`), value: x.rate, text: c.d(x.rate), note: c.t(`${c.n(x.tokens)} ಪದಗಳಲ್ಲಿ ${c.n(x.count)} ಬಾರಿ`, `${c.n(x.count)} times in ${c.n(x.tokens)} words`) })))}
        <p class="quiet">${c.t(`${c.n(found.hits.length)} ಬಳಕೆಗಳಲ್ಲಿ ${c.n(dated)} ಮಾತ್ರ ಕಾಲ ದಾಖಲಾದ ವಚನಕಾರರವು. ಹಾಗಾಗಿ ಶತಮಾನದ ಹೋಲಿಕೆ ಸೂಚಕ ಮಾತ್ರ.`, `Only ${c.n(dated)} of these ${c.n(found.hits.length)} uses come from vachanakaras with a recorded date, so read the comparison by century as a hint, not as evidence.`)}</p></div>`;
    } else if (view === 'near') {
      const span = [2, 4, 8].includes(Number(query.span)) ? Number(query.span) : 4;
      const sort = ['count', 'mi', 'll'].includes(query.sort) ? query.sort : 'logDice';
      const rows = corpus.collocates(found, { left: span, right: span, sort, min: found.hits.length < 40 ? 2 : 3 });
      const max = Math.max(...rows.map((r) => r.count), 1);
      const head = (key, text, title) => html`<th scope="col"${sort === key ? html` aria-sort="descending"` : ''}><a href="${c.with({ sort: key === 'logDice' ? null : key })}" title="${title}">${text}</a></th>`;
      result = html`${segmented(c.t('ವ್ಯಾಪ್ತಿ', 'Distance'), [2, 4, 8].map((s) => [c.t(`${c.n(s)} ಪದಗಳೊಳಗೆ`, `Within ${s} words`), c.with({ span: s === 4 ? null : s }), s === span]))}
        ${rows.length ? html`<div class="pane"><div class="scroll"><table class="data"><thead><tr><th scope="col">${c.t('ಪದ', 'Word')}</th>${head('count', c.t('ಜೊತೆಯಾಗಿ', 'Together'), c.t('ಎಷ್ಟು ಬಾರಿ ಹತ್ತಿರ ಬಂದಿದೆ', 'How often it occurs nearby'))}<th scope="col">${c.t('ಮೊದಲು / ನಂತರ', 'Before / after')}</th><th scope="col">${c.t('ಒಟ್ಟು ಬಳಕೆ', 'All uses')}</th>${head('logDice', 'logDice', c.t('ಸಂಬಂಧದ ಬಲ, ಗರಿಷ್ಠ ೧೪', 'Strength of the link, at most 14'))}${head('mi', 'MI', c.t('ಆಕಸ್ಮಿಕಕ್ಕಿಂತ ಎಷ್ಟು ಹೆಚ್ಚು', 'How far above chance'))}${head('ll', 'G²', c.t('ಸಾಂಖ್ಯಿಕ ಖಚಿತತೆ', 'Statistical confidence'))}</tr></thead><tbody>
        ${rows.map((r) => html`<tr><th scope="row" lang="kn"><a href="${c.href(wordPath(r.word))}">${r.word}</a></th><td class="num"><span class="track"><i style="width:${((r.count / max) * 100).toFixed(0)}%"></i></span>${c.n(r.count)}</td><td class="num">${c.n(r.left)} / ${c.n(r.right)}</td><td class="num">${c.n(r.freq)}</td><td class="num">${c.d(r.logDice)}</td><td class="num">${c.d(r.mi)}</td><td class="num">${c.d(r.ll)}</td></tr>`)}</tbody></table></div></div>` : empty(c.t('ಸಾಕಷ್ಟು ಬಳಕೆ ಇಲ್ಲ', 'Not enough uses'), c.t('ಜೊತೆಯ ಪದಗಳನ್ನು ಲೆಕ್ಕ ಹಾಕಲು ಹೆಚ್ಚು ಬಳಕೆಯ ಪದ ಆರಿಸಿ.', 'Choose a more frequent word to see its neighbours.'))}`;
    } else {
      const shown = hits.slice((page - 1) * PER_PAGE, page * PER_PAGE);
      const rows = await db.byIds(VACHANAS, shown.map((h) => h.id));
      const by = new Map(shown.map((h) => [h.id, h]));
      // The index beside the results: where the word is found, by poet and by first letter. Each entry narrows the search.
      const byLetter = tally(letter ? corpus.byVachana(search({ poet: whose })) : hits, 'letter');
      // Everyone stays in the list when some are chosen, so that a reader can go from one to the next. The chosen stand first, together.
      const { poets } = poet.length ? corpus.distribution(search({ poet: c.women, letter })) : poetsHit;
      const most = Math.max(...poets.map((p) => p.docs));
      const wide = more ? new Map(corpus.distribution(poet.length ? anyPart({ poet: c.women }) : wider).poets.map((p) => [p.id, p.docs])) : null;
      const on = (id) => (id ? poet.includes(id) : !poet.length);
      const row = (id, name, docs, uses) => html`<tr${on(id) ? html` class="on"` : ''}><th scope="row"><a href="${c.with({ vachanakaara: id, page: null })}"${on(id) ? html` aria-current="true"` : ''}${id ? html` lang="kn"` : ''}>${name}</a>${id ? html`<span class="track"><i style="width:${((docs / most) * 100).toFixed(1)}%"></i></span>` : ''}</th><td class="num">${c.n(docs)}</td><td class="num">${c.n(uses)}</td>${wide ? html`<td class="num"><a class="wider" href="${c.with({ vachanakaara: id, search_type: 'like_search', page: null })}">${c.n(id ? wide.get(id) : [...wide.values()].reduce((n, x) => n + x, 0))}</a></td>` : ''}</tr>`;
      const sum = (key) => poets.reduce((n, p) => n + p[key], 0);
      result = html`<div class="concord"><aside class="concord-index">
        <div class="scroll" tabindex="0" role="region" aria-label="${c.t('ವಚನಕಾರರು', 'Vachanakaras')}"><table class="poets${wide ? ' poets-wide' : ''}"><thead><tr><th scope="col">${c.t('ವಚನಕಾರರು', 'Vachanakaras')}</th><th scope="col">${c.t('ವಚನಗಳು', 'Vachanas')}</th><th scope="col">${c.t('ಬಳಕೆ', 'Uses')}</th>${wide ? html`<th scope="col" title="${c.t('ಪದದ ಭಾಗವಾಗಿ ಬರುವ ವಚನಗಳೂ ಸೇರಿ', 'Vachanas, counting longer words that contain it')}">${c.t('ಯಾವುದೇ ಭಾಗ', 'Any part')}</th>` : ''}</tr></thead>
        <tbody>${row(null, c.women ? c.t('ಎಲ್ಲ ವಚನಕಾರ್ತಿಯರು', 'All women') : c.t('ಎಲ್ಲರೂ', 'Everyone'), sum('docs'), sum('count'))}${poets.sort((x, y) => (poet.length > 1 ? on(y.id) - on(x.id) : 0) || y.docs - x.docs || y.count - x.count).map((p) => row(p.id, p.name, p.docs, p.count))}</tbody></table></div>
        <section><h2>${c.t('ವಚನದ ಮೊದಲ ಅಕ್ಷರ', 'Vachana begins with')}</h2>${letters(c, letter, (l) => c.with({ start_letter: l === letter ? null : l, page: null }), byLetter)}</section></aside>
        <div>${letter ? html`<h2>${c.t(`"${c.u(letter)}" ಅಕ್ಷರದಿಂದ ಆರಂಭವಾಗುವ ವಚನಗಳು`, `Vachanas beginning with ${c.u(letter)}`)}</h2>` : ''}<ul class="verses">${rows.map((v) => vachanaItem(c, v, { at: by.get(v.id).at, length: found.length, count: by.get(v.id).count, query: link }))}</ul>${pager(c, page, hits.length, PER_PAGE)}</div></div>`;
    }
    return reply.page(layout(c, {
      title: c.t(`"${c.u(q)}" ಪದವಿರುವ ವಚನಗಳು`, `Vachanas with ${c.u(q)}`), active: kwic ? '/research' : '/vachanas', ...(known && !whose.length && !letter && !cent && view === 'list' ? { canonical: wordPath(wordKey(q)) } : { noindex: true }), wide: found.hits.length > 0,
      ...(found.hits.length ? { description: `${chosen ? `${chosen}: ` : ''}${totals}`,
        share: { t: q, s: chosen || c.t(...{ list: ['ವಚನಗಳಲ್ಲಿ ಬಳಕೆ', 'Use in the vachanas'], kwic: ['ಸಂದರ್ಭ ಸೂಚಿ', 'Concordance'], spread: ['ವಚನಕಾರರಲ್ಲಿ ಹರಡಿಕೆ', 'Spread among the vachanakaras'], near: ['ಜೊತೆಯ ಪದಗಳು', 'Nearby words'] }[view]),
          f: shareUses(c, found.hits.length, hits.length, poetsHit.poets.length), r: view === 'near' ? shareRows(c, corpus.collocates(found, { limit: 3, min: found.hits.length < 40 ? 2 : 3 }), 3, false) : poetsHit.poets.length > 1 ? shareRows(c, poetsHit.poets, 3) : [] } } : {}),
      body: html`<h1 class="sr">${c.t('ಹುಡುಕಾಟದ ಫಲಿತಾಂಶ', 'Search results')}</h1>${form}
      <div class="results-head">${summary}${found.hits.length ? html`<span class="actions">${views}<a class="button button-plain" href="${c.with({ format: 'bib', page: null })}" download>${icon('download')}BibTeX</a>${shareButton(c)}</span>` : ''}</div>
      ${inflected ? formsPanel(c, inflected.asked) : ''}${result}
      ${found.hits.length && found.terms.length === 1 && isKannada(q) && corpus.wordId(q) >= 0 && view === 'list' && page === 1 ? html`<p><a href="${c.href(wordPath(wordKey(q)))}">${c.t(`"${c.u(q)}" ಪದದ ಪೂರ್ಣ ವಿವರ`, `Full profile of ${c.u(q)}`)}</a></p>` : ''}`,
    }));
  });

  async function countSearch(q, type) {
    const col = type === 'exact_search' ? 'exact_search_count' : 'like_search_count';
    const row = await db.get('SELECT id FROM word_lists WHERE name = ?', q);
    if (row) await db.run(`UPDATE word_lists SET ${col} = ${col} + 1, updated_at = ? WHERE id = ?`, now(), row.id);
    else await db.insert('word_lists', { name: q, [col]: 1 });
  }

  // Addresses from the old site.
  app.get('/vachanas/vachana_concord', (req, reply) => reply.redirect(req.c.with({ view: req.query.vachana ? 'kwic' : null }, '/vachanas'), 301));
  app.get('/vachanas/search_vachana', (req, reply) => reply.redirect(req.c.href(`/vachanas?search_type=all&vachana=${encodeURIComponent(req.query.search ?? '')}`), 301));
  app.get('/vachanas/search_vachana_number', async (req, reply) => {
    const { c } = req;
    const number = parseInt(req.query.vachana_number, 10) || 0;
    const rows = await db.all(`${VACHANAS} > 0 AND v.vachanaid = ? ORDER BY v.id LIMIT 300`, number);
    return reply.page(layout(c, { title: c.t(`ವಚನ ಸಂಖ್ಯೆ ${c.n(number)}`, `Vachana number ${number}`), active: '/vachanas', body: html`<h1>${c.t(`ವಚನ ಸಂಖ್ಯೆ ${c.n(number)}`, `Vachana number ${number}`)}</h1>
      <form class="searchform narrow"><label class="field"><span>${c.t('ವಚನ ಸಂಖ್ಯೆ', 'Vachana number')}</span><input type="number" name="vachana_number" min="1" value="${number || ''}"></label><button class="button">${c.t('ತೋರಿಸು', 'Show')}</button></form>
      <p class="quiet">${c.t('ಸಂಖ್ಯೆಗಳು ಪ್ರತಿ ಸಂಪುಟದಲ್ಲಿ ಮತ್ತೆ ಆರಂಭವಾಗುತ್ತವೆ, ಹಾಗಾಗಿ ಒಂದೇ ಸಂಖ್ಯೆಯ ಹಲವು ವಚನಗಳಿರಬಹುದು.', 'Numbers start again in each volume, so several vachanas can share one.')}</p>
      ${rows.length ? html`<ul class="verses">${rows.map((v) => vachanaItem(c, v))}</ul>` : empty(c.t('ಈ ಸಂಖ್ಯೆಯ ವಚನವಿಲ್ಲ', 'No vachana has this number'), c.t('ಬೇರೆ ಸಂಖ್ಯೆ ನೀಡಿ.', 'Try another number.'))}` }));
  });
  app.get('/vachanas/autocomplete', { preHandler: app.limit('suggest', 240, 60) }, async (req, reply) => {
    const q = squish(req.query.q ?? req.query.term).slice(0, 60);
    const found = q ? site.corpus.complete(q) : [];
    return reply.send(req.query.counts ? found.map((w) => ({ ...w, roman: romanize(w.word) })) : found.map((w) => w.word));
  });
  app.get('/vachanas/random', async (req, reply) => {
    const v = await db.get(`${VACHANAS} = ?`, site.corpus.random() ?? 0);
    reply.header('cache-control', 'no-store');
    reply.private = true;
    if (!v) return reply.go('/vachanas');
    return req.query.part ? reply.page(todayCard(req.c, v)) : reply.go(vachanaPath(v), 302);
  });

  const idList = (q) => [q.ids ?? q['ids[]'] ?? []].flat().flatMap((s) => String(s).split(',')).map(Number).filter(Number.isInteger).slice(0, 500);
  app.get('/vachanas/saved', async (req, reply) => {
    const { c } = req;
    const ids = idList(req.query);
    if (ids.length) return reply.page(html`${(await db.byIds(VACHANAS, ids)).map((v) => vachanaItem(c, v))}`);
    return reply.page(layout(c, { title: c.t('ಉಳಿಸಿದ ವಚನಗಳು', 'Saved vachanas'), active: 'saved', noindex: true, body: html`<h1>${c.t('ಉಳಿಸಿದ ವಚನಗಳು', 'Saved vachanas')}</h1>
      <p class="lead">${c.t('ಇವು ಈ ಸಾಧನದಲ್ಲಿ ಮಾತ್ರ ಇರುತ್ತವೆ. ಬೇರೆಡೆ ಬಳಸಲು ಪಟ್ಟಿಯನ್ನು ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ.', 'These stay on this device. Download the list to use it elsewhere.')}</p>
      <div data-saved data-empty-title="${c.t('ಇನ್ನೂ ಏನೂ ಉಳಿಸಿಲ್ಲ', 'Nothing saved yet')}"><noscript>${c.t('ಉಳಿಸಿದ ವಚನಗಳನ್ನು ನೋಡಲು ಜಾವಾಸ್ಕ್ರಿಪ್ಟ್ ಬೇಕು.', 'Saved vachanas need JavaScript.')}</noscript></div>` }));
  });
  app.get('/vachanas/export_bibtex', async (req, reply) => download(reply, 'vachanas.bib', 'text/plain', (await db.byIds(VACHANAS, idList(req.query))).map((v) => bibtex(site, v)).join('\n')));

  // ---- What search engines read

  const person = (p) => ({ '@type': 'Person', name: p.name, alternateName: [...new Set([latin(p.name), romanize(p.name), p.ankitha_naama].filter((x) => x?.trim()))], url: site.url(vachanakaaraPath(p)) });
  /** The thing a page is about, and the way to it from the home page. */
  const linked = (c, trail, thing) => ({ '@context': 'https://schema.org', '@graph': [thing, { '@type': 'BreadcrumbList', itemListElement: [[c.name, '/'], ...trail].map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: site.config.siteUrl + c.href(path) })) }] });

  // ---- One vachana

  const find = (req) => db.get(`${VACHANAS.replace('SELECT', 'SELECT COALESCE(s.book_name, b.book_name) AS book_name, p.time_period, v.book_id, v.section, v.position, w.book_name AS work,').replace(' WHERE', ' LEFT JOIN reference_books b ON b.id = p.reference_book_id LEFT JOIN reference_books w ON w.id = v.book_id WHERE')} = ?`, parseInt(req.params.id, 10) || 0);

  app.get('/vachanas/:id', async (req, reply) => {
    const { c } = req;
    const [, id, ext] = req.params.id.match(/^([^.]*)(?:\.(\w+))?$/) ?? [];
    req.params.id = id;
    const v = await find(req);
    if ([...id].length === 1 && isKannada(id)) return reply.go(`/vachanas?start_letter=${encodeURIComponent(id)}`, 301);
    if (!v) return reply.callNotFound();
    if (ext) return reply.go(vachanaPath(v), 301); // JSON and TEI files are no longer given out
    if (`/vachanas/${req.params.id}` !== vachanaPath(v)) return reply.go(vachanaPath(v) + (req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : ''), 301);
    const text = verse(v.vachana);
    const q = squish(req.query.q).slice(0, 200);
    let marked = [text];
    if (q) {
      const f = site.corpus.search(q, engineMode(req.query.m), { poet: v.vachanakaara_id, sets: req.query.m === 'forms' ? (await formSets(site, q, req.query)).sets : undefined });
      const hit = site.corpus.byVachana(f).find((h) => h.id === v.id);
      if (hit) marked = mark(text, hit.at, f.length);
    }
    // Opened over a list, without leaving it.
    if (req.query.part) return reply.page(html`<header class="reader-head"><h2><a href="${c.href(vachanakaaraPath({ id: v.vachanakaara_id, name: v.poet }))}">${v.poet}</a></h2><p class="quiet">${v.vachanaid ? `${c.t('ವಚನದ ಸಂಖ್ಯೆ', 'Vachana number')}: ${c.n(v.vachanaid)}` : ''}${v.book_name ? html` <span lang="kn">${v.book_name}</span>` : ''}</p></header>
      <div class="verse verse-main" lang="kn" data-verse data-url="${site.url(vachanaPath(v))}" data-poet="${v.poet}">${marked}</div>
      ${v.meaning?.trim() ? html`<p>${v.meaning}</p>` : ''}${sourceNote(c, v)}
      <div class="actions"><a class="button" href="${c.href(vachanaPath(v))}${q ? `?${new URLSearchParams({ q, m: req.query.m ?? '' })}` : ''}">${c.t('ಅಧ್ಯಯನ ಮಾಡಿ', 'Study')}</a>${verseTools(c, v, { script: true })}</div>
      <p><a class="backlink" rel="nofollow" href="${c.href(`${vachanaPath(v)}/suggest`)}">${icon('edit')}&nbsp;${c.t('ತಪ್ಪು ಕಂಡಿತೇ? ತಿದ್ದುಪಡಿ ಸೂಚಿಸಿ', 'Found a mistake? Suggest a correction')}</a></p>`);
    // Inside a longer work the neighbours follow its order, otherwise the author's texts.
    const near = (cmp, order) => (v.book_id && v.position !== null
      ? db.get(`${VACHANAS} > 0 AND v.book_id = ? AND v.position ${cmp} ? ORDER BY v.position ${order} LIMIT 1`, v.book_id, v.position)
      : db.get(`${VACHANAS} ${cmp} ? AND v.vachanakaara_id = ? AND v.vachana > '' ORDER BY v.id ${order} LIMIT 1`, v.id, v.vachanakaara_id));
    const prev = await near('<', 'DESC');
    const next = await near('>', 'ASC');
    const credits = await creditsFor(db, v.id);
    const related = await db.byIds(VACHANAS, site.corpus.related(v.id, 5).map((r) => r.id));
    const words = [...new Set([...tokens(text)].map((w) => wordKey(w.text)))];
    const title = shorten(firstLine(text), 60).replace(/[\s.,;:|।॥]+$/, '');
    return reply.page(layout(c, {
      // Each page can be found by its opening words and its author, in Kannada and in Latin letters.
      title: c.t(`${c.u(shorten(title, 45))}: ${c.u(v.poet)} ವಚನ`, `${c.u(shorten(latin(title), 45))}: vachana by ${c.u(latin(v.poet))}`),
      description: shorten(c.t(`${c.u(v.poet)} (${c.u(latin(v.poet))}) ಅವರ ವಚನ: ${c.u(squish(text))}`, `A vachana by ${c.u(latin(v.poet))} (${c.u(v.poet)}) in Kannada, with word meanings: ${c.u(latin(squish(text)))}`), 160),
      active: '/vachanas', canonical: vachanaPath(v), share: shareVerse(c, v),
      data: linked(c, [[c.t('ವಚನಕಾರರು', 'Vachanakaras'), '/vachanakaaras'], [c.en ? latin(v.poet) : v.poet, vachanakaaraPath({ id: v.vachanakaara_id, name: v.poet })], [title, vachanaPath(v)]],
        { '@type': 'CreativeWork', name: title, alternateName: latin(title), text, inLanguage: 'kn', genre: site.t('Vachana'), url: site.url(vachanaPath(v)), isPartOf: { '@type': 'Collection', name: site.literature.name[0], alternateName: site.literature.name[1], url: site.config.siteUrl }, author: person({ id: v.vachanakaara_id, name: v.poet, ankitha_naama: v.ankitha_naama }) }),
      body: html`<article class="reader" data-vachana="${v.id}" data-signed="${c.user ? 1 : ''}">
        <header class="reader-head">${v.work ? html`<p><a class="backlink" href="${c.href(`/reference_books/${v.book_id}`)}">${v.work}${v.section ? `, ${v.section}` : ''}</a></p>` : ''}<h1>${title}</h1><p><a href="${c.href(vachanakaaraPath({ id: v.vachanakaara_id, name: v.poet }))}">${v.poet}</a>${v.vachanaid ? html`<span class="quiet"> ${c.t('ವಚನ', 'Vachana')} ${c.n(v.vachanaid)}</span>` : ''}</p></header>
        <div class="reader-tools">${scriptMenu(c, 'script', [SCRIPTS[0], ['both', c.t('ಕನ್ನಡ ಮತ್ತು ISO 15919', 'Kannada and ISO 15919'), c.locale], ...SCRIPTS.slice(1)])}
          <span class="tool-row"><button type="button" class="round" data-size="-1" hidden>ಅ−<span class="sr"> ${c.t('ಚಿಕ್ಕ ಅಕ್ಷರ', 'Smaller text')}</span></button><button type="button" class="round" data-size="1" hidden>ಅ+<span class="sr"> ${c.t('ದೊಡ್ಡ ಅಕ್ಷರ', 'Larger text')}</span></button></span></div>
        <div class="verse verse-main" id="verse" lang="kn">${marked}</div>
        <p class="hint quiet" data-hint hidden>${c.t('ಅರ್ಥ ಮತ್ತು ಬಳಕೆ ನೋಡಲು ಪದವನ್ನು ಒತ್ತಿ. ಟಿಪ್ಪಣಿ ಬರೆಯಲು ಸಾಲನ್ನು ಆಯ್ಕೆ ಮಾಡಿ.', 'Press a word for its meaning and use. Select a passage to write a note.')}</p>
        <div class="actions">${verseTools(c, v, { suggest: true })}${c.isAdmin ? html`<a class="button button-plain" href="${c.href(`/admin/vachanas/${v.id}/edit`)}">${icon('edit')}${c.t('ತಿದ್ದು', 'Edit')}</a>` : ''}</div>
        ${v.meaning?.trim() ? html`<section><h2>${c.t('ಅರ್ಥ', 'Meaning')}</h2><p>${v.meaning}</p></section>` : ''}
        ${sourceNote(c, v)}
        ${credits.length ? html`<p class="quiet">${c.t('ತಿದ್ದುಪಡಿ ಸೂಚಿಸಿದವರು:', 'Corrections suggested by:')} ${credits.map(byline).join('; ')}</p>` : ''}
      </article>
      <section id="notes" data-notes><h2>${c.t('ಟಿಪ್ಪಣಿಗಳು', 'Notes')}</h2><div data-notes-list><p class="quiet">${c.t('ಟಿಪ್ಪಣಿ ಬರೆಯಲು ವಚನದ ಭಾಗವನ್ನು ಆಯ್ಕೆ ಮಾಡಿ.', 'Select part of the vachana to write a note.')} ${c.user ? '' : html`<a href="${c.href(`/login?next=${encodeURIComponent(vachanaPath(v))}`)}">${c.t('ಪ್ರವೇಶಿಸಿ', 'Sign in')}</a>`}</p></div></section>
      <details class="disclosure"><summary>${c.t('ಇಂಗ್ಲಿಷ್ ಅಕ್ಷರಗಳಲ್ಲಿ', 'In Latin letters')}</summary><p class="verse" lang="kn-Latn">${latin(text)}</p></details>
      <details class="disclosure"><summary>${c.t(`ಈ ವಚನದ ಪದಗಳು (${c.n(words.length)})`, `Words in this vachana (${words.length})`)}</summary><p class="wordlist" lang="kn">${words.map((w) => html`<a href="${c.href(wordPath(w))}">${w}</a> `)}</p></details>
      ${related.length ? html`<details class="disclosure"><summary>${c.t('ಹೋಲುವ ವಚನಗಳು', 'Similar vachanas')}</summary><p class="quiet">${c.t('ಒಂದೇ ರೀತಿಯ ಅಪರೂಪದ ಪದಗಳನ್ನು ಬಳಸುವ ವಚನಗಳು.', 'Vachanas that share uncommon words with this one.')}</p><ul class="verses">${related.map((r) => vachanaItem(c, r))}</ul></details>` : ''}
      <nav class="turn" aria-label="${c.t('ಇದೇ ವಚನಕಾರರ ಇತರ ವಚನಗಳು', 'More by this vachanakara')}">${prev ? html`<a rel="prev" href="${c.href(vachanaPath(prev))}">${icon('back')}<span><small>${c.t('ಹಿಂದಿನದು', 'Previous')}</small><span lang="kn">${shorten(firstLine(prev.vachana), 34)}</span></span></a>` : html`<span></span>`}${next ? html`<a rel="next" href="${c.href(vachanaPath(next))}"><span><small>${c.t('ಮುಂದಿನದು', 'Next')}</small><span lang="kn">${shorten(firstLine(next.vachana), 34)}</span></span>${icon('chevron')}</a>` : ''}</nav>
      <p><a class="backlink" rel="nofollow" href="${c.href(`${vachanaPath(v)}/suggest`)}">${icon('edit')}&nbsp;${c.t('ತಪ್ಪು ಕಂಡಿತೇ? ತಿದ್ದುಪಡಿ ಸೂಚಿಸಿ', 'Found a mistake? Suggest a correction')}</a></p>`,
    }));
  });

  app.get('/vachanas/:id/cite', async (req, reply) => {
    const { c } = req;
    const v = await find(req);
    if (!v) return reply.callNotFound();
    if (req.query.format === 'text' || /text\/plain/.test(req.headers.accept ?? '')) { reply.private = true; return reply.type('text/plain; charset=utf-8').send(bibtex(site, v)); }
    const heading = c.t('ಈ ವಚನವನ್ನು ಉಲ್ಲೇಖಿಸಿ', 'Cite this vachana');
    const styles = html`${citations(site, v).map(([name, text]) => html`<section class="cite"><h2>${name}</h2><pre tabindex="0">${text}</pre><button type="button" class="button button-plain" data-copy hidden>${c.t('ನಕಲಿಸು', 'Copy')}</button></section>`)}
      <p><a class="button button-plain" href="${c.href(`${vachanaPath(v)}/cite?format=text`)}" download="vachana-${v.id}.bib">${icon('download')}${c.t('BibTeX ಕಡತ', 'BibTeX file')}</a></p>`;
    // Opened over the page that is being read.
    if (req.query.part) return reply.page(html`<h2>${heading}</h2>${styles}`);
    return reply.page(layout(c, { title: c.t('ಉಲ್ಲೇಖ', 'Citation'), canonical: vachanaPath(v), share: shareVerse(c, v), active: '/vachanas', body: html`<p><a class="backlink" href="${c.href(vachanaPath(v))}">${icon('back')}${shorten(firstLine(v.vachana), 40)}</a></p><h1>${heading}</h1>${styles}` }));
  });

  // Addresses of the form /poems/12/some-words, used by the older Sanchaya sites.
  app.get('/vachanas/:id/:slug', (req, reply) => reply.go(`/vachanas/${encodeURIComponent(req.params.id)}`, 301));

  // ---- Vachanakaras

  app.get('/vachanakaaras', { preHandler: async (req, reply) => (req.query.q && isWay(req.query.search_type) ? app.limit('search', 60, 60)(req, reply) : undefined) }, async (req, reply) => {
    const { c, query } = req;
    const q = squish(query.vachanakaara_name ?? query.q).slice(0, 80);
    const letter = String(query.start_letter ?? '').slice(0, 2);
    // The box looks for a person, or for a word: then the list shows who uses it.
    const type = isWay(query.search_type) ? query.search_type : 'name';
    const word = type !== 'name' && q;
    const sort = ['name', 'count', 'period'].includes(query.sort) ? query.sort : word ? 'count' : 'name';
    let poets = [...site.corpus.poets.values()].map((p) => ({ ...p, name: p.name ?? '' }));
    if (word) {
      const { corpus } = site;
      const found = corpus.search(q, engineMode(type), { sets: type === 'forms' ? (await formSets(site, q)).sets : undefined });
      const uses = new Map(corpus.distribution(found).poets.map((p) => [p.id, p]));
      poets = poets.filter((p) => uses.has(p.id)).map((p) => ({ ...p, docs: uses.get(p.id).docs, uses: uses.get(p.id).count }));
    } else if (q) {
      const key = wordKey(q);
      const soft = fold(q);
      poets = poets.filter((p) => wordKey(p.name).includes(key) || wordKey(p.ankitha_naama).includes(key) || (!isKannada(q) && (fold(p.name).includes(soft) || fold(p.ankitha_naama ?? '').includes(soft))));
    }
    if (c.women) poets = poets.filter((p) => c.women.includes(p.id));
    const byLetter = tally(poets.map((p) => p.name.trim()), 0);
    if (letter) poets = poets.filter((p) => p.name.trim().startsWith(letter));
    poets.sort((a, b) => (sort === 'count' ? b.docs - a.docs : sort === 'period' ? (a.century ?? 99) - (b.century ?? 99) : 0) || (a.name < b.name ? -1 : 1));
    const groups = new Map();
    for (const p of poets) {
      const g = sort === 'count' || q ? '' : sort === 'period' ? (p.century ? c.t(`${c.n(p.century)}ನೇ ಶತಮಾನ`, `${p.century}th century`) : c.t('ಕಾಲ ದಾಖಲಾಗಿಲ್ಲ', 'No recorded date')) : [...p.name.trim()][0] ?? '';
      groups.set(g, [...(groups.get(g) ?? []), p]);
    }
    const to = (p) => c.href(word ? `/vachanas?${new URLSearchParams({ vachana: q, search_type: type, vachanakaara: p.id })}` : vachanakaaraPath(p));
    const count = word ? c.t(`"${c.u(q)}" ಬಳಸಿದ ${c.n(poets.length)} ವಚನಕಾರರು`, `${c.n(poets.length)} ${poets.length === 1 ? 'vachanakara uses' : 'vachanakaras use'} "${c.u(q)}"`) : c.t(`${c.n(poets.length)} ವಚನಕಾರರು`, `${c.n(poets.length)} vachanakaras`);
    const nobody = empty(c.t('ಯಾರೂ ಸಿಗಲಿಲ್ಲ', 'No one matches'), word ? c.t('ಪದದ ಒಂದು ಭಾಗ ಮಾತ್ರ ಬರೆದು ನೋಡಿ.', 'Try only part of the word.') : c.t('ಹೆಸರಿನ ಒಂದು ಭಾಗ ಮಾತ್ರ ಬರೆದು ನೋಡಿ.', 'Try only part of the name.'),
      q && !word && html`<a class="button button-plain" rel="nofollow" href="${c.with({ search_type: 'like_search', start_letter: null, sort: null })}">${c.t(`"${c.u(q)}" ಪದವನ್ನು ಯಾರು ಬಳಸಿದ್ದಾರೆ?`, `Who uses the word "${c.u(q)}"?`)}</a>`);
    return reply.page(layout(c, { title: c.t('ವಚನಕಾರರು ಮತ್ತು ಅವರ ವಚನಗಳು (Vachanakararu)', 'Vachanakaras (Vachanakararu) and their vachanas'), description: c.t(`${c.n(site.corpus.poets.size)} ವಚನಕಾರರ ಪಟ್ಟಿ: ಅಂಕಿತನಾಮ, ಕಾಲ, ಪರಿಚಯ ಮತ್ತು ವಚನಗಳು.`, `All ${c.n(site.corpus.poets.size)} vachanakaras of Kannada, with their signature names, dates and vachanas.`), active: '/vachanakaaras', wide: true, noindex: Boolean(word), body: html`<h1>${c.t('ವಚನಕಾರರು', 'Vachanakaras')}${ofWomen(c)}</h1>
      <form class="searchform">${searchField(c, { name: 'q', value: q, label: c.t('ಹೆಸರು, ಅಂಕಿತನಾಮ ಅಥವಾ ಪದ', 'A name, a signature name or a word'), suggest: false })}
      <div class="filters">${womenBox(c, true)}</div>${matchButtons(c, type, Boolean(q), true)}</form>
      ${byLetter.size ? indexed(c, c.t('ಹೆಸರಿನ ಮೊದಲ ಅಕ್ಷರ', 'Name begins with'), letters(c, letter, (l) => c.with({ start_letter: l === letter ? null : l }), byLetter), null,
        html`<div class="results-head"><p class="count" role="status">${count}</p>${segmented(c.t('ಜೋಡಣೆ', 'Sort'), [['name', c.t('ಹೆಸರು', 'Name')], ['count', c.t('ವಚನಗಳ ಸಂಖ್ಯೆ', 'Number of vachanas')], ['period', c.t('ಕಾಲ', 'Period')]].map(([v, text]) => [text, c.with({ sort: v }), v === sort]))}</div>
        ${poets.length ? html`<div class="poets-list">${[...groups].map(([g, list]) => html`<section>${g ? html`<h2 class="group-title">${g}</h2>` : ''}<ul class="group group-two">${list.map((p) => html`<li><a href="${to(p)}"><span lang="kn">${p.name}${p.ankitha_naama ? html`<small>${p.ankitha_naama}</small>` : ''}</span><span class="quiet">${word ? c.t(`${c.n(p.docs)} ವಚನ, ${c.n(p.uses)} ಬಾರಿ`, `${c.n(p.docs)} ${p.docs === 1 ? 'vachana' : 'vachanas'}, ${c.n(p.uses)} ${p.uses === 1 ? 'use' : 'uses'}`) : c.n(p.docs)}</span>${icon('chevron')}</a></li>`)}</ul></section>`)}</div>` : nobody}`) : nobody}` }));
  });
  // The old site offered its texts as CSV and ZIP files. Only administrators have them now.
  for (const p of ['/vachanas/download_vachana_csv', '/vachanakaaras/download_vachanakaara_csv', '/vachanakaaras/download_all_vachana_csv', '/word_lists/download_keyword_csv', '/word_lists/download_vachanakaara_keyword_csv']) {
    app.get(p, (req, reply) => reply.go(p.slice(0, p.lastIndexOf('/')), 301));
  }
  app.get('/vachanakaaras/search_vachanakaara_name', (req, reply) => reply.redirect(req.c.with({}, '/vachanakaaras'), 301));
  app.get('/vachanakaaras/:id/vachanas', (req, reply) => reply.go(`/vachanas?vachanakaara=${parseInt(req.params.id, 10) || 0}`, 301));
  app.get('/vachanakaaras/:id', async (req, reply) => {
    const { c } = req;
    const p = await db.get('SELECT p.*, b.book_name FROM vachanakaaras p LEFT JOIN reference_books b ON b.id = p.reference_book_id WHERE p.id = ?', parseInt(req.params.id, 10) || 0);
    if (!p) return reply.callNotFound();
    if (`/vachanakaaras/${req.params.id}` !== vachanakaaraPath(p)) return reply.go(vachanakaaraPath(p), 301);
    const { corpus } = site;
    const page = pageNumber(req.query);
    const byLetter = corpus.vachanaLetters(p.id);
    const letter = byLetter.has(req.query.letter) ? req.query.letter : '';
    const mine = `vachanakaara_id = ? AND vachana > ''${letter ? ' AND vachana_first_letter = ?' : ''}`;
    const args = [p.id, letter].filter(Boolean);
    const all = await db.value("SELECT COUNT(*) FROM vachanas WHERE vachanakaara_id = ? AND vachana > ''", p.id);
    const total = letter ? await db.value(`SELECT COUNT(*) FROM vachanas WHERE ${mine}`, ...args) : all;
    const rows = await db.all(`${VACHANAS} > 0 AND ${mine} ORDER BY v.vachanaid, v.id LIMIT ${PER_PAGE} OFFSET ?`, ...args, (page - 1) * PER_PAGE);
    const voc = corpus.vocabulary(p.id);
    const theses = page > 1 || letter ? 0 : (await db.all('SELECT topics FROM theses')).filter((t) => String(t.topics ?? '').split(',').some((x) => x.trim() === p.name.trim())).length;
    const facts = [['ಅಂಕಿತನಾಮ', 'Signature name', p.ankitha_naama], ['ಕಾಲ', 'Period', p.time_period], ['ಊರು', 'Birth place', p.birth_place], ['ತಂದೆ ತಾಯಿ', 'Parents', p.parents], ['ಸಂಗಾತಿ', 'Spouse', p.spouse], ['ಆಧಾರ ಗ್ರಂಥ', 'Source', p.book_name]].filter(([, , v]) => v?.trim());
    return reply.page(layout(c, { title: c.t(`${c.u(p.name)} (${c.u(latin(p.name))}) ವಚನಗಳು`, `${c.u(latin(p.name))} (${c.u(p.name)}) vachanas in Kannada`) + (page > 1 ? `, ${c.n(page)}` : ''),
      description: shorten(c.t(`${c.u(p.name)} (${c.u(latin(p.name))}) ಅವರ ${c.n(all)} ವಚನಗಳು${p.ankitha_naama?.trim() ? `. ಅಂಕಿತನಾಮ: ${c.u(p.ankitha_naama.trim())}` : ''}. ${c.u(squish(p.information))}`, `Read and search ${c.n(all)} vachanas by the vachanakara ${c.u(latin(p.name))} (${c.u(p.name)})${p.ankitha_naama?.trim() ? `, who signed as ${c.u(latin(p.ankitha_naama.trim()))}` : ''}.${p.time_period?.trim() ? ` Period: ${c.u(p.time_period.trim())}.` : ''}`), 160), active: '/vachanakaaras', wide: true, noindex: Boolean(letter), canonical: vachanakaaraPath(p) + (page > 1 ? `?page=${page}` : ''),
      share: { t: c.en ? latin(p.name) : p.name, s: [c.en ? p.name : latin(p.name), p.ankitha_naama?.trim() && c.t(`ಅಂಕಿತನಾಮ: ${c.u(p.ankitha_naama.trim())}`, `signed as ${c.u(latin(p.ankitha_naama.trim()))}`)].filter(Boolean).join(', '), f: [[c.n(all), c.t('ವಚನಗಳು', 'Vachanas')], ...(voc.tokens ? [[c.n(voc.tokens), c.t('ಪದಗಳು', 'Words')], [c.n(voc.types), c.t('ಬೇರೆ ಬೇರೆ ಪದರೂಪಗಳು', 'Different word forms')]] : [])] },
      data: linked(c, [[c.t('ವಚನಕಾರರು', 'Vachanakaras'), '/vachanakaaras'], [c.en ? latin(p.name) : p.name, vachanakaaraPath(p)]], { ...person(p), description: p.information?.trim() || undefined, birthPlace: p.birth_place?.trim() || undefined }),
      body: html`<header class="reader-head with-share">${c.en ? html`<h1>${latin(p.name)}</h1><p><span lang="kn">${p.name}</span> ${roman(p.name)}</p>` : html`<h1 lang="kn">${p.name}</h1><p>${latin(p.name)} ${roman(p.name)}</p>`}${shareButton(c)}${c.isAdmin ? html`<p><a class="button button-plain" href="${c.href(`/admin/vachanakaaras/${p.id}/edit`)}">${icon('edit')}${c.t('ತಿದ್ದು', 'Edit')}</a></p>` : ''}</header>
      ${page === 1 && !letter ? html`<div class="${p.information?.trim() ? 'about-poet' : ''}"><dl class="facts">${facts.map(([kn, en, v]) => html`<div><dt>${c.t(kn, en)}</dt><dd lang="kn">${v}</dd></div>`)}</dl>
      ${p.information?.trim() ? html`<div class="prose pane" lang="kn" tabindex="0" role="region" aria-label="${c.t('ಪರಿಚಯ', 'About')}">${unwrap(p.information).map((x) => html`<p>${x}</p>`)}</div>` : ''}</div>
      ${voc.tokens > 200 ? html`<details class="disclosure"><summary>${c.t('ಭಾಷೆ ಮತ್ತು ವಿಶಿಷ್ಟ ಪದಗಳು', 'Language and characteristic words')}</summary><p>${c.t(`${c.n(voc.docs)} ವಚನಗಳಲ್ಲಿ ${c.n(voc.tokens)} ಪದಗಳು. ಅವುಗಳಲ್ಲಿ ${c.n(voc.types)} ಬೇರೆ ಬೇರೆ ಪದರೂಪಗಳು. ವಚನವೊಂದರಲ್ಲಿ ಸರಾಸರಿ ${c.n(Math.round(voc.average))} ಪದಗಳು.`, `${c.n(voc.tokens)} words in ${c.n(voc.docs)} vachanas, with ${c.n(voc.types)} different word forms. A vachana has ${c.n(Math.round(voc.average))} words on average.`)}</p>
        <h2>${c.t('ಇತರರಿಗಿಂತ ಹೆಚ್ಚು ಬಳಸುವ ಪದಗಳು', 'Words used more than by others')}</h2><p class="chips" lang="kn">${corpus.keyness(p.id, null, 16).more.map((w) => html`<a class="chip" href="${c.href(`/vachanas?vachana=${encodeURIComponent(w.word)}&vachanakaara=${p.id}`)}">${w.word} <span class="quiet">${c.n(w.a)}</span></a> `)}</p>
        <p><a href="${c.href(`/research?vachanakaara=${p.id}`)}">${c.t('ಎಲ್ಲ ಪದಗಳು', 'All words')}</a>, <a href="${c.href(`/phrases?vachanakaara=${p.id}`)}">${c.t('ಮರುಕಳಿಸುವ ಪದಗುಚ್ಛಗಳು', 'repeated phrases')}</a>, <a href="${c.href(`/compare?a=${p.id}`)}">${c.t('ಇನ್ನೊಬ್ಬರೊಂದಿಗೆ ಹೋಲಿಸಿ', 'compare with another')}</a></p></details>` : ''}` : ''}
      ${theses ? html`<p><a href="${c.href(`/theses?topic=${encodeURIComponent(p.name.trim())}`)}">${c.t(`ಇವರ ಬಗ್ಗೆ ${c.n(theses)} ಸಂಶೋಧನ ಪ್ರಬಂಧಗಳು`, `${c.n(theses)} ${theses === 1 ? 'thesis' : 'theses'} on this vachanakara`)}</a></p>` : ''}
      <section id="vachanas"><div class="poet-search"><h2>${c.t(`${c.n(all)} ವಚನಗಳು`, `${c.n(all)} vachanas`)}</h2>
      <form action="${c.href('/vachanas')}"><input type="hidden" name="vachanakaara" value="${p.id}">${searchField(c, { label: c.t('ಇವರ ವಚನಗಳಲ್ಲಿ ಪದ', 'A word in these vachanas') })}${matchButtons(c, 'like_search', true)}</form></div>
      ${byIndex(c, letter, byLetter, letter ? all : null, html`<ul class="verses">${rows.map((v) => vachanaItem(c, v))}</ul>${pager(c, page, total, PER_PAGE)}`, (l) => `${c.with({ letter: l, page: null })}#vachanas`)}</section>${feedbackForm(c, 'Vachanakaara', p.id)}` }));
  });

  // ---- Feedback

  const feedbackForm = (c, type, id) => (site.config.preview ? '' : html`<details class="disclosure"><summary>${c.t('ತಪ್ಪು ಕಂಡಿತೇ? ತಿಳಿಸಿ', 'Found a mistake? Tell us')}</summary><form method="post" action="${c.href('/user_feedbacks')}" class="stack">
    <input type="hidden" name="feedbackable_type" value="${type}"><input type="hidden" name="feedbackable_id" value="${id}">
    <label class="hp" aria-hidden="true">Leave empty <input name="gotcha" tabindex="-1" autocomplete="off"></label>
    <label class="field"><span>${c.t('ಏನು ತಪ್ಪಾಗಿದೆ?', 'What is wrong?')}</span><textarea name="comment" required maxlength="4000" rows="3" data-ime></textarea></label>
    <div class="filters"><label class="field"><span>${c.t('ಹೆಸರು (ಬೇಕಿದ್ದರೆ)', 'Name (optional)')}</span><input name="name" maxlength="120" autocomplete="name"></label><label class="field"><span>${c.t('ಇಮೇಲ್ (ಬೇಕಿದ್ದರೆ)', 'Email (optional)')}</span><input type="email" name="email" maxlength="200" autocomplete="email"></label></div>
    <button class="button">${c.t('ಕಳುಹಿಸು', 'Send')}</button></form></details>`);
  app.post('/user_feedbacks', { preHandler: app.limit('feedback', 8, 600) }, async (req, reply) => {
    const b = { ...req.body };
    const table = { Vachana: 'vachanas', Vachanakaara: 'vachanakaaras' }[b.feedbackable_type];
    const row = table && await db.get(`SELECT * FROM ${table} WHERE id = ?`, Number(b.feedbackable_id) || 0);
    const comment = String(b.comment ?? '').trim().slice(0, 4000);
    const back = row ? (table === 'vachanas' ? vachanaPath(row) : vachanakaaraPath(row)) : '/';
    if (!row || !comment) return reply.flash(req.c.t('ಸಂದೇಶ ಖಾಲಿ ಇದೆ. ಏನು ತಪ್ಪಾಗಿದೆ ಎಂದು ಬರೆಯಿರಿ.', 'The message was empty. Please say what is wrong.'), 'error').go(back);
    if (!b.gotcha) {
      await db.insert('user_feedbacks', { feedbackable_id: row.id, feedbackable_type: b.feedbackable_type, user_id: req.c.user?.id ?? null, comment, name: squish(b.name).slice(0, 120) || null, email: squish(b.email).slice(0, 200) || null, ip_address: req.ip, user_agent: String(req.headers['user-agent'] ?? '').slice(0, 250) });
    }
    return reply.flash(req.c.t('ಧನ್ಯವಾದ. ನಿಮ್ಮ ಸಂದೇಶ ತಲುಪಿದೆ.', 'Thank you. Your message has reached us.')).go(back);
  });

  // ---- Glossary, books, about

  // The glossary answers questions. It never lists itself, so that it cannot be copied page by page.
  const GLOSSARY_SHOWN = 20;
  app.get('/glossaries', { preHandler: app.limit('meanings', MEANINGS_AN_HOUR, 3600) }, async (req, reply) => {
    const { c } = req;
    const q = squish(req.query.q ?? req.query.word).slice(0, 80);
    const all = await site.terms();
    const key = wordKey(q);
    const head = headKey(q);
    const soft = fold(q);
    const kannada = isKannada(q);
    // The general dictionaries spell differently, and quote so much that only their headwords are searched.
    const test = kannada ? (g) => (g.entry ? g.key.includes(head) : g.key.includes(key) || g.meanings.includes(q)) : (g) => g.fold.includes(soft);
    const hidden = (g) => Boolean(g.hidden || site.literature.dictionaries?.[g.source]?.hidden);
    const asked = (g) => (g.entry ? head : key);
    const rank = (g) => (kannada ? (g.key === asked(g)) * 2 + g.key.startsWith(asked(g)) : (g.fold === soft) * 2 + g.fold.startsWith(soft));
    // One letter would match thousands of words, so it finds only a word that is that letter.
    const letters = (key.match(/[\p{L}\p{N}]/gu) ?? []).length;
    const found = letters > 1 ? all.filter(test).sort((a, b) => rank(b) - rank(a) || hidden(a) - hidden(b)) : all.filter((g) => q && g.key === asked(g));
    const isExtra = (g) => Boolean(site.literature.dictionaries?.[g.source]?.extra);
    const main = found.filter((g) => !isExtra(g));
    const more = found.filter(isExtra);
    const [rows, moreRows] = await Promise.all([main, more].map((l) => site.meaningsOf(l.slice(0, GLOSSARY_SHOWN))));
    const first = rows[0] ?? moreRows[0];
    const numbers = rows.some((g) => g.page) ? await site.numbers() : null;
    const size = (list) => new Set(list.map((g) => (g.entry ? g.key : headKey(g.word)))).size;
    const used = (g) => site.corpus.freq[site.corpus.wordId(g.key)] ?? 0;
    const common = () => [...new Map(all.filter((g) => !g.entry).map((g) => [g.key, g])).values()].sort((a, b) => used(b) - used(a)).slice(0, 6).map((g) => g.word);
    const own = () => size(all.filter((g) => !isExtra(g)));
    const others = () => size(all) - own();
    const start = () => html`<p class="lead">${c.t(`${c.n(own())} ಪದಗಳ ಅರ್ಥ ಇಲ್ಲಿದೆ${others() ? `, ಇತರ ನಿಘಂಟುಗಳಿಂದ ಇನ್ನೂ ${c.n(others())} ಪದಗಳ ಅರ್ಥವಿದೆ` : ''}. ಪದವನ್ನು ಕನ್ನಡ ಅಥವಾ ಇಂಗ್ಲಿಷ್ ಅಕ್ಷರಗಳಲ್ಲಿ ಬರೆಯಿರಿ.`, `The meanings of ${c.n(own())} words${others() ? `, and of ${c.n(others())} more from other dictionaries` : ''}. Type a word in Kannada or Latin letters.`)}</p>
      <p>${c.t('ಆರಂಭಿಸಲು:', 'Start with:')} ${common().map((w) => html`<a class="chip" lang="kn" href="${c.href(`/glossaries?q=${encodeURIComponent(w)}`)}">${w}</a> `)}</p>`;
    const entry = (g) => html`<div><dt><a href="${c.href(`/vachanas?vachana=${encodeURIComponent(g.entry ? g.key : g.word)}`)}">${g.word}</a> ${roman(g.word)}</dt><dd>${hiddenLabel(c, g)}${g.page || g.entry ? termText(c, g.meanings, numbers) : g.meanings}${g.source ? html`<p class="quiet">${sourceLine(c, g)}</p>` : ''}</dd></div>`;
    const entries = (list) => html`<dl class="glossary pane" lang="kn">${list.map(entry)}</dl>`;
    const exact = (list) => list.some((g) => (kannada ? g.key === asked(g) : g.fold === soft));
    const list = () => html`<p class="count" role="status">${!main.length ? c.t('ಇದು ಇತರ ನಿಘಂಟುಗಳಲ್ಲಿ ಮಾತ್ರ ಸಿಕ್ಕಿದೆ.', 'Found only in other dictionaries.') : main.length > rows.length ? c.t(`${c.n(main.length)} ಪದಗಳಲ್ಲಿ ಮೊದಲ ${c.n(rows.length)}. ಇನ್ನಷ್ಟು ಅಕ್ಷರಗಳನ್ನು ಬರೆದರೆ ಪಟ್ಟಿ ಚಿಕ್ಕದಾಗುತ್ತದೆ.`, `The first ${rows.length} of ${c.n(main.length)} words. Type more letters to narrow them.`) : c.t(`${c.n(main.length)} ಪದಗಳು`, `${c.n(main.length)} ${main.length === 1 ? 'word' : 'words'}`)}</p>
      ${rows.length ? entries(rows) : ''}${more.length ? moreMeanings(c, more.length, !exact(rows.filter((g) => !hidden(g) && !onlyPoints(g.meanings))), html`${more.length > moreRows.length ? html`<p class="quiet">${c.t(`ಮೊದಲ ${c.n(moreRows.length)} ಮಾತ್ರ ಇಲ್ಲಿವೆ.`, `Only the first ${moreRows.length} are shown.`)}</p>` : ''}${entries(moreRows)}`) : ''}${kannada && !found.some((g) => g.key === asked(g)) ? html`<p>${c.t(`"${c.u(q)}" ಎಂಬ ಪದವೇ ಇಲ್ಲಿಲ್ಲ.`, `"${c.u(q)}" itself is not here.`)} ${askMeaning(c, q)}</p>` : ''}`;
    const none = () => empty(c.t('ಈ ಪದ ಪದಕೋಶದಲ್ಲಿಲ್ಲ', 'This word is not in the glossary'), c.t('ವಚನಗಳಲ್ಲಿ ಹುಡುಕಿ, ಸಂದರ್ಭದಿಂದ ಅರ್ಥ ತಿಳಿಯಬಹುದು.', 'Search the vachanas: the context may show its meaning.'), html`<p><a class="button" href="${c.href(`/vachanas?vachana=${encodeURIComponent(q)}`)}">${c.t('ವಚನಗಳಲ್ಲಿ ಹುಡುಕು', 'Search the vachanas')}</a></p><p>${askMeaning(c, q)}</p>`);
    return reply.page(layout(c, { title: c.t('ವಚನ ಪದಕೋಶ: ಪದಗಳ ಅರ್ಥ', 'Vachana glossary: meanings of words'), description: c.t('ವಚನ ಸಾಹಿತ್ಯದ ಪದಗಳ ಅರ್ಥವನ್ನು ಕನ್ನಡ ಅಥವಾ ಇಂಗ್ಲಿಷ್ ಅಕ್ಷರಗಳಲ್ಲಿ ಹುಡುಕಿ.', 'Look up what the words of the vachanas mean, in Kannada or Latin letters.'), noindex: Boolean(q), canonical: '/glossaries', active: '/glossaries', ...(first?.key === key ? { share: { t: first.word, s: shorten(squish(first.meanings), 200) }, description: `${first.word}: ${shorten(squish(first.meanings), 150)}` } : {}), body: html`<h1>${c.t('ಪದಕೋಶ', 'Glossary')}</h1>
      <form class="searchform" action="${c.href('/glossaries')}">${searchField(c, { name: 'q', value: q, label: c.t('ಪದ ಅಥವಾ ಅರ್ಥ', 'Word or meaning'), suggest: false })}</form>
      ${!q ? start() : found.length ? list() : none()}` }));
  });
  app.post('/glossaries/search', async (req, reply) => reply.go(`/glossaries?q=${encodeURIComponent(squish(req.body?.search ?? req.body?.q ?? req.body?.word))}`));
  // The old site numbered its words. Counting through the numbers would list them all.
  app.get('/glossaries/:id', async (req, reply) => reply.go('/glossaries', 301));

  const SHELF = 500; // books slide sideways, so nearly every list is one page
  let booksCache;
  if (site.literature.bookSearch) app.get('/books', { preHandler: app.limit('books', 30, 60) }, async (req, reply) => {
    const { c } = req;
    const q = squish(req.query.q ?? req.query.query).slice(0, 100);
    const page = pageNumber(req.query);
    // The site's own list, once it has one. The search at the Internet Archive stays beside it.
    const own = (await db.all('SELECT * FROM books WHERE COALESCE(hidden, 0) = 0')).map((b) => {
      const found = stores(b.buy_urls, site.config.amazonTag);
      return { ...b, stores: found.length && found[0].name !== 'Amazon' && site.config.amazonTag ? [amazonSearch(b, site.config.amazonTag), ...found] : found };
    }).sort((a, b) => (Number(a.published_year) || 9999) - (Number(b.published_year) || 9999) || a.id - b.id);
    const view = !own.length || req.query.from === 'archive' ? 'archive' : req.query.buy ? 'buy' : req.query.read ? 'read' : 'list';
    const tabs = own.length ? segmented(c.t('ಪುಸ್ತಕಗಳು', 'Books'), [[c.t('ಎಲ್ಲ ಪುಸ್ತಕಗಳು', 'All books'), c.href('/books'), view === 'list'], own.some((b) => b.read_url) && [c.t('ಉಚಿತವಾಗಿ ಓದಲು', 'Free to read'), `${c.href('/books')}?read=1`, view === 'read'], own.some((b) => b.stores.length) && [c.t('ಕೊಳ್ಳಲು', 'To buy'), `${c.href('/books')}?buy=1`, view === 'buy'], [c.t('ಇಂಟರ್ನೆಟ್ ಆರ್ಕೈವ್', 'Internet Archive'), `${c.href('/books')}?from=archive`, view === 'archive'], site.literature.theses && [c.t('ಪ್ರಬಂಧಗಳು', 'Theses'), c.href('/theses')]]) : '';
    const head = (kept) => html`<div class="shelf-head"><h1>${c.t('ವಚನ ಪುಸ್ತಕಗಳು', 'Books')}</h1>${tabs}<form class="searchform">${kept}${searchField(c, { name: 'q', value: q, label: c.t('ಪುಸ್ತಕ ಅಥವಾ ಲೇಖಕ', 'Title or author'), suggest: false })}</form></div>`;
    if (view !== 'archive') {
      const chosen = Object.fromEntries(filterNames.map((f) => [f, String(req.query[f] ?? '').slice(0, 120)]).filter(([, v]) => v));
      const some = Object.keys(chosen).length > 0;
      const kept = (o) => Object.entries(o).filter(([, v]) => v).map(([name, v]) => html`<input type="hidden" name="${name}" value="${v}">`);
      const here = { ...(view !== 'list' && { [view]: 1 }) };
      const before = own.filter((b) => (view === 'list' || (view === 'read' ? b.read_url : b.stores.length)) && (!q || fold(`${b.title} ${b.author ?? ''}`).includes(fold(q))));
      const found = narrow(before, chosen);
      const shown = found.slice((page - 1) * SHELF, page * SHELF);
      const languages = new Intl.DisplayNames([c.locale], { type: 'language', fallback: 'code' });
      const kinds = site.literature.bookCategories ?? {};
      const label = { category: (v) => (kinds[v] ? c.t(...kinds[v]) : v), language: (v) => { try { return languages.of(v); } catch { return v; } }, years: (v) => c.t(`${v}ರ ದಶಕ`, `${v}s`) };
      const filter = (name, title, all) => {
        // Hundreds of people have one book each. They are found by searching, and the menu holds those with more.
        const list = choices(before, chosen, name).filter(([v, n]) => n > 1 || v === chosen[name] || label[name]);
        if (list.length < 2 && !chosen[name]) return '';
        const order = Object.keys(kinds);
        const by = name === 'category' ? (a, b) => order.indexOf(a[0]) - order.indexOf(b[0]) : name === 'language' ? (a, b) => b[1] - a[1] : (a, b) => a[2].localeCompare(b[2], c.locale);
        if (chosen[name] && !list.some(([v]) => v === chosen[name])) list.push([chosen[name], 0, chosen[name]]);
        return select(name, title, [['', all], ...list.sort(by).map(([v, n, text]) => [v, `${label[name]?.(v) ?? text} (${c.n(n)})`])], chosen[name], true);
      };
      const filters = html`<button type="button" class="button button-plain shelf-open" popovertarget="book-filters">${c.t('ಸೋಸು', 'Filters')}${some ? ` (${c.n(Object.keys(chosen).length)})` : ''}</button><form id="book-filters" class="filters shelf-filters" popover>${kept({ ...here, q })}${filter('category', c.t('ವರ್ಗ', 'Category'), c.t('ಎಲ್ಲ ವರ್ಗಗಳು', 'All categories'))}${filter('author', c.t('ಲೇಖಕರು', 'Author'), c.t('ಎಲ್ಲ ಲೇಖಕರು', 'All authors'))}${filter('publisher', c.t('ಪ್ರಕಾಶಕರು', 'Publisher'), c.t('ಎಲ್ಲ ಪ್ರಕಾಶಕರು', 'All publishers'))}${filter('language', c.t('ಭಾಷೆ', 'Language'), c.t('ಎಲ್ಲ ಭಾಷೆಗಳು', 'All languages'))}${filter('years', c.t('ಪ್ರಕಟವಾದ ಕಾಲ', 'Published in'), c.t('ಎಲ್ಲ ವರ್ಷಗಳು', 'All years'))}
        ${some ? html`<a class="button button-plain" href="${c.href('/books')}${view === 'list' ? '' : `?${view}=1`}">${c.t('ತೆರವುಗೊಳಿಸಿ', 'Clear')}</a>` : ''}<noscript><button class="button">${c.t('ತೋರಿಸು', 'Show')}</button></noscript></form>`;
      const totals = [[found.length, 'ಪುಸ್ತಕಗಳು', 'book', 'books'], ...[['language', 'ಭಾಷೆಗಳು', 'language', 'languages'], ['author', 'ಲೇಖಕರು', 'author', 'authors'], ['publisher', 'ಪ್ರಕಾಶಕರು', 'publisher', 'publishers']].map(([f, ...names]) => [choices(found, {}, f).length, ...names])]
        .filter(([n]) => n).map(([n, kn, one, many]) => html`<span><b>${c.n(n)}</b> ${c.t(kn, n === 1 ? one : many)}</span>`);
      const years = found.map((b) => Number(b.published_year)).filter((y) => y > 1000);
      if (years.length) totals.push(html`<span><b>${Math.min(...years)}</b> ${c.t('ರಿಂದ', 'to')} <b>${Math.max(...years)}</b>${c.t('ರವರೆಗೆ', '')}</span>`);
      const card = (b) => {
        const scan = archiveName(b);
        const read = scan ? c.href(`/books/read/${scan}`) : readAddress(b); const picture = cover(b);
        const face = html`${picture ? html`<img src="${picture}" alt="" loading="lazy" referrerpolicy="no-referrer" width="120" height="180">` : html`<span class="nocover">${icon('book')}</span>`}<span class="book-title" title="${b.title}">${b.title}</span><small>${b.author?.replaceAll(';', ',')}${b.published_year ? ` (${b.published_year})` : ''}</small>`;
        return html`<li>${read ? html`<a href="${read}">${face}</a>` : html`<div>${face}</div>`}${b.stores.length ? html`<p>${view === 'buy' ? b.stores.map((s) => {
          const name = s.search ? c.t('ಅಮೆಜಾನ್‌ನಲ್ಲಿ ಹುಡುಕಿ', 'Search Amazon') : s.name;
          const logo = site.icons.get(`store-${new URL(s.href).hostname.replace(/^www\./, '')}.png`);
          return html`<a class="chip${logo ? ' chip-logo' : ''}" data-store rel="sponsored noopener" href="${s.href}" title="${name}" aria-label="${name}: ${b.title}">${logo ? html`<img src="${logo}" alt="" height="26">` : name}</a>`;
        }) : html`<a class="chip" href="${c.href('/books')}?buy=1&q=${encodeURIComponent(b.title)}" aria-label="${c.t('ಕೊಳ್ಳಿ', 'Buy')}: ${b.title}">${c.t('ಕೊಳ್ಳಿ', 'Buy')}</a>`}</p>` : ''}</li>`;
      };
      return reply.page(layout(c, { title: view === 'buy' ? c.t('ಕೊಳ್ಳಬಹುದಾದ ಪುಸ್ತಕಗಳು', 'Books to buy') : c.t('ವಚನ ಸಾಹಿತ್ಯ ಪುಸ್ತಕಗಳು', 'Books on Vachana Sahitya'), description: c.t('ಸಮಗ್ರ ವಚನ ಸಂಪುಟ ಮತ್ತು ವಚನ ಸಾಹಿತ್ಯದ ಇತರ ಪುಸ್ತಕಗಳು: ಹಲವನ್ನು ಉಚಿತವಾಗಿ ಓದಬಹುದು.', 'The Samagra Vachana Samputa and other books on Vachana Sahitya, many of them free to read.'), active: '/books', noindex: Boolean(q) || some, wide: true, body: html`${head(kept({ ...here, ...chosen }))}<div class="shelf-tools"><p class="totals" role="status">${totals}</p>${filters}</div>
        ${found.length ? html`<ul class="books shelf${view === 'buy' ? ' stores' : ''}" tabindex="0">${shown.map(card)}</ul>${pager(c, page, found.length, SHELF)}` : empty(c.t('ಪುಸ್ತಕ ಸಿಗಲಿಲ್ಲ', 'No books found'), c.t('ಬೇರೆ ಪದ ಬಳಸಿ ನೋಡಿ.', 'Try another word.'))}` }));
    }
    booksCache ??= new Map();
    let data = booksCache.get(q);
    if (!data || data.at < Date.now() - 6 * 36e5) {
      const terms = q ? q.replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ') : site.literature.bookSearch;
      const u = new URL('https://archive.org/advancedsearch.php');
      for (const [k, v] of [['q', `collection:ServantsOfKnowledge AND (${terms})`], ...['identifier', 'title', 'creator', 'year'].map((f) => ['fl[]', f]), ['rows', '1000'], ['sort[]', 'year asc'], ['output', 'json']]) u.searchParams.append(k, v);
      try {
        const r = await fetch(u, { signal: AbortSignal.timeout(10000) });
        if (!r.ok) throw new Error(`archive.org answered ${r.status}`);
        const { response } = await r.json();
        // The oldest first; books without a year come last. shortcut: only the first 1,000 matches, ask for more pages if a search ever has more.
        data = { at: Date.now(), books: response.docs.sort((a, b) => (a.year || 9999) - (b.year || 9999)) };
        if (booksCache.size > 50) booksCache.clear();
        booksCache.set(q, data);
      } catch (e) { req.log.warn(e); data = null; }
    }
    if (!data) reply.private = true;
    const first = (v) => (Array.isArray(v) ? v[0] : v);
    return reply.page(layout(c, { title: c.t('ವಚನ ಪುಸ್ತಕಗಳು', 'Books'), wide: true, body: html`${head(own.length > 0 && html`<input type="hidden" name="from" value="archive">`)}
      ${!data ? empty(c.t('ಪುಸ್ತಕಗಳ ಪಟ್ಟಿ ಈಗ ಸಿಗುತ್ತಿಲ್ಲ', 'The list of books is not available now'), c.t('ಇಂಟರ್ನೆಟ್ ಆರ್ಕೈವ್ ಉತ್ತರಿಸಲಿಲ್ಲ. ಸ್ವಲ್ಪ ಸಮಯ ಬಿಟ್ಟು ಪ್ರಯತ್ನಿಸಿ.', 'The Internet Archive did not answer. Please try again shortly.'), html`<p><a class="button" href="https://archive.org/details/ServantsOfKnowledge">archive.org</a></p>`)
        : data.books.length ? html`<ul class="books shelf" tabindex="0">${data.books.slice((page - 1) * SHELF, page * SHELF).map((b) => html`<li><a href="${c.href(`/books/read/${encodeURIComponent(b.identifier)}`)}"><img src="https://archive.org/services/img/${encodeURIComponent(b.identifier)}" alt="" loading="lazy" width="120" height="160"><span class="book-title" title="${first(b.title)}">${first(b.title)}</span><small>${first(b.creator)}${b.year ? ` (${b.year})` : ''}</small></a></li>`)}</ul>${pager(c, page, data.books.length, SHELF)}
        <p class="hint quiet">${c.t('ಇಂಟರ್ನೆಟ್ ಆರ್ಕೈವ್‌ನ ಸರ್ವಂಟ್ಸ್ ಆಫ್ ನಾಲೆಡ್ಜ್ ಸಂಗ್ರಹದಿಂದ.', 'From the Servants of Knowledge collection at the Internet Archive.')}</p>` : empty(c.t('ಪುಸ್ತಕ ಸಿಗಲಿಲ್ಲ', 'No books found'), c.t('ಬೇರೆ ಪದ ಬಳಸಿ ನೋಡಿ.', 'Try another word.'))}` }));
  });
  /** A book in the reader of the Internet Archive. assets/js/book.js asks the Archive first and opens the frame. */
  if (site.literature.bookSearch) app.get('/books/read/:name', async (req, reply) => {
    const { c, params: { name } } = req;
    if (!/^[\w.-]{1,120}$/.test(name)) return reply.callNotFound();
    const named = (rows) => rows.find((b) => archiveName(b) === name);
    const book = named(await db.all('SELECT title, author, read_url FROM books WHERE COALESCE(hidden, 0) = 0'));
    const listed = book ?? named(await db.all('SELECT title, author, read_url FROM theses'));
    const back = listed && !book ? ['/theses', c.t('ಎಲ್ಲ ಪ್ರಬಂಧಗಳು', 'All theses')] : ['/books', c.t('ಎಲ್ಲ ಪುಸ್ತಕಗಳು', 'All books')];
    const there = `https://archive.org/details/${name}`;
    const message = (part, title, help, action) => html`<div class="empty" data-part="${part}" role="${part === 'wait' ? 'status' : 'alert'}" hidden><h2>${title}</h2>${help ? html`<p>${help}</p>` : ''}${action}</div>`;
    const link = html`<a class="button button-plain" href="${there}">${c.t('archive.org ನಲ್ಲಿ ತೆರೆಯಿರಿ', 'Open on archive.org')}</a>`;
    return reply.page(layout(c, { title: listed?.title ?? c.t('ಪುಸ್ತಕ ಓದಿ', 'Read a book'), active: '/books', noindex: true, wide: true, body: html`<div class="book" data-book="${name}"${listed ? html` data-listed` : ''}>
      <div class="book-bar"><a class="round" href="${c.href(back[0])}" aria-label="${back[1]}">${icon('back')}</a><h1>${listed?.title ?? c.t('ಪುಸ್ತಕ', 'Book')}</h1><button type="button" class="round" data-full aria-label="${c.t('ಪೂರ್ಣ ಪರದೆ', 'Full screen')}" title="${c.t('ಪೂರ್ಣ ಪರದೆ', 'Full screen')}" hidden>${icon('full')}</button><a class="book-out" href="${there}">archive.org</a></div>
      <div class="book-frame"><div data-frame></div>
        ${message('wait', c.t('ಪುಸ್ತಕ ತೆರೆಯುತ್ತಿದೆ…', 'Opening the book…'))}
        ${message('down', c.t('ಇಂಟರ್ನೆಟ್ ಆರ್ಕೈವ್ ಈಗ ಸಿಗುತ್ತಿಲ್ಲ', 'The Internet Archive is not accessible now'), c.t('ಪುಸ್ತಕ ಇರುವುದು ಅಲ್ಲಿ. ಸ್ವಲ್ಪ ಸಮಯ ಬಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.', 'The book is kept there. Please try again after a while.'), html`<p class="actions"><button type="button" class="button" data-again>${c.t('ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ', 'Try again')}</button>${link}</p>`)}
        ${message('missing', c.t('ಈ ಪುಸ್ತಕ ಇಲ್ಲಿ ತೆರೆಯುವುದಿಲ್ಲ', 'This book cannot be opened here'), '', html`<p class="actions">${link}</p>`)}
        <noscript><div class="empty"><p>${link}</p></div></noscript></div></div>` }));
  });
  app.get('/reference_books', async (req, reply) => {
    const { c } = req;
    const rows = await db.all('SELECT b.*, (SELECT COUNT(*) FROM vachanakaaras p WHERE p.reference_book_id = b.id) AS poets, (SELECT COUNT(*) FROM vachanas v WHERE v.book_id = b.id) AS texts FROM reference_books b ORDER BY b.id');
    return reply.page(layout(c, { title: c.t('ಆಧಾರ ಗ್ರಂಥಗಳು', 'Sources'), description: c.t('ವಚನಗಳ ಪಠ್ಯವನ್ನು ಪಡೆದ ಪುಸ್ತಕಗಳು.', 'The books from which the text of the vachanas comes.'), wide: true, body: html`<div class="shelf-head"><h1>${c.t('ಆಧಾರ ಗ್ರಂಥಗಳು', 'Sources')}</h1><p class="quiet">${c.t('ವಚನಗಳ ಪಠ್ಯವನ್ನು ಈ ಪುಸ್ತಕಗಳಿಂದ ಪಡೆಯಲಾಗಿದೆ.', 'The text of the vachanas comes from these books.')}</p></div>
      <ul class="sources">${rows.map((b) => html`<li lang="kn"><strong>${b.texts ? html`<a href="${c.href(`/reference_books/${b.id}`)}">${b.book_name}</a>` : b.book_name}</strong>${[[b.book_volume, b.author].filter(Boolean).join(', '), [b.publisher, b.published_year].filter(Boolean).join(', '), b.isbn && `ISBN ${b.isbn}`].filter(Boolean).map((x) => html`<small>${x}</small>`)}${b.poets ? html`<small lang="${c.locale}">${c.t(`${c.n(b.poets)} ವಚನಕಾರರು`, `${c.n(b.poets)} ${b.poets === 1 ? 'vachanakara' : 'vachanakaras'}`)}</small>` : ''}</li>`)}</ul>` }));
  });
  /** Contents of a longer work, by chapter. */
  app.get('/reference_books/:id', async (req, reply) => {
    const { c } = req;
    const id = parseInt(req.params.id, 10) || 0;
    const book = await db.get('SELECT * FROM reference_books WHERE id = ?', id);
    const texts = book ? await db.all('SELECT id, vachanaid, vachana, section FROM vachanas WHERE book_id = ? ORDER BY position, id', id) : [];
    if (!texts.length) return reply.go('/reference_books', 302);
    return reply.page(layout(c, { title: book.book_name, body: html`<h1 lang="kn">${book.book_name}</h1>${book.author ? html`<p class="lead" lang="kn">${book.author}</p>` : ''}
      ${[...Map.groupBy(texts, (x) => x.section ?? '')].map(([section, list]) => html`<section lang="kn">${section ? html`<h2>${section}</h2>` : ''}<ul class="group">${list.map((x) => html`<li><a href="${c.href(vachanaPath(x))}"><span>${shorten(firstLine(x.vachana), 60)}</span>${x.vachanaid ? html`<span class="quiet">${c.n(x.vachanaid)}</span>` : ''}${icon('chevron')}</a></li>`)}</ul></section>`)}` }));
  });

  const staticPage = (slug, fallback, title, about) => async (req, reply) => {
    const { c } = req;
    // Text written in the admin replaces the built-in page.
    const own = await db.get("SELECT * FROM static_pages WHERE slug = ? AND locale = ? AND body > ''", slug, c.locale);
    return reply.page(layout(c, { title: own?.title || c.t(...title), description: about && c.t(...about), wide: !own, body: own ? html`<h1>${own.title}</h1><div class="prose">${paragraphs(own.body)}</div>` : fallback(c) }));
  };
  app.get('/contact_us', (req, reply) => reply.go('/about_us', 301)); // still listed by search engines
  app.get('/about_us', staticPage('about', site.literature.about ?? ((c) => html`<h1>${c.name}</h1>`), ['ನಮ್ಮ ಬಗ್ಗೆ', 'About'], site.literature.seo?.about));
  if (site.literature.terms) app.get('/terms', staticPage('terms', site.literature.terms, ['ಬಳಕೆಯ ನಿಯಮಗಳು', 'Terms of use']));
  app.get('/help', staticPage('help', HELP, ['ಸಹಾಯ', 'Help'], ['ವಚನಗಳನ್ನು ಹುಡುಕುವುದು, ಓದುವುದು, ಉಲ್ಲೇಖಿಸುವುದು ಮತ್ತು ಸಂಶೋಧನೆಯ ಸಾಧನಗಳನ್ನು ಬಳಸುವುದು ಹೇಗೆ.', 'How to search, read and cite the vachanas, and how to use the research tools.']));

  // ---- Donations

  if (site.literature.razorpayButton) app.get('/support', async (req, reply) => {
    const { c } = req;
    // For browsers that do not run the script of the button.
    const there = html`<a class="button" href="https://pages.razorpay.com/${site.literature.razorpayButton}/view">${c.t('ರೇಜರ್‌ಪೇ ಪುಟದಲ್ಲಿ ದೇಣಿಗೆ ನೀಡಿ', 'Donate on the Razorpay page')}</a>`;
    return reply.page(layout(c, { title: c.t('ದೇಣಿಗೆ ನೀಡಿ', 'Donate'), description: c.t(`${c.name} ಎಲ್ಲರಿಗೂ ಉಚಿತವಾಗಿ ಉಳಿಯಲು ದೇಣಿಗೆ ನೀಡಿ.`, `Give to keep ${c.name} free for everyone.`), wide: true, body: html`<div class="donate"><header>
      <h1>${c.t(`${c.name} ಉಳಿಯಲು ಕೈಜೋಡಿಸಿ`, `Help keep ${c.name} going`)}</h1>
      <p class="opening">${c.t('ಈ ತಾಣ ಎಲ್ಲರಿಗೂ ಉಚಿತ, ತಂತ್ರಾಂಶ ಮುಕ್ತ. ಅದು ಹಾಗೆಯೇ ಉಳಿಯಲು ನಿಮ್ಮ ದೇಣಿಗೆ ನೆರವಾಗುತ್ತದೆ.', 'This site is free for everyone, and its software is open. Your donation helps keep it that way.')}</p></header>
      <aside class="give"><h2>${c.t('ದೇಣಿಗೆ ನೀಡಿ', 'Donate')}</h2>
        <p>${c.t('ದೇಣಿಗೆ ಸಂಚಿ ಪ್ರತಿಷ್ಠಾನಕ್ಕೆ ಸೇರುತ್ತದೆ. ಗುಂಡಿ ಒತ್ತಿದಾಗ ರೇಜರ್‌ಪೇ ತೆರೆಯುತ್ತದೆ, ಮೊತ್ತ ನಿಮ್ಮ ಆಯ್ಕೆ.', 'Donations go to Sanchi Foundation. The button opens Razorpay, and you choose the amount.')}</p>
        <form data-razorpay="${site.literature.razorpayButton}"></form><p hidden data-late>${there}</p><noscript><p>${there}</p></noscript>
        <p class="quiet">${c.t('ಕಾರ್ಡ್ ಮತ್ತು ಬ್ಯಾಂಕ್ ವಿವರಗಳು ರೇಜರ್‌ಪೇಗೆ ಮಾತ್ರ ತಿಳಿಯುತ್ತವೆ, ಈ ತಾಣಕ್ಕೆ ಬರುವುದಿಲ್ಲ.', 'Your card and bank details go only to Razorpay, never to this site.')}</p></aside>
      <section><h2>${c.t('ದೇಣಿಗೆ ಯಾವುದಕ್ಕೆ ಬಳಕೆಯಾಗುತ್ತದೆ', 'What your donation pays for')}</h2>
      <ul class="reasons"><li>${icon('chart')}<div><b>${c.t('ಸರ್ವರ್', 'The server')}</b><p>${c.t('ಓದು ಮತ್ತು ಹುಡುಕಾಟ ಎಲ್ಲರಿಗೂ, ಯಾವಾಗಲೂ ಲಭ್ಯವಿರಲು.', 'So that reading and searching stay open to everyone, at any hour.')}</p></div></li>
        <li>${icon('edit')}<div><b>${c.t('ಅಭಿವೃದ್ಧಿ', 'Development')}</b><p>${c.t('ಸಂಶೋಧನೆಯ ಸಾಧನಗಳನ್ನು ಕಟ್ಟಲು ಮತ್ತು ಸುಧಾರಿಸಲು.', 'To build the research tools and make them better.')}</p></div></li>
        <li>${icon('book')}<div><b>${c.t('ಮುಕ್ತ ಭಾಷಾ ಸಂಪನ್ಮೂಲಗಳು', 'Open language resources')}</b><p>${c.t('ಸಂಚಯದ ಇತರ ಯೋಜನೆಗಳೂ ಉಚಿತ ಮತ್ತು ಮುಕ್ತವಾಗಿ ಉಳಿಯಲು.', 'So that the other Sanchaya projects stay free and open too.')}</p></div></li></ul></section>
      ${site.config.preview ? '' : html`<details><summary>${c.t('ನಂತರ ನೀಡುವಿರಾ?', 'Would you rather give later?')}</summary><p>${c.t('ವಿಳಾಸ ಕೊಟ್ಟರೆ ನೆನಪಿಸುತ್ತೇವೆ.', 'Leave your address and we will remind you.')}</p><form class="stack narrow" method="post" action="${c.href('/donations/reminder')}">
      <label class="field"><span>${c.t('ಇಮೇಲ್', 'Email')}</span><input type="email" name="email" required maxlength="200" autocomplete="email"></label><label class="field"><span>${c.t('ದೂರವಾಣಿ (ಬೇಕಿದ್ದರೆ)', 'Phone (optional)')}</span><input type="tel" name="phone" maxlength="20" autocomplete="tel"></label>
      <label class="hp" aria-hidden="true">Leave empty <input name="gotcha" tabindex="-1" autocomplete="off"></label><button class="button button-plain">${c.t('ನೆನಪಿಸಿ', 'Remind me')}</button></form></details>`}</div>` }));
  });
  app.post('/donations/reminder', { preHandler: app.limit('reminder', 5, 600) }, async (req, reply) => {
    const b = req.body?.donation_reminder ?? req.body ?? {};
    const email = String(b.email ?? '').trim().slice(0, 200);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply.flash(req.c.t('ಸರಿಯಾದ ಇಮೇಲ್ ನೀಡಿ.', 'Please give a valid email address.'), 'error').go('/support');
    if (!b.gotcha) await db.insert('donation_reminders', { email, phone: String(b.phone ?? '').trim().slice(0, 20) || null, source: 'support' });
    return reply.flash(req.c.t('ಧನ್ಯವಾದ. ನಾವು ನೆನಪಿಸುತ್ತೇವೆ.', 'Thank you. We will remind you.')).go('/support');
  });

  // ---- For machines

  app.get('/icon.svg', (req, reply) => reply.type('image/svg+xml').send(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="15" fill="${site.literature.accent?.[0] ?? '#7a4574'}"/><text x="32" y="45" font-family="Noto Serif Kannada, Kannada Sangam MN, Tunga, serif" font-size="40" font-weight="600" text-anchor="middle" fill="#fff">${site.literature.mark}</text></svg>`));
  app.get('/manifest.webmanifest', (req, reply) => {
    const { c } = req;
    const image = (file, size, purpose) => (c.iconFile(file) ? [{ src: c.iconFile(file), sizes: `${size}x${size}`, type: 'image/png', purpose }] : []);
    const shortcut = (kn, en, url) => ({ name: c.t(kn, en), url: c.href(url) });
    return reply.type('application/manifest+json').send(JSON.stringify({
      id: '/', name: site.literature.name.join(' '), short_name: c.name, description: site.literature.seo && c.t(...site.literature.seo.description), lang: c.locale,
      start_url: c.href('/'), scope: '/', display: 'standalone', background_color: '#ffffff', theme_color: '#ffffff', categories: ['books', 'education'],
      icons: [...image('180.png', 180, 'any'), ...image('512.png', 512, 'any'), ...image('maskable.png', 512, 'maskable')],
      shortcuts: [shortcut('ಹುಡುಕು', 'Search', '/vachanas?focus=1'), shortcut('ಉಳಿಸಿದ ವಚನಗಳು', 'Saved vachanas', '/vachanas/saved'), shortcut('ಸಂಶೋಧನೆ', 'Research', '/research')],
    }));
  });
  // What the app shows where there is no connection and nothing was kept. The list is filled in by app.js.
  app.get('/offline', (req, reply) => {
    const { c } = req;
    return reply.page(layout(c, { title: c.t('ಸಂಪರ್ಕವಿಲ್ಲ', 'No connection'), noindex: true, body: html`<div class="empty"><h1>${c.t('ಅಂತರಜಾಲ ಸಂಪರ್ಕವಿಲ್ಲ', 'You are not connected')}</h1>
      <p>${c.t('ಹುಡುಕಾಟ ಮತ್ತು ಸಂಶೋಧನೆಗೆ ಸಂಪರ್ಕ ಬೇಕು. ಉಳಿಸಿದ ಮತ್ತು ಇತ್ತೀಚೆಗೆ ಓದಿದ ವಚನಗಳನ್ನು ಈಗಲೂ ಓದಬಹುದು.', 'Search and research need a connection. You can still read saved and recently opened vachanas.')}</p>
      <p class="actions"><button type="button" class="button" data-again hidden>${c.t('ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ', 'Try again')}</button><a class="button button-plain" href="${c.href('/vachanas/saved')}">${icon('bookmark')}${c.t('ಉಳಿಸಿದ ವಚನಗಳು', 'Saved vachanas')}</a></p></div>
      <section data-read hidden><h2>${c.t('ಇತ್ತೀಚೆಗೆ ಓದಿದವು', 'Recently opened')}</h2><ul class="group" lang="kn"></ul></section>` }));
  });
  const files = ['assets', 'icons'].flatMap((d) => (existsSync(`${PUBLIC}${d}`) ? readdirSync(`${PUBLIC}${d}`) : []).filter((f) => (d === 'icons' ? /-(logo|wordmark|180)\.png$/.test(f) && f.startsWith(`${site.literature.id}-`) : !/\.(br|gz|json)$/.test(f))).map((f) => (d === 'icons' ? site.icons.get(f) : `/assets/${f}`)));
  const worker = readFileSync(new URL('../../assets/js/sw.js', import.meta.url), 'utf8');
  const version = sha256(files.join() + worker).slice(0, 10);
  app.get('/sw.js', (req, reply) => reply.type('text/javascript; charset=utf-8').send(`const VERSION = '${version}';\nconst SHELL = ${JSON.stringify(files)};\n${worker}`));
  app.get('/robots.txt', (req, reply) => reply.type('text/plain; charset=utf-8').send(`# These two only train or feed other products
User-agent: GPTBot
User-agent: ChatGPT-User
Disallow: /

User-agent: *
${['/admin', '/users/', '/login', '/account', '/feedbacks', '/words/', '/notes', '/vachanas/ai_search', '/vachanas/autocomplete', '/vachanas/export_bibtex', '/vachanas/random', '/vachanas/saved', '/*?*view=', '/*?*format=', '/*?*sort='].flatMap((p) => [`Disallow: ${site.outward(p)}`, ...(p.startsWith('/*') ? [] : [`Disallow: /en${site.outward(p)}`])]).join('\n')}

# These fetch a page once, when someone shares it
${['facebookexternalhit', 'Facebot', 'WhatsApp', 'Twitterbot', 'LinkedInBot', 'TelegramBot', 'Slackbot', 'Discordbot'].map((b) => `User-agent: ${b}`).join('\n')}
Disallow: ${site.outward('/admin')}

Sitemap: ${site.config.siteUrl}/sitemap-index.xml
`));
  const SITEMAP = 5000;
  const xml = (reply, body) => reply.type('application/xml; charset=utf-8').send(`<?xml version="1.0" encoding="UTF-8"?>\n${body}\n`);
  const sitemapIndex = async (req, reply) => {
    const count = await db.value("SELECT COUNT(*) FROM vachanas WHERE vachana > ''");
    const parts = ['pages', 'vachanakaaras', ...Array.from({ length: Math.ceil(count / SITEMAP) }, (_, i) => `vachanas-${i + 1}`)];
    return xml(reply, `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${parts.map((p) => `<sitemap><loc>${site.config.siteUrl}/sitemaps/${p}.xml</loc></sitemap>`).join('\n')}\n</sitemapindex>`);
  };
  // The second address is the one the Rails site gave to Google Search Console.
  for (const p of ['/sitemap.xml', '/sitemap-index.xml']) app.get(p, sitemapIndex);
  app.get('/:old(^sitemap\\d\\.xml$)', (req, reply) => reply.redirect('/sitemap-index.xml', 301));
  app.get('/sitemaps/:part', async (req, reply) => {
    const [, kind, n] = req.params.part.match(/^([a-z]+)(?:-(\d{1,4}))?\.xml$/) ?? [];
    let urls;
    if (kind === 'pages') urls = ['/', '/vachanas', '/vachanakaaras', '/research', '/ngram', '/phrases', '/compare', '/glossaries', '/reference_books', '/about_us', ...(site.literature.terms ? ['/terms'] : []), '/help', '/take-part', '/reading-lists', '/cited-by', ...(site.literature.theses ? ['/theses'] : []), ...(site.literature.weeklyWords ? ['/word-of-the-week'] : [])].map((p) => [p]);
    else if (kind === 'vachanakaaras') urls = (await db.all('SELECT id, name, updated_at FROM vachanakaaras ORDER BY id')).map((p) => [vachanakaaraPath(p), p.updated_at]);
    else if (kind === 'vachanas' && n > 0) urls = (await db.all("SELECT id, vachana, updated_at FROM vachanas WHERE vachana > '' ORDER BY id LIMIT ? OFFSET ?", SITEMAP, (n - 1) * SITEMAP)).map((v) => [vachanaPath(v), v.updated_at]);
    if (!urls?.length) return reply.callNotFound();
    const at = (lang, p) => site.config.siteUrl + (lang === 'en' ? `/en${p === '/' ? '' : site.outward(p)}` : site.outward(p));
    return xml(reply, `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.flatMap(([p, d]) => ['kn', 'en'].map((l) => `<url><loc>${at(l, p)}</loc>${d ? `<lastmod>${d.slice(0, 10)}</lastmod>` : ''}${['kn', 'en'].map((x) => `<xhtml:link rel="alternate" hreflang="${x}" href="${at(x, p)}"/>`).join('')}</url>`)).join('\n')}\n</urlset>`);
  });
}

/** The paragraphs of a text that was pasted with its lines already broken: a line ends a paragraph only after a full stop or before a numbered item. */
export const unwrap = (text) => String(text).trim().split(/(?<=[.!?][^\S\n]*)\n|\r?\n\s*\n|\n(?=\s*[\d೦-೯]+\.)/).map(squish).filter(Boolean);

/** Plain text from the admin: blank lines make paragraphs, "## " makes a heading, "- " a list. */
export const paragraphs = (text) => String(text).replace(/\r\n?/g, '\n').trim().split(/\n{2,}/).map((p) => {
  if (p.startsWith('## ')) return html`<h2>${p.slice(3)}</h2>`;
  if (p.split('\n').every((l) => l.startsWith('- '))) return html`<ul>${p.split('\n').map((l) => html`<li>${links(l.slice(2))}</li>`)}</ul>`;
  return html`<p>${p.split('\n').map((l, i) => html`${i ? raw('<br>') : ''}${links(l)}`)}</p>`;
});
const links = (s) => s.split(/(https?:\/\/[^\s<>"']+)/).map((x, i) => (i % 2 ? html`<a href="${x}">${x}</a>` : x));
