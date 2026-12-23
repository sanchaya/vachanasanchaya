import { setImmediate } from 'node:timers/promises';
import { fold, isKannada, latin, romanize, squish, tokens, wordKey } from '../text.js';
import { html, icon } from '../html.js';
import { layout } from '../views/layout.js';
import { bars, empty, letters, pageNumber, pager, poetOptions, researchTabs, roman, searchField, segmented, select, shorten, verse, vachanaPath, wordPath, VACHANAS } from '../views/ui.js';
import { ask, PROVIDERS } from '../ai.js';

/** One line of the concordance. */
export function lineRow(c, v, { index, length, poet }, query) {
  if (!v) return '';
  const text = verse(v.vachana);
  const all = [...tokens(text)];
  const first = all[index];
  const last = all[index + length - 1];
  if (!last) return ''; // the text was edited a moment ago
  const cut = (s) => s.replace(/\s+/g, ' ');
  const from = all[Math.max(0, index - 9)].start;
  const to = all[Math.min(all.length - 1, index + length + 8)].end;
  return html`<tr><td class="left">${cut(text.slice(from, first.start))}</td><th scope="row"><a href="${c.href(vachanaPath(v))}?${query}"><mark>${cut(text.slice(first.start, last.end))}</mark></a></th><td>${cut(text.slice(last.end, to))}</td><td class="quiet">${c.site.corpus.poets.get(poet)?.name}</td></tr>`;
}

/** One use of a word in the whole line it stands in, with the lines before and after it. */
export function lineItem(c, v, { index, length, poet }, query) {
  if (!v) return '';
  const text = verse(v.vachana);
  const all = [...tokens(text)];
  const first = all[index];
  const last = all[index + length - 1];
  if (!last) return ''; // the text was edited a moment ago
  const from = text.lastIndexOf('\n', first.start) + 1;
  const to = text.indexOf('\n', last.end) < 0 ? text.length : text.indexOf('\n', last.end);
  const near = (part, at) => part.split('\n').filter((l) => l.trim()).at(at) ?? '';
  return html`<li><a href="${c.href(vachanaPath(v))}?${query}"><span class="near">${near(text.slice(0, from), -1)}</span> <span>${text.slice(from, first.start)}<mark>${text.slice(first.start, last.end)}</mark>${text.slice(last.end, to)}</span> <span class="near">${near(text.slice(to), 0)}</span><small>${c.site.corpus.poets.get(poet)?.name}</small></a></li>`;
}

/** The text in pieces, with some of its words changed. change(word) gives the new word, or null to keep it. */
function replaceTokens(text, change) {
  const out = [];
  let at = 0;
  for (const t of tokens(text)) {
    out.push(text.slice(at, t.start), change(t.text) ?? t.text);
    at = t.end;
  }
  return [...out, text.slice(at)];
}

/** Meanings from the glossary, then from the dictionary, trying shorter forms of an inflected word. */
export async function meanings(site, word) {
  const key = wordKey(word);
  const own = (await site.glossary()).filter((g) => g.key === key).map((g) => ({ word: g.word, meaning: g.meanings, source: null }));
  const forms = [key];
  const parts = key.match(/[\p{L}\p{N}][\p{M}]*/gu) ?? [];
  // Kannada adds endings to words, so drop up to four letters from the end and close with the usual vowels.
  for (let n = 1; n <= 4 && parts.length - n >= 1; n++) {
    const stem = parts.slice(0, -n).join('') + parts.at(-n).replace(/\p{M}+$/u, '');
    forms.push(...['', 'ು', '್', 'ೆ', 'ಿ'].map((e) => stem + e), parts.slice(0, -n).join(''));
  }
  const rows = await site.db.all(`SELECT word, meaning, source FROM dictionary WHERE word IN (${forms.map(() => '?')})`, ...forms);
  const best = forms.find((f) => [...f].length > 1 && rows.some((r) => r.word === f));
  return [...own, ...rows.filter((r) => r.word === best)];
}

export default async function researchRoutes(app, site) {
  const { db } = site;
  const poetId = (v) => (site.corpus.poets.has(parseInt(v, 10)) ? parseInt(v, 10) : null);

  app.get('/researches', async (req, reply) => {
    const { c, query } = req;
    const { corpus } = site;
    const q = squish(query.q).slice(0, 80);
    const mode = ['ends', 'contains'].includes(query.mode) ? query.mode : 'starts';
    const letter = String(query.start_letter ?? '').slice(0, 2);
    const poet = poetId(query.vachanakaara);
    const sort = ['word', 'ending'].includes(query.sort) ? query.sort : 'count';
    const page = pageNumber(query);
    const list = corpus.frequencies({ q: q || letter, mode: q ? mode : 'starts', poet, sort, offset: (page - 1) * 100, limit: 100 });
    const max = Math.max(...list.rows.map((r) => r.count), 1);
    return reply.page(layout(c, { title: c.t('ಪದಗಳು', 'Words'), description: c.t('ವಚನಗಳಲ್ಲಿ ಬಳಕೆಯಾದ ಎಲ್ಲ ಪದಗಳು ಮತ್ತು ಅವುಗಳ ಬಳಕೆಯ ಸಂಖ್ಯೆ.', 'Every word used in the vachanas and how often it occurs.'), active: '/researches', wide: true, noindex: Boolean(q || poet), canonical: `/researches${letter || page > 1 ? `?${new URLSearchParams({ ...(letter && { start_letter: letter }), ...(page > 1 && { page }) })}` : ''}`, body: html`<h1>${c.t('ಪದಗಳು', 'Words')}</h1>${researchTabs(c, '/researches')}
      <form class="searchform">${searchField(c, { name: 'q', value: q, label: c.t('ಪದದ ಭಾಗ', 'Part of a word'), suggest: false })}
      <div class="filters">${select('mode', c.t('ಹೊಂದಿಕೆ', 'Match'), [['starts', c.t('ಪದದ ಆರಂಭ', 'Beginning')], ['ends', c.t('ಪದದ ಕೊನೆ', 'Ending')], ['contains', c.t('ಯಾವುದೇ ಭಾಗ', 'Any part')]], mode)}${select('vachanakaara', c.t('ವಚನಕಾರ', 'Vachanakara'), poetOptions(c, c.t('ಎಲ್ಲರೂ', 'Everyone')), poet)}${select('sort', c.t('ಜೋಡಣೆ', 'Sort'), [['count', c.t('ಬಳಕೆಯ ಸಂಖ್ಯೆ', 'Most used')], ['word', c.t('ಅಕ್ಷರ ಕ್ರಮ', 'Alphabetical')], ['ending', c.t('ಕೊನೆಯ ಅಕ್ಷರದಿಂದ', 'By word ending')]], sort)}</div></form>
      ${letters(c, letter, (l) => c.with({ start_letter: l, q: null, page: null }), poet ? null : corpus.wordLetters())}
      <div class="results-head"><p class="count">${c.t(`${c.n(list.total)} ಪದರೂಪಗಳು, ಒಟ್ಟು ${c.n(list.occurrences)} ಬಳಕೆಗಳು`, `${c.n(list.total)} word forms, used ${c.n(list.occurrences)} times`)}</p></div>
      ${list.rows.length ? html`<div class="scroll"><table class="data"><thead><tr><th scope="col">${c.t('ಪದ', 'Word')}</th><th scope="col">${c.t('ಉಚ್ಚಾರ', 'In Latin letters')}</th><th scope="col">${c.t('ಬಳಕೆ', 'Uses')}</th><th scope="col">${c.t('ವಚನಗಳು', 'Vachanas')}</th><th scope="col">${c.t('ವಚನಕಾರರು', 'Vachanakaras')}</th><th scope="col">${c.t('೧೦,೦೦೦ ಪದಗಳಿಗೆ', 'Per 10,000 words')}</th></tr></thead><tbody>${list.rows.map((r) => html`<tr><th scope="row" lang="kn"><a href="${c.href(`/vachanas?vachana=${encodeURIComponent(r.word)}&search_type=exact_search${poet ? `&vachanakaara=${poet}` : ''}`)}" rel="nofollow">${r.word}</a></th><td><a href="${c.href(wordPath(r.word))}" title="${c.t('ಅರ್ಥ ಮತ್ತು ಪೂರ್ಣ ವಿವರ', 'Meaning and full profile')}">${roman(r.word)}</a></td><td class="num"><span class="track"><i style="width:${((r.count / max) * 100).toFixed(0)}%"></i></span>${c.n(r.count)}</td><td class="num">${c.n(r.docs)}</td><td class="num">${c.n(r.poets)}</td><td class="num">${c.d(r.rate)}</td></tr>`)}</tbody></table></div>${pager(c, page, list.total, 100)}` : empty(c.t('ಪದ ಸಿಗಲಿಲ್ಲ', 'No words match'), c.t('ಚಿಕ್ಕ ಭಾಗ ಅಥವಾ ಬೇರೆ ಹೊಂದಿಕೆ ಬಳಸಿ.', 'Try a shorter part or another kind of match.'))}` }));
  });

  // The old site also linked words by number; those numbers belonged to a table that is gone.
  app.get('/researches/:word', async (req, reply) => {
    const { c } = req;
    const { corpus } = site;
    const word = wordKey(req.params.word);
    const p = corpus.profile(word);
    if (!p) return reply.go(/^\d+$/.test(word) ? '/researches' : `/vachanas?vachana=${encodeURIComponent(word)}`, 302);
    const found = corpus.search(p.word);
    const { poets } = corpus.distribution(found);
    const near = corpus.collocates(found, { limit: 24, min: p.count < 40 ? 2 : 3 });
    const lines = corpus.concordance(found, { sort: 'right', limit: 12 });
    const text = new Map((await db.byIds('SELECT id, vachana FROM vachanas WHERE id', [...new Set(lines.map((l) => l.id))])).map((v) => [v.id, v]));
    const mean = await meanings(site, p.word);
    const family = corpus.family(p.word);
    const all = `/vachanas?vachana=${encodeURIComponent(p.word)}`;
    const w = c.u(p.word);
    return reply.page(layout(c, { title: c.t(`${w} (${c.u(latin(p.word))}): ಅರ್ಥ ಮತ್ತು ವಚನಗಳಲ್ಲಿ ಬಳಕೆ`, `${c.u(latin(p.word))} (${w}): meaning and use in the vachanas`), description: `${mean[0] ? `${p.word}: ${shorten(squish(mean[0].meaning), 80)} ` : ''}${c.t(`"${w}" ಪದ ${p.poets} ವಚನಕಾರರ ${p.docs} ವಚನಗಳಲ್ಲಿ ${p.count} ಬಾರಿ ಬಂದಿದೆ.`, `${w} occurs ${p.count} times in ${p.docs} vachanas by ${p.poets} vachanakaras.`)}`, active: '/researches', canonical: wordPath(p.word), body: html`
      <header class="reader-head"><h1 lang="kn">${p.word}</h1><p>${roman(p.word)}</p></header>
      ${mean.length ? html`<dl class="meanings">${mean.map((m) => html`<div><dt lang="kn">${m.word}</dt><dd${m.source ? '' : html` lang="kn"`}>${m.meaning}${m.source ? html` <span class="quiet">${m.source}</span>` : ''}</dd></div>`)}</dl>` : ''}
      <dl class="figures"><div><dt>${c.t('ಬಳಕೆ', 'Uses')}</dt><dd>${c.n(p.count)}</dd></div><div><dt>${c.t('ವಚನಗಳು', 'Vachanas')}</dt><dd>${c.n(p.docs)}</dd></div><div><dt>${c.t('ವಚನಕಾರರು', 'Vachanakaras')}</dt><dd>${c.n(p.poets)}</dd></div><div><dt>${c.t('೧೦,೦೦೦ ಪದಗಳಿಗೆ', 'Per 10,000 words')}</dt><dd>${c.d(p.rate)}</dd></div><div><dt>${c.t('ಬಳಕೆಯಲ್ಲಿ ಸ್ಥಾನ', 'Rank by use')}</dt><dd>${c.n(p.rank)}</dd></div><div><dt><abbr title="${c.t('ಗ್ರೀಸ್‌ ಡಿಪಿ: ೦ ಎಂದರೆ ಎಲ್ಲರೂ ಸಮನಾಗಿ ಬಳಸಿದ್ದಾರೆ, ೧ ಎಂದರೆ ಒಬ್ಬರೇ ಬಳಸಿದ್ದಾರೆ', "Gries' DP: 0 means used evenly by everyone, 1 means used by one vachanakara alone")}">${c.t('ಹರಡಿಕೆ (DP)', 'Evenness (DP)')}</abbr></dt><dd>${c.locale === 'en' ? p.dp.toFixed(2) : new Intl.NumberFormat('kn-IN-u-nu-knda', { maximumFractionDigits: 2 }).format(p.dp)}</dd></div></dl>
      <section><h2>${c.t('ಸಂದರ್ಭ', 'In context')}</h2><ol class="lines" lang="kn">${lines.map((l) => lineItem(c, text.get(l.id), l, new URLSearchParams({ q: p.word, m: 'exact_search' })))}</ol>
      <p class="actions"><a class="button" href="${c.href(`${all}&view=kwic`)}">${c.t(`ಎಲ್ಲ ${c.n(p.count)} ಬಳಕೆಗಳು`, `All ${c.n(p.count)} uses`)}</a><a class="button button-plain" href="${c.href(all)}">${c.t('ವಚನಗಳು', 'Vachanas')}</a><a class="button button-plain" href="${c.href(`/ngram?words=${encodeURIComponent(p.word)}`)}">${c.t('ಬೇರೆ ಪದದೊಂದಿಗೆ ಹೋಲಿಸಿ', 'Compare with another word')}</a></p></section>
      ${near.length ? html`<section><h2>${c.t('ಜೊತೆಯ ಪದಗಳು', 'Nearby words')}</h2><p class="quiet">${c.t('ನಾಲ್ಕು ಪದಗಳೊಳಗೆ ನಿರೀಕ್ಷೆಗಿಂತ ಹೆಚ್ಚು ಬಾರಿ ಬರುವ ಪದಗಳು. ದೊಡ್ಡ ಅಕ್ಷರ ಎಂದರೆ ಹೆಚ್ಚು ಬಲವಾದ ಸಂಬಂಧ.', 'Words that occur within four words more often than expected. Larger letters mean a stronger link.')}</p><p class="cloud" lang="kn">${[...near].sort((a, b) => (a.word < b.word ? -1 : 1)).map((r) => html`<a href="${c.href(wordPath(r.word))}" style="font-size:${(0.95 + 1.1 * Math.max(0, (r.logDice - near.at(-1).logDice) / Math.max(0.1, near[0].logDice - near.at(-1).logDice))).toFixed(2)}rem" title="${c.n(r.count)}">${r.word}</a> `)}</p><p><a href="${c.href(`${all}&view=near`)}">${c.t('ಅಂಕಿ ಅಂಶಗಳೊಂದಿಗೆ ನೋಡಿ', 'See them with figures')}</a></p></section>` : ''}
      <section>${bars(c.t('ಹೆಚ್ಚು ಬಳಸಿದ ವಚನಕಾರರು', 'Vachanakaras who use it most'), [c.t('ವಚನಕಾರ', 'Vachanakara'), c.t('ಪಟ್ಟಿ', 'Bar'), c.t('ಸಂಖ್ಯೆ', 'Number')], poets.slice(0, 10).map((x) => ({ label: x.name, href: c.href(`${all}&vachanakaara=${x.id}`), value: x.count, text: c.n(x.count) })), 'kn')}${poets.length > 10 ? html`<p><a href="${c.href(`${all}&view=spread`)}">${c.t('ಎಲ್ಲ ವಚನಕಾರರು', 'All vachanakaras')}</a></p>` : ''}</section>
      ${family.length ? html`<section><h2>${c.t('ಇದರಂತೆಯೇ ಆರಂಭವಾಗುವ ಪದಗಳು', 'Words that begin the same way')}</h2><p class="chips" lang="kn">${family.map((f) => html`<a class="chip" href="${c.href(wordPath(f.word))}">${f.word} <span class="quiet">${c.n(f.count)}</span></a> `)}</p></section>` : ''}` }));
  });

  /** For the word sheet in the reader. */
  app.get('/words/:word', { preHandler: app.limit('suggest', 240, 60) }, async (req, reply) => {
    const p = site.corpus.profile(req.params.word);
    const word = p?.word ?? wordKey(req.params.word);
    return reply.send({ word, roman: romanize(word), count: p?.count ?? 0, docs: p?.docs ?? 0, meanings: (await meanings(site, word)).map((m) => ({ ...m, meaning: shorten(m.meaning, 400) })), url: req.c.href(wordPath(word)) });
  });

  // ---- Comparing words

  // ---- Spell checker

  const SPELL_LENGTH = 10000;
  const SPELL_WORDS = 100;
  /** Marks words that neither the texts nor the dictionary know. The text is never stored. */
  async function spell(req, reply) {
    const { c } = req;
    const { corpus } = site;
    const b = req.body ?? {};
    let text = String(b.text ?? '').replace(/\r\n?/g, '\n').slice(0, SPELL_LENGTH);
    const [from, to] = String(b.change ?? '').split(' ');
    if (to) text = replaceTokens(text, (word) => (wordKey(word) === from ? to : null)).join('');
    const unknown = new Map(); // word -> is it unknown
    let count = 0;
    const marked = replaceTokens(text, (word) => {
      if (!/^[\u0c85-\u0cde]/.test(word)) return null;
      count++;
      const key = wordKey(word);
      if (!unknown.has(key)) unknown.set(key, !corpus.spelt(key));
      return unknown.get(key) ? html`<mark>${word}</mark>` : null;
    });
    const words = [...unknown.keys()].filter((w) => unknown.get(w));
    const near = [];
    for (const w of words.slice(0, SPELL_WORDS)) {
      near.push([w, corpus.suggest(w, 5, true)]);
      await setImmediate(); // a long text must not hold up other visitors
    }
    reply.header('cache-control', 'no-store');
    return reply.page(layout(c, { title: c.t('ಕನ್ನಡ ಕಾಗುಣಿತ ಪರೀಕ್ಷೆ', 'Kannada spell checker'), description: c.t('ಕನ್ನಡ ಪಠ್ಯದ ಕಾಗುಣಿತವನ್ನು ಸಾಹಿತ್ಯದ ಪದಗಳು, ಪದಕೋಶ ಮತ್ತು ನಿಘಂಟಿನೊಂದಿಗೆ ಹೋಲಿಸಿ ನೋಡಿ.', 'Check the spelling of Kannada text against the words of the literature, the glossary and the dictionary.'), active: '/spell', noindex: req.method === 'POST', body: html`
      <header class="page-head"><h1>${c.t('ಕಾಗುಣಿತ ಪರೀಕ್ಷೆ', 'Spell checker')}</h1><p>${c.t('ಇಲ್ಲಿನ ಸಾಹಿತ್ಯ, ಪದಕೋಶ ಮತ್ತು ನಿಘಂಟಿನಲ್ಲಿ ಇಲ್ಲದ ಪದಗಳನ್ನು ಗುರುತಿಸುತ್ತದೆ. ನಿಮ್ಮ ಪಠ್ಯವನ್ನು ಉಳಿಸುವುದಿಲ್ಲ.', 'Marks words that are not in this literature, the glossary or the dictionary. Your text is not stored.')}</p></header>
      <form id="spell" class="stack" method="post" action="${c.href('/spell')}#result">
        <label class="field"><span>${c.t('ಕನ್ನಡ ಪಠ್ಯ', 'Kannada text')}</span><textarea name="text" lang="kn" rows="8" maxlength="${SPELL_LENGTH}" required spellcheck="false" data-ime>${text}</textarea></label>
        <button class="button">${c.t('ಪರೀಕ್ಷಿಸು', 'Check')}</button></form>
      ${req.method === 'POST' ? html`<section id="result"><h2>${!count ? c.t('ಕನ್ನಡ ಪದಗಳು ಕಾಣಲಿಲ್ಲ', 'No Kannada words found') : words.length ? c.t(`${c.n(count)} ಪದಗಳಲ್ಲಿ ಪರಿಚಯವಿಲ್ಲದ ${c.n(words.length)} ಪದಗಳು`, `${c.n(words.length)} unfamiliar ${words.length === 1 ? 'word' : 'words'} among ${c.n(count)}`) : c.t(`ಎಲ್ಲ ${c.n(count)} ಪದಗಳು ಪರಿಚಿತ`, `All ${c.n(count)} words are familiar`)}</h2>
        ${words.length ? html`<p class="quiet">${c.t('ಗುರುತಿಸಿದ ಪದ ತಪ್ಪೇ ಆಗಿರಬೇಕೆಂದಿಲ್ಲ. ಹೊಸ ಪದಗಳು ಮತ್ತು ಹೆಸರುಗಳು ಇಲ್ಲಿ ಇಲ್ಲದಿರಬಹುದು. ಬದಲಿಸಲು ಸಲಹೆಯನ್ನು ಒತ್ತಿ.', 'A marked word is not always wrong: modern words and names may be missing here. Press a suggestion to use it.')}</p>
        <p class="checked" lang="kn">${marked}</p>
        <dl class="spellings">${near.map(([w, close]) => html`<div><dt lang="kn">${w}</dt><dd>${close.length ? close.map((x) => html`<button class="chip" form="spell" name="change" value="${w} ${x}" lang="kn" aria-label="${c.t(`${w} ಬದಲು ${x}`, `Replace ${w} with ${x}`)}">${x}</button> `) : html`<span class="quiet">${c.t('ಸಲಹೆಗಳಿಲ್ಲ', 'No suggestions')}</span>`}</dd></div>`)}</dl>
        ${words.length > SPELL_WORDS ? html`<p class="quiet">${c.t(`ಮೊದಲ ${c.n(SPELL_WORDS)} ಪದಗಳಿಗೆ ಮಾತ್ರ ಸಲಹೆಗಳಿವೆ.`, `Suggestions are shown for the first ${SPELL_WORDS} words.`)}</p>` : ''}` : ''}</section>` : ''}` }));
  }
  if (site.literature.spellChecker) {
    app.get('/spell', spell);
    app.post('/spell', { preHandler: app.limit('spell', 30, 60) }, spell);
  }

  app.get('/ngram', async (req, reply) => {
    const { c, query } = req;
    const { corpus } = site;
    const list = [...new Set(squish(query.words ?? query.word ?? query.q).slice(0, 300).split(/\s*[,،;]\s*/).filter(Boolean))].slice(0, 4);
    const each = list.map((w) => {
      const found = corpus.search(w);
      return { word: w, found, ...corpus.distribution(found) };
    });
    const dated = corpus.centuries().filter((x) => each.some((e) => e.centuries.find((y) => y.century === x)?.tokens >= 1000));
    const top = Math.max(...each.flatMap((e) => e.centuries.filter((x) => x.tokens >= 1000).map((x) => x.rate)), 1e-9);
    const poets = [...corpus.poets.values()].filter((p) => p.tokens >= 3000).sort((a, b) => b.tokens - a.tokens).slice(0, 12);
    const topPoet = Math.max(...each.flatMap((e) => poets.map((p) => e.poets.find((x) => x.id === p.id)?.rate ?? 0)), 1e-9);
    const matrix = (caption, first, rows, max) => html`<div class="scroll"><table class="data matrix"><caption>${caption}</caption><thead><tr><th scope="col">${first}</th>${each.map((e) => html`<th scope="col" lang="kn">${e.word}</th>`)}</tr></thead><tbody>${rows.map(([label, values]) => html`<tr><th scope="row">${label}</th>${values.map((v) => html`<td class="num"><span class="track"><i style="width:${((v / max) * 100).toFixed(1)}%"></i></span>${c.d(v)}</td>`)}</tr>`)}</tbody></table></div>`;
    return reply.page(layout(c, { title: c.t('ಪದಗಳ ಬಳಕೆಯ ಹೋಲಿಕೆ', 'Compare words'), active: '/researches', noindex: list.length > 0, body: html`<h1>${c.t('ಪದಗಳ ಬಳಕೆಯ ಹೋಲಿಕೆ', 'Compare words')}</h1>${researchTabs(c, '/ngram')}
      <p class="lead">${c.t('ನಾಲ್ಕರವರೆಗೆ ಪದಗಳನ್ನು ಅಲ್ಪವಿರಾಮದಿಂದ ಬೇರ್ಪಡಿಸಿ ಬರೆಯಿರಿ. ಪಠ್ಯದ ಗಾತ್ರ ಬೇರೆ ಬೇರೆ ಇರುವುದರಿಂದ ೧೦,೦೦೦ ಪದಗಳಿಗೆ ಎಷ್ಟು ಬಾರಿ ಎಂದು ತೋರಿಸಲಾಗಿದೆ.', 'Write up to four words with commas between them. Texts differ in length, so the figures show uses per 10,000 words.')}</p>
      <form class="searchform">${searchField(c, { name: 'words', value: list.join(', '), label: c.t('ಪದಗಳು, ಅಲ್ಪವಿರಾಮದೊಂದಿಗೆ', 'Words, separated by commas'), suggest: false })}</form>
      ${!list.length ? html`<p>${c.t('ಆರಂಭಿಸಲು:', 'Start with:')} <a class="chip" lang="kn" href="${c.href(`/ngram?words=${encodeURIComponent(site.literature.examples.slice(0, 3).join(', '))}`)}">${site.literature.examples.slice(0, 3).join(', ')}</a></p>` : html`
      <dl class="figures">${each.map((e) => html`<div><dt lang="kn"><a href="${c.href(`/vachanas?vachana=${encodeURIComponent(e.word)}&view=spread`)}">${e.word}</a></dt><dd>${c.n(e.found.hits.length)}</dd></div>`)}</dl>
      ${matrix(c.t('ಶತಮಾನದ ಪ್ರಕಾರ, ೧೦,೦೦೦ ಪದಗಳಿಗೆ', 'By century, uses per 10,000 words'), c.t('ಶತಮಾನ', 'Century'), dated.map((x) => [c.t(`${c.n(x)}ನೇ ಶತಮಾನ`, `${x}th century`), each.map((e) => e.centuries.find((y) => y.century === x)?.rate ?? 0)]), top)}
      <p class="quiet">${c.t('ಕಾಲ ದಾಖಲಾದ ವಚನಕಾರರ ಪಠ್ಯ ಮಾತ್ರ ಸೇರಿದೆ, ಹಾಗಾಗಿ ಇದನ್ನು ಸೂಚಕವಾಗಿ ಮಾತ್ರ ಪರಿಗಣಿಸಿ.', 'Only vachanakaras with a recorded date are included, so take this as a hint, not as evidence.')}</p>
      ${matrix(c.t('ಹೆಚ್ಚು ಪಠ್ಯವಿರುವ ೧೨ ವಚನಕಾರರು, ೧೦,೦೦೦ ಪದಗಳಿಗೆ', 'The 12 vachanakaras with the most text, uses per 10,000 words'), c.t('ವಚನಕಾರ', 'Vachanakara'), poets.map((p) => [html`<span lang="kn">${p.name}</span>`, each.map((e) => e.poets.find((x) => x.id === p.id)?.rate ?? 0)]), topPoet)}`}` }));
  });
  app.get('/ngram/data', { preHandler: app.limit('search', 60, 60) }, async (req, reply) => {
    const word = squish(req.query.word ?? req.query.q).slice(0, 100);
    if (!word) return reply.code(400).send({ error: 'word is required' });
    const found = site.corpus.search(word);
    const { poets, centuries } = site.corpus.distribution(found);
    return reply.send({ word, total_count: found.hits.length, time_series: centuries.map((x) => ({ century: x.century, count: x.count, per_10000: x.rate })),
      vachanakaara_usage: poets.map((p) => ({ id: p.id, name: p.name, count: p.count })), related_words: site.corpus.collocates(found, { limit: 40 }).map((r) => ({ word: r.word, count: r.count })) });
  });
  app.get('/ngram/vachanas', { preHandler: app.limit('search', 60, 60) }, async (req, reply) => {
    const found = site.corpus.search(squish(req.query.word).slice(0, 100), 'exact', { poet: parseInt(req.query.vachanakaara_id, 10) || undefined });
    const hits = site.corpus.byVachana(found).slice(0, 100);
    const count = new Map(hits.map((h) => [h.id, h.count]));
    return reply.send((await db.byIds(VACHANAS, hits.map((h) => h.id))).map((v) => ({ id: v.id, vachanaid: v.vachanaid, text: verse(v.vachana), vachanakaara_name: v.poet, vachanakaara_id: v.vachanakaara_id, kw_count: count.get(v.id) })));
  });

  // ---- Phrases and poets

  app.get('/phrases', { preHandler: app.limit('phrases', 60, 60) }, async (req, reply) => {
    const { c, query } = req;
    const n = [2, 3, 4, 5].includes(Number(query.n)) ? Number(query.n) : 3;
    const poet = poetId(query.vachanakaara);
    const q = squish(query.q).slice(0, 80);
    const page = pageNumber(query);
    let list = site.corpus.phrases(n, poet);
    if (q) {
      const key = wordKey(q);
      const soft = fold(q);
      list = list.filter((p) => (isKannada(q) ? p.words.some((w) => w.startsWith(key)) : p.words.some((w) => fold(w).startsWith(soft))));
    }
    const rows = list.slice((page - 1) * 100, page * 100);
    return reply.page(layout(c, { title: c.t('ಮರುಕಳಿಸುವ ಪದಗುಚ್ಛಗಳು', 'Repeated phrases'), active: '/researches', body: html`<h1>${c.t('ಮರುಕಳಿಸುವ ಪದಗುಚ್ಛಗಳು', 'Repeated phrases')}</h1>${researchTabs(c, '/phrases')}
      <p class="lead">${c.t('ಕನಿಷ್ಠ ಮೂರು ಬಾರಿ, ಒಂದಕ್ಕಿಂತ ಹೆಚ್ಚು ವಚನಗಳಲ್ಲಿ ಒಂದೇ ಕ್ರಮದಲ್ಲಿ ಬಂದಿರುವ ಪದಗಳು.', 'Words that follow each other in the same order at least three times, in more than one vachana.')}</p>
      <form class="searchform"><input type="hidden" name="n" value="${n}">${searchField(c, { name: 'q', value: q, label: c.t('ಈ ಪದವಿರುವ ಗುಚ್ಛಗಳು', 'Phrases with this word'), suggest: false })}<div class="filters">${select('vachanakaara', c.t('ವಚನಕಾರ', 'Vachanakara'), poetOptions(c, c.t('ಎಲ್ಲರೂ', 'Everyone')), poet)}</div></form>
      ${segmented(c.t('ಪದಗಳ ಸಂಖ್ಯೆ', 'Number of words'), [2, 3, 4, 5].map((k) => [c.t(`${c.n(k)} ಪದಗಳು`, `${k} words`), c.with({ n: k, page: null }), k === n]))}
      <div class="results-head"><p class="count">${c.t(`${c.n(list.length)} ಪದಗುಚ್ಛಗಳು`, `${c.n(list.length)} phrases`)}</p></div>
      ${rows.length ? html`<div class="scroll"><table class="data"><thead><tr><th scope="col">${c.t('ಪದಗುಚ್ಛ', 'Phrase')}</th><th scope="col">${c.t('ಬಳಕೆ', 'Uses')}</th><th scope="col">${c.t('ವಚನಗಳು', 'Vachanas')}</th></tr></thead><tbody>${rows.map((p) => html`<tr><th scope="row" lang="kn"><a href="${c.href(`/vachanas?vachana=${encodeURIComponent(p.words.join(' '))}${poet ? `&vachanakaara=${poet}` : ''}`)}">${p.words.join(' ')}</a></th><td class="num"><span class="track"><i style="width:${((p.count / list[0].count) * 100).toFixed(0)}%"></i></span>${c.n(p.count)}</td><td class="num">${c.n(p.docs)}</td></tr>`)}</tbody></table></div>${pager(c, page, list.length, 100)}` : empty(c.t('ಪದಗುಚ್ಛ ಸಿಗಲಿಲ್ಲ', 'No repeated phrases'), c.t('ಕಡಿಮೆ ಪದಗಳ ಗುಚ್ಛ ಅಥವಾ ಬೇರೆ ವಚನಕಾರರನ್ನು ಆರಿಸಿ.', 'Choose a shorter phrase or another vachanakara.'))}` }));
  });

  app.get('/compare', async (req, reply) => {
    const { c, query } = req;
    const { corpus } = site;
    const most = [...corpus.poets.values()].sort((x, y) => y.tokens - x.tokens);
    const a = poetId(query.a) ?? most[0]?.id;
    const b = query.b === '' ? null : poetId(query.b) ?? (query.a ? null : most[1]?.id);
    if (!a) return reply.go('/researches');
    const name = (id) => corpus.poets.get(id)?.name;
    const other = b ? name(b) : c.t('ಉಳಿದ ಎಲ್ಲರು', 'Everyone else');
    const { more, less } = corpus.keyness(a, b, 40);
    const va = corpus.vocabulary(a);
    const vb = b && corpus.vocabulary(b);
    const side = (title, rows, id) => html`<section><h2 lang="kn">${title}</h2>${rows.length ? html`<table class="data"><thead><tr><th scope="col">${c.t('ಪದ', 'Word')}</th><th scope="col" lang="kn">${name(a)}</th><th scope="col" lang="kn">${other}</th><th scope="col"><abbr title="${c.t('ವ್ಯತ್ಯಾಸ ಆಕಸ್ಮಿಕವಲ್ಲ ಎಂಬುದರ ಖಚಿತತೆ. ೬.೬೩ಕ್ಕಿಂತ ಹೆಚ್ಚು ಎಂದರೆ ಶೇ. ೯೯', 'How sure we can be that the difference is not chance. Above 6.63 means 99%')}">G²</abbr></th></tr></thead><tbody>${rows.map((r) => html`<tr><th scope="row" lang="kn"><a href="${c.href(`/vachanas?vachana=${encodeURIComponent(r.word)}${id ? `&vachanakaara=${id}` : ''}`)}">${r.word}</a></th><td class="num">${c.d(r.rateA)}</td><td class="num">${c.d(r.rateB)}</td><td class="num">${c.n(Math.round(r.ll))}</td></tr>`)}</tbody></table>` : html`<p class="quiet">${c.t('ಗಣನೀಯ ವ್ಯತ್ಯಾಸವಿಲ್ಲ.', 'No clear difference.')}</p>`}</section>`;
    const figure = (kn, en, x, y) => html`<tr><th scope="row">${c.t(kn, en)}</th><td class="num">${x}</td>${vb ? html`<td class="num">${y}</td>` : ''}</tr>`;
    return reply.page(layout(c, { title: c.t('ವಚನಕಾರರ ಹೋಲಿಕೆ', 'Compare vachanakaras'), active: '/researches', wide: true, noindex: Boolean(query.a), body: html`<h1>${c.t('ವಚನಕಾರರ ಹೋಲಿಕೆ', 'Compare vachanakaras')}</h1>${researchTabs(c, '/compare')}
      <p class="lead">${c.t('ಒಬ್ಬರು ಇನ್ನೊಬ್ಬರಿಗಿಂತ ಸಾಂಖ್ಯಿಕವಾಗಿ ಹೆಚ್ಚು ಬಳಸುವ ಪದಗಳು. ಅಂಕಿಗಳು ೧೦,೦೦೦ ಪದಗಳಿಗೆ ಎಷ್ಟು ಬಾರಿ ಎಂದು ತೋರಿಸುತ್ತವೆ.', 'Words that one uses clearly more than the other. Figures are uses per 10,000 words.')}</p>
      <form class="filters">${select('a', c.t('ವಚನಕಾರ', 'Vachanakara'), poetOptions(c, '').slice(1), a)}${select('b', c.t('ಯಾರೊಂದಿಗೆ', 'Compared with'), poetOptions(c, c.t('ಉಳಿದ ಎಲ್ಲರು', 'Everyone else')), b)}<button class="button">${c.t('ಹೋಲಿಸು', 'Compare')}</button></form>
      <div class="scroll"><table class="data"><thead><tr><td></td><th scope="col" lang="kn">${name(a)}</th>${vb ? html`<th scope="col" lang="kn">${name(b)}</th>` : ''}</tr></thead><tbody>${figure('ವಚನಗಳು', 'Vachanas', c.n(va.docs), c.n(vb?.docs))}${figure('ಪದಗಳು', 'Words', c.n(va.tokens), c.n(vb?.tokens))}${figure('ಬೇರೆ ಬೇರೆ ಪದರೂಪಗಳು', 'Different word forms', c.n(va.types), c.n(vb?.types))}${figure('ಒಮ್ಮೆ ಮಾತ್ರ ಬಳಸಿದವು', 'Used only once', c.n(va.once), c.n(vb?.once))}${figure('ವಚನವೊಂದರಲ್ಲಿ ಸರಾಸರಿ ಪದಗಳು', 'Words in an average vachana', c.d(va.average), c.d(vb?.average))}</tbody></table></div>
      <div class="split">${side(c.t(`${c.u(name(a))} ಹೆಚ್ಚು ಬಳಸುವ ಪದಗಳು`, `Used more by ${c.u(name(a))}`), more, a)}${side(b ? c.t(`${c.u(name(b))} ಹೆಚ್ಚು ಬಳಸುವ ಪದಗಳು`, `Used more by ${c.u(name(b))}`) : c.t('ಉಳಿದವರು ಹೆಚ್ಚು ಬಳಸುವ ಪದಗಳು', 'Used more by everyone else'), less, b)}</div>` }));
  });

  // ---- Words people searched for

  // Sorting every searched word takes a third of a second, so the list is an hour old at most.
  let searched;
  app.get('/word_lists', async (req, reply) => {
    const { c } = req;
    const page = pageNumber(req.query);
    // Shown once at least three searches asked for it, so that a private slip never becomes public. An email address never shows.
    const where = "WHERE name > '' AND name NOT LIKE '%@%' AND exact_search_count + like_search_count >= 3";
    if (!searched || searched.until < Date.now()) searched = { until: Date.now() + 36e5, rows: db.all(`SELECT name, exact_search_count + like_search_count AS n FROM word_lists ${where} ORDER BY n DESC, name`) };
    const all = await searched.rows.catch((e) => { searched = null; throw e; });
    const total = all.length;
    const rows = all.slice((page - 1) * 100, page * 100);
    return reply.page(layout(c, { title: c.t('ಹುಡುಕಿದ ಪದಗಳು', 'Searched words'), body: html`<h1>${c.t('ಹುಡುಕಿದ ಪದಗಳು', 'Searched words')}</h1><p class="lead">${c.t('ಈ ತಾಣದಲ್ಲಿ ಜನರು ಹೆಚ್ಚು ಹುಡುಕಿರುವ ಪದಗಳು.', 'What people search for most on this site.')}</p>
      <div class="scroll"><table class="data"><thead><tr><th scope="col">${c.t('ಪದ', 'Word')}</th><th scope="col">${c.t('ಹುಡುಕಾಟಗಳು', 'Searches')}</th></tr></thead><tbody>${rows.map((r) => html`<tr><th scope="row" lang="kn"><a href="${c.href(`/vachanas?vachana=${encodeURIComponent(r.name)}`)}" rel="nofollow">${r.name}</a></th><td class="num">${c.n(r.n)}</td></tr>`)}</tbody></table></div>${pager(c, page, total, 100)}` }));
  });

  // ---- AI research, with the visitor's own key

  const aiPage = async (req, reply, result = {}) => {
    const { c } = req;
    reply.private = true;
    const { provider = 'anthropic', q = '', model } = { ...req.query, ...req.body };
    const saved = c.cookies.ai && site.open(c.cookies.ai);
    const now = PROVIDERS[provider] ? provider : 'anthropic';
    return reply.page(layout(c, { title: c.t('ಎಐ ಸಂಶೋಧನೆ', 'AI research'), noindex: true, active: '/researches', body: html`<h1>${c.t('ಎಐ ಸಂಶೋಧನೆ', 'AI research')}</h1>
      <p class="lead">${c.t('ಪ್ರಶ್ನೆ ಕೇಳಿ. ಅದಕ್ಕೆ ಹೊಂದುವ ೨೫ ವಚನಗಳನ್ನು ಆಧಾರವಾಗಿ ಕೊಟ್ಟು ನೀವು ಆರಿಸಿದ ಎಐ ಸೇವೆಯಿಂದ ಉತ್ತರ ಪಡೆಯಲಾಗುತ್ತದೆ. ಉತ್ತರದಲ್ಲಿ ತಪ್ಪುಗಳಿರಬಹುದು, ಕೆಳಗಿನ ವಚನಗಳೊಂದಿಗೆ ಹೋಲಿಸಿ ನೋಡಿ.', 'Ask a question. Up to 25 matching vachanas are sent with it to the AI service you choose. Answers can be wrong, so check them against the vachanas listed below.')}</p>
      <form method="post" action="${c.href('/vachanas/ai_search')}" class="stack" data-busy="${c.t('ಉತ್ತರ ಸಿದ್ಧವಾಗುತ್ತಿದೆ…', 'Preparing an answer…')}"><label class="field"><span>${c.t('ಪ್ರಶ್ನೆ', 'Question')}</span><textarea name="q" rows="3" required maxlength="1000" data-ime>${q}</textarea></label>
      <div class="filters"><label class="field"><span>${c.t('ಸೇವೆ ಮತ್ತು ಮಾದರಿ', 'Service and model')}</span><select name="model">${Object.entries(PROVIDERS).map(([id, p]) => html`<optgroup label="${p.name}">${p.models.map(([m, label]) => html`<option value="${id}|${m}"${`${id}|${m}` === (model ?? saved?.model ?? `${now}|${PROVIDERS[now].models[0][0]}`) ? html` selected` : ''}>${label}</option>`)}</optgroup>`)}</select></label>
      <label class="field"><span>${c.t('ನಿಮ್ಮ ಎಪಿಐ ಕೀ', 'Your API key')}</span><input type="password" name="key" autocomplete="off" maxlength="300"${saved?.key ? html` placeholder="${c.t('ಉಳಿಸಿದ ಕೀ ಬಳಸಲಾಗುತ್ತದೆ', 'Using the remembered key')}"` : html` required`}></label></div>
      <label class="check"><input type="checkbox" name="remember" value="1"${saved ? html` checked` : ''}> ${c.t('ಈ ಸಾಧನದಲ್ಲಿ ೩೦ ದಿನ ನೆನಪಿಡು (ಗೂಢಲಿಪಿಯಲ್ಲಿ)', 'Remember on this device for 30 days (encrypted)')}</label>
      <button class="button">${c.t('ಉತ್ತರ ಪಡೆಯಿರಿ', 'Get an answer')}</button></form>
      ${result.error ? html`<p class="notice notice-bad" role="alert">${result.error}</p>` : ''}
      ${result.answer ? html`<section><h2>${c.t('ಉತ್ತರ', 'Answer')}</h2><div class="prose answer">${result.answer.split(/\n{2,}/).map((p) => html`<p>${p.replace(/^#+\s*/gm, '').replaceAll('**', '')}</p>`)}</div></section>` : ''}
      ${result.sources?.length ? html`<section><h2>${c.t('ಆಧಾರ ವಚನಗಳು', 'Vachanas used')}</h2><ol class="verses">${result.sources.map((v) => html`<li class="verse-item"><a class="verse-link" href="${c.href(vachanaPath(v))}"><p class="verse-text" lang="kn">${verse(v.vachana)}</p></a><div class="verse-foot">${v.poet}</div></li>`)}</ol></section>` : ''}` }));
  };
  app.get('/vachanas/ai_search', aiPage);
  app.post('/vachanas/ai_search', { preHandler: app.limit('ai', 10, 60) }, async (req, reply) => {
    const { c, body } = req;
    const [provider, model] = String(body.model ?? '').split('|');
    const saved = c.cookies.ai && site.open(c.cookies.ai);
    const key = String(body.key ?? '').trim().slice(0, 300) || (saved?.model?.split('|')[0] === provider ? saved.key : '');
    const q = squish(body.q).slice(0, 1000);
    if (body.remember && key) reply.setCookie('ai', site.seal({ key, model: body.model }), 30 * 86400);
    else if (saved) reply.setCookie('ai', '');
    return aiPage(req, reply, await ask(site, { q, provider, model, key, t: c.t }));
  });
}
