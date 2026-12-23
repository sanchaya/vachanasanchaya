import { romanize, wordKey } from '../../src/kannada.js';

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const en = document.body.dataset.locale === 'en';
const t = (kn, english) => (en ? english : kn);
const base = en ? '/en' : '';
const number = new Intl.NumberFormat(en ? 'en-IN' : 'kn-IN-u-nu-knda');
/** el('p', { class: 'quiet' }, 'text', child) */
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (v === true) node.setAttribute(k, '');
    else if (v !== false && v !== null && v !== undefined) node.setAttribute(k, v);
  }
  node.append(...children.filter((c) => c !== null && c !== undefined));
  return node;
}
const store = {
  get(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } },
};
let toastTimer;
function toast(text) {
  $('.toast')?.remove();
  ($$('dialog[open]').at(-1) ?? document.body).append(el('p', { class: 'toast', role: 'status' }, text));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('.toast')?.remove(), 2600);
}
const copy = async (text) => { try { await navigator.clipboard.writeText(text); toast(t('ನಕಲಿಸಲಾಗಿದೆ', 'Copied')); } catch { toast(t('ನಕಲಿಸಲು ಆಗಲಿಲ್ಲ', 'Could not copy')); } };
/** Shows the button that reads aloud when the device has a Kannada voice. */
function readAloud(button, text) {
  if (!button || !globalThis.speechSynthesis) return;
  const voice = () => speechSynthesis.getVoices().find((v) => v.lang.replace('_', '-').startsWith('kn'));
  const offer = () => { button.hidden = !voice(); };
  offer();
  speechSynthesis.addEventListener?.('voiceschanged', offer);
  button.addEventListener('click', () => {
    if (speechSynthesis.speaking) { speechSynthesis.cancel(); button.setAttribute('aria-pressed', 'false'); return; }
    const say = new SpeechSynthesisUtterance(text);
    say.voice = voice(); say.lang = 'kn-IN'; say.rate = 0.85;
    say.onend = () => button.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-pressed', 'true');
    speechSynthesis.speak(say);
  });
}
globalThis.speechSynthesis && addEventListener('pagehide', () => speechSynthesis.cancel());
const send = async (url, data) => {
  const r = await fetch(base + url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data ?? {}) });
  if (!r.ok) throw new Error(r.status);
  return r.json();
};

// ---- Appearance

for (const box of $$('[data-theme-choice]')) {
  box.hidden = false;
  const now = document.documentElement.dataset.theme ?? 'auto';
  for (const input of $$('input', box)) {
    input.checked = input.value === now;
    input.addEventListener('change', () => {
      try { localStorage.setItem('theme', input.value); } catch { /* storage is off */ }
      if (input.value === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = input.value;
    });
  }
}

// ---- Typing in Kannada

const LAYOUTS = [['kn-transliteration', t('ಇಂಗ್ಲಿಷ್ ಅಕ್ಷರಗಳಿಂದ (namaskara)', 'By sound (namaskara)')], ['kn-inscript2', 'InScript 2'], ['kn-inscript', 'InScript'], ['kn-kgp', 'KGP / Nudi']];
const typing = { on: store.get('typing') === true, layout: LAYOUTS.some(([id]) => id === store.get('layout')) ? store.get('layout') : 'kn-transliteration' };
const typed = new Map();
async function applyTyping() {
  for (const [field, { key, off }] of typed) {
    off?.();
    typed.get(field).off = null;
    key.setAttribute('aria-pressed', typing.on);
  }
  if (!typing.on) return;
  const { attach } = await import('./ime.js');
  for (const [field, state] of typed) state.off ??= await attach(field, typing.layout);
}
// Phones have their own Kannada keyboards.
if (matchMedia('(pointer: fine)').matches) {
  for (const field of $$('[data-ime]')) {
    const key = el('button', { type: 'button', class: 'key', 'aria-pressed': 'false', title: 'Ctrl+M', 'aria-label': t('ಕನ್ನಡದಲ್ಲಿ ಬರೆ', 'Type in Kannada'), onclick() { typing.on = !typing.on; store.set('typing', typing.on); applyTyping(); field.focus(); } }, 'ಅ');
    field.closest('.field')?.classList.add('typed');
    field.after(key);
    typed.set(field, { key });
  }
  if (typed.size) {
    if (typing.on) applyTyping();
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'm' && typed.has(document.activeElement)) { e.preventDefault(); typing.on = !typing.on; store.set('typing', typing.on); applyTyping(); }
    });
    const pick = el('select', { 'aria-label': t('ಕನ್ನಡ ಕೀಲಿಮಣೆ', 'Kannada keyboard'), onchange() { typing.layout = pick.value; typing.on = true; store.set('typing', true); store.set('layout', pick.value); applyTyping(); } }, ...LAYOUTS.map(([id, name]) => el('option', { value: id, selected: id === typing.layout }, name)));
    $('.foot-in').append(el('label', { class: 'field' }, el('span', {}, t('ಕನ್ನಡ ಕೀಲಿಮಣೆ (Ctrl+M)', 'Kannada keyboard (Ctrl+M)')), pick));
  }
}

// ---- Suggestions while typing

$$('[data-suggest]').forEach((input, n) => {
  const list = el('ul', { class: 'suggest', role: 'listbox', id: `suggest-${n}`, hidden: true, 'aria-label': t('ಸಲಹೆಗಳು', 'Suggestions') });
  input.parentElement.append(list);
  for (const [k, v] of [['role', 'combobox'], ['aria-autocomplete', 'list'], ['aria-expanded', 'false'], ['aria-controls', list.id]]) input.setAttribute(k, v);
  let at = -1;
  let timer;
  let asked = 0;
  const close = () => { list.hidden = true; at = -1; asked++; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); };
  const choose = (word) => { input.value = word; close(); input.form.requestSubmit(); };
  input.addEventListener('input', () => {
    clearTimeout(timer);
    const q = input.value.trim();
    if (!q || q.includes(' ')) { close(); return; }
    timer = setTimeout(async () => {
      const mine = ++asked;
      const words = await fetch(`${input.dataset.suggest}?counts=1&q=${encodeURIComponent(q)}`).then((r) => (r.ok ? r.json() : [])).catch(() => []);
      if (mine !== asked || document.activeElement !== input) return;
      at = -1;
      list.replaceChildren(...words.map((w, i) => el('li', { role: 'option', id: `suggest-${n}-${i}`, 'aria-selected': 'false', onmousedown(e) { e.preventDefault(); choose(w.word); } }, el('span', { lang: 'kn' }, w.word), el('span', { class: 'roman' }, w.roman), el('span', { class: 'num' }, number.format(w.count)))));
      list.hidden = !words.length;
      input.setAttribute('aria-expanded', String(words.length > 0));
    }, 120);
  });
  input.addEventListener('keydown', (e) => {
    if (list.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key === 'Enter' && at >= 0) { e.preventDefault(); choose($('[lang]', list.children[at]).textContent); return; }
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    list.children[at]?.setAttribute('aria-selected', 'false');
    at = (at + step + list.children.length + (at < 0 && step < 0 ? 1 : 0)) % list.children.length;
    list.children[at].setAttribute('aria-selected', 'true');
    input.setAttribute('aria-activedescendant', list.children[at].id);
  });
  input.addEventListener('blur', close);
});

// ---- Keys

document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, select, dialog, [contenteditable], .scroll')) return;
  if (e.key === '/') {
    e.preventDefault();
    const field = $('input[type="search"]');
    if (field) { field.focus(); field.select(); } else location.href = $('[data-search]').href;
  }
  const turn = { ArrowLeft: 'prev', ArrowRight: 'next' }[e.key];
  if (turn && $('.reader')) $(`.turn a[rel="${turn}"]`)?.click();
});

// ---- Saved texts, in named lists on this device

const LISTS = 'vachana_categories';
function lists() {
  const saved = store.get(LISTS);
  const old = store.get('vachana_bookmarks');
  const categories = saved?.categories && typeof saved.categories === 'object' ? saved.categories : { default: Array.isArray(old) ? old : [] };
  for (const [k, v] of Object.entries(categories)) categories[k] = [...new Set((Array.isArray(v) ? v : []).map((x) => Number(x?.id ?? x)).filter(Number.isInteger))];
  return { default: [], ...categories };
}
const keep = (all) => store.set(LISTS, { version: 2, categories: all }) || toast(t('ಈ ಬ್ರೌಸರ್ ಉಳಿಸಲು ಬಿಡುತ್ತಿಲ್ಲ', 'This browser does not allow saving'));
const isSaved = (id) => Object.values(lists()).some((l) => l.includes(id));
const showSaved = (root = document) => $$('[data-save]', root).forEach((b) => b.setAttribute('aria-pressed', isSaved(Number(b.dataset.save))));
document.addEventListener('click', (e) => {
  const button = e.target.closest('[data-save]');
  if (!button) return;
  const id = Number(button.dataset.save);
  const all = lists();
  const had = isSaved(id);
  if (had) for (const k of Object.keys(all)) all[k] = all[k].filter((x) => x !== id);
  else all[$('[data-saved] select')?.value ?? 'default'].push(id);
  keep(all);
  showSaved();
  offline();
  toast(had ? t('ಪಟ್ಟಿಯಿಂದ ತೆಗೆಯಲಾಗಿದೆ', 'Removed from saved') : t('ಉಳಿಸಲಾಗಿದೆ', 'Saved'));
});
showSaved();

/** Stores the saved list and its texts, so that sw.js can show them without a connection. */
async function storeSaved() {
  if (!globalThis.caches || !navigator.serviceWorker) return;
  await navigator.serviceWorker.register('/sw.js');
  const page = $('a[href$="/saved"]').href;
  const loaded = performance.getEntriesByType('resource').map((r) => r.name).filter((u) => ['/assets/', '/icons/'].some((p) => u.startsWith(location.origin + p)));
  const texts = Object.values(lists()).filter((ids) => ids.length).map((ids) => `${page}?ids=${ids.slice(0, 500).join(',')}`);
  const urls = new Set([page, ...texts, ...loaded]);
  const saved = await caches.open('saved');
  for (const url of urls) {
    const r = await fetch(url, { credentials: 'omit' });
    if (r.ok) await saved.put(url, r);
  }
  for (const r of await saved.keys()) if (!urls.has(r.url)) await saved.delete(r);
}
const offline = () => storeSaved().catch(() => {}); // the site works without it

const savedBox =$('[data-saved]');
if (savedBox) {
  const label = (k) => (k === 'default' ? t('ಮುಖ್ಯ ಪಟ್ಟಿ', 'Main list') : k);
  const name = (was = '') => {
    const n = prompt(t('ಪಟ್ಟಿಯ ಹೆಸರು', 'Name of the list'), was)?.trim().slice(0, 60);
    if (!n || n === '__proto__' || (n !== was && n in lists())) { if (n) toast(t('ಈ ಹೆಸರಿನ ಪಟ್ಟಿ ಈಗಾಗಲೇ ಇದೆ', 'There is already a list with this name')); return null; }
    return n;
  };
  let open = 'default';
  const draw = async () => {
    const all = lists();
    if (!(open in all)) open = 'default';
    const ids = all[open];
    const button = (text, onclick, plain = true) => el('button', { type: 'button', class: `button${plain ? ' button-plain' : ''}`, onclick }, text);
    const pick = el('select', { onchange() { open = pick.value; draw(); } }, ...Object.keys(all).map((k) => el('option', { value: k, selected: k === open }, `${label(k)} (${number.format(all[k].length)})`)));
    const file = el('input', { type: 'file', accept: '.json,application/json', hidden: true, async onchange() {
      try {
        const data = JSON.parse(await file.files[0].text());
        const from = data.categories ?? { default: Array.isArray(data) ? data : data.ids };
        const into = lists();
        for (const [k, v] of Object.entries(from)) if (k !== '__proto__') into[k] = [...new Set([...(into[k] ?? []), ...v.map((x) => Number(x?.id ?? x)).filter(Number.isInteger)])];
        keep(into); draw(); toast(t('ಪಟ್ಟಿ ಸೇರಿಸಲಾಗಿದೆ', 'List added'));
      } catch { toast(t('ಈ ಕಡತ ಓದಲು ಆಗಲಿಲ್ಲ', 'This file could not be read')); }
    } });
    const tools = el('div', { class: 'actions' },
      button(t('ಹೊಸ ಪಟ್ಟಿ', 'New list'), () => { const n = name(); if (n) { const a = lists(); a[n] = []; keep(a); open = n; draw(); } }),
      open !== 'default' && button(t('ಹೆಸರು ಬದಲಿಸು', 'Rename'), () => { const n = name(open); if (n && n !== open) { const a = lists(); a[n] = a[open]; delete a[open]; keep(a); open = n; draw(); } }) || null,
      open !== 'default' && button(t('ಪಟ್ಟಿ ಅಳಿಸು', 'Delete list'), () => { if (confirm(t('ಈ ಪಟ್ಟಿಯನ್ನು ಅಳಿಸಬೇಕೇ?', 'Delete this list?'))) { const a = lists(); delete a[open]; keep(a); draw(); } }) || null,
      button(t('ಡೌನ್‌ಲೋಡ್', 'Download'), () => { const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify({ version: 2, categories: lists() })], { type: 'application/json' })), download: 'saved.json' }); a.click(); URL.revokeObjectURL(a.href); }),
      button(t('ಕಡತದಿಂದ ಸೇರಿಸು', 'Add from file'), () => file.click()), file,
      ids.length ? el('a', { class: 'button button-plain', href: `${base}/vachanas/export_bibtex?ids=${ids.slice(0, 500).join(',')}` }, 'BibTeX') : null);
    const results = el('ul', { class: 'verses' });
    savedBox.replaceChildren(el('div', { class: 'stack' }, el('label', { class: 'field narrow' }, el('span', {}, t('ಪಟ್ಟಿ', 'List')), pick), tools), results);
    if (!ids.length) { results.replaceWith(el('div', { class: 'empty' }, el('h2', {}, savedBox.dataset.emptyTitle), el('p', {}, t('ಓದುವಾಗ ಪುಟಗುರುತಿನ ಚಿಹ್ನೆ ಒತ್ತಿದರೆ ಇಲ್ಲಿ ಸೇರುತ್ತದೆ.', 'Press the bookmark while reading and it appears here.')))); return; }
    // shortcut: the first 500 of a list are shown, add pages when someone saves more
    const r = await fetch(`${location.pathname}?ids=${ids.slice(0, 500).join(',')}`).catch(() => null);
    if (!r?.ok) { results.replaceWith(el('p', { class: 'notice notice-bad' }, t('ಪಠ್ಯ ತರಲು ಆಗಲಿಲ್ಲ. ಸಂಪರ್ಕ ಪರಿಶೀಲಿಸಿ.', 'The texts could not be fetched. Check your connection.'))); return; }
    results.innerHTML = await r.text();
    showSaved(results);
    offline();
  };
  draw();
}

// ---- Lists: a vachana opens over its list, and more can be added at the end

/** The part of a page that can be shown inside another. Without an answer the link is followed. */
async function partOf(link) {
  const r = await fetch(`${link.href}${link.href.includes('?') ? '&' : '?'}part=1`).catch(() => null);
  if (r?.ok) return r.text();
  location.href = link.href;
  return null;
}
async function openOver(link, label, kind) {
  const part = await partOf(link);
  if (part === null) return null;
  const sheet = el('dialog', { class: `sheet reading ${kind}`, 'aria-label': label, onclose() { sheet.remove(); globalThis.speechSynthesis?.cancel(); }, onclick(x) { if (x.target === sheet) sheet.close(); } });
  sheet.innerHTML = part;
  sheet.prepend(el('button', { type: 'button', class: 'round close', 'aria-label': t('ಮುಚ್ಚು', 'Close'), onclick: () => sheet.close() }, '✕'));
  document.body.append(sheet);
  sheet.showModal();
  return sheet;
}
/** Makes the buttons of a vachana that was brought into the page work. */
function wireVachana(root) {
  const verse = $('[data-verse]', root);
  showSaved(root);
  readAloud($('[data-speak]', root), verse.textContent);
  $('[data-copy-verse]', root).addEventListener('click', () => copy(`${verse.textContent}\n\n${verse.dataset.poet}\n${verse.dataset.url}`));
}
// On a wide screen the whole vachana stays beside the lines that have the word.
const beside = $('.beside aside');
const wideEnough = matchMedia('(min-width: 1000px)');
async function readBeside(link) {
  for (const a of $$('.lines a[aria-current]')) a.removeAttribute('aria-current');
  link.setAttribute('aria-current', 'true');
  const part = await partOf(link);
  if (part === null || !link.hasAttribute('aria-current')) return; // another line was chosen meanwhile
  globalThis.speechSynthesis?.cancel();
  beside.innerHTML = part;
  beside.hidden = false;
  wireVachana(beside);
  const m = $('mark', beside);
  beside.scrollTop = m ? m.offsetTop - beside.clientHeight / 2 : 0;
}
if (beside && wideEnough.matches && $('.lines a')) readBeside($('.lines a'));
document.addEventListener('click', async (e) => {
  const link = e.target.closest('.verse-link, .kwic th a, .lines a, [data-cite]');
  if (!link || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || !getSelection().isCollapsed) return;
  e.preventDefault();
  if (link.matches('[data-cite]')) { const cites = await openOver(link, t('ಉಲ್ಲೇಖ', 'Citation'), 'cites'); if (cites) copyButtons(cites); return; }
  if (beside && wideEnough.matches && link.matches('.lines a')) { readBeside(link); return; }
  const sheet = await openOver(link, t('ವಚನ', 'Vachana'), '');
  if (!sheet) return;
  wireVachana(sheet);
  $('mark', sheet)?.scrollIntoView({ block: 'nearest' });
});
// Vachanas differ in length. In two columns each one starts right below the one above it.
const packing = new ResizeObserver((entries) => { for (const { target } of entries) target.style.setProperty('--rows', Math.ceil(target.offsetHeight) + 12); });
function pack() {
  for (const list of $$('.page-wide .verses')) { list.classList.add('packed'); for (const li of list.children) packing.observe(li); }
}
pack();
function offerMore() {
  const pager = $('.verses + .pager');
  const next = pager && $('a[rel="next"]', pager);
  if (!next) return;
  const button = el('button', { type: 'button', class: 'button button-plain more', async onclick() {
    button.disabled = true;
    const r = await fetch(next.href).catch(() => null);
    if (!r?.ok) { location.href = next.href; return; }
    const page = new DOMParser().parseFromString(await r.text(), 'text/html');
    const items = $$('.verses > li', $('.verses + .pager', page)?.parentElement ?? page);
    $('.verses', pager.parentElement).append(...items);
    pager.replaceWith($('.verses + .pager', page) ?? '');
    button.remove();
    showSaved();
    pack();
    items[0]?.querySelector('a').focus({ preventScroll: true });
    offerMore();
  } }, t('ಇನ್ನಷ್ಟು ತೋರಿಸು', 'Show more'));
  pager.prepend(button);
}
offerMore();

// ---- Reading

const reader = $('.reader[data-vachana]');
if (reader) {
  const verse = $('#verse');
  const original = verse.innerHTML;
  const plain = verse.textContent;
  let script = 'kn';
  let notes = [];
  const drawScript = () => {
    if (script === 'kn') { verse.innerHTML = original; verse.lang = 'kn'; markNotes(); } else {
      verse.replaceChildren(...plain.split('\n').flatMap((line, i) => {
        const latin = el('span', { class: script === 'both' ? 'latin' : '', lang: 'kn-Latn' }, romanize(line));
        return [i ? '\n' : '', ...(script === 'both' && line.trim() ? [line, '\n'] : []), latin];
      }));
    }
    verse.classList.toggle('words', script === 'kn');
  };
  const scripts = $('[data-script]');
  scripts.hidden = false;
  for (const input of $$('input', scripts)) {
    input.addEventListener('change', () => { script = input.value; store.set('script', script); drawScript(); });
    if (input.value === store.get('script')) { input.checked = true; script = input.value; }
  }
  const SIZES = [0.8, 1, 1.2, 1.45, 1.75];
  let size = SIZES.includes(store.get('size')) ? store.get('size') : 1;
  const resize = () => verse.style.setProperty('--reading', size);
  for (const b of $$('[data-size]')) { b.hidden = false; b.addEventListener('click', () => { size = SIZES[Math.min(4, Math.max(0, SIZES.indexOf(size) + Number(b.dataset.size)))]; store.set('size', size); resize(); }); }
  resize();

  readAloud($('[data-speak]'), plain);

  const copyVerse = $('[data-copy-verse]');
  copyVerse.hidden = false;
  copyVerse.addEventListener('click', () => copy(`${verse.textContent}\n\n${$('.reader-head p:last-child a').textContent}\n${$('link[rel=canonical]').href}`));
  const share = $('[data-share]');
  share.hidden = false;
  share.addEventListener('click', () => { const url = $('link[rel=canonical]').href; if (navigator.share) navigator.share({ title: document.title, url }).catch(() => {}); else copy(url); });

  // One word: its meaning and use
  const card = el('div', { class: 'card', popover: 'auto', role: 'dialog', 'aria-label': t('ಪದದ ವಿವರ', 'About this word') });
  document.body.append(card);
  card.addEventListener('toggle', (e) => { if (e.newState === 'closed') globalThis.CSS?.highlights?.delete('word'); });
  const place = (box) => {
    card.showPopover();
    const h = card.offsetHeight;
    const w = card.offsetWidth;
    card.style.left = `${Math.min(innerWidth - w - 12, Math.max(12, box.left + box.width / 2 - w / 2))}px`;
    card.style.top = `${box.bottom + h + 12 < innerHeight ? box.bottom + 8 : Math.max(12, box.top - h - 8)}px`;
  };
  const wordAt = (x, y) => {
    const p = document.caretPositionFromPoint?.(x, y);
    const r = p ? null : document.caretRangeFromPoint?.(x, y);
    const node = p?.offsetNode ?? r?.startContainer;
    const at = p?.offset ?? r?.startOffset;
    if (node?.nodeType !== 3 || !verse.contains(node)) return null;
    const part = /[\p{L}\p{M}\p{N}\u200c\u200d]/u;
    let a = at; let b = at;
    while (a > 0 && part.test(node.data[a - 1])) a--;
    while (b < node.data.length && part.test(node.data[b])) b++;
    if (a === b) return null;
    const range = document.createRange();
    range.setStart(node, a); range.setEnd(node, b);
    return range;
  };
  verse.addEventListener('click', async (e) => {
    const noted = e.target.closest('.noted');
    if (noted) { $(`#note-${noted.dataset.note}`)?.scrollIntoView({ block: 'center' }); return; }
    if (script !== 'kn' || !getSelection().isCollapsed) return;
    const range = wordAt(e.clientX, e.clientY);
    if (!range) return;
    const w = await fetch(`${base}/words/${encodeURIComponent(wordKey(range.toString()))}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (!w) return;
    if (globalThis.Highlight) CSS.highlights.set('word', new Highlight(range));
    card.replaceChildren(el('h2', { lang: 'kn' }, w.word), el('p', { class: 'roman' }, w.roman),
      ...(w.meanings.length ? w.meanings.slice(0, 4).map((m) => el('div', {}, el('p', { class: 'meaning', lang: 'kn' }, m.word !== w.word ? `${m.word}: ` : '', m.meaning), m.source ? el('p', { class: 'quiet' }, m.source) : null)) : [el('p', { class: 'quiet' }, t('ಪದಕೋಶದಲ್ಲಿ ಅರ್ಥ ಇಲ್ಲ.', 'No meaning in the glossary yet.'))]),
      el('p', {}, t(`${number.format(w.docs)} ಪಠ್ಯಗಳಲ್ಲಿ ${number.format(w.count)} ಬಾರಿ`, `${number.format(w.count)} times in ${number.format(w.docs)} texts`)),
      el('p', {}, el('a', { class: 'button button-plain', href: w.url }, t('ಪೂರ್ಣ ವಿವರ', 'Full profile'))));
    place(range.getBoundingClientRect());
  });
  $('[data-hint]').hidden = false;

  // Notes on a passage
  const signed = Boolean(reader.dataset.signed);
  const list = $('[data-notes-list]');
  const help = list.innerHTML;
  const markNotes = () => {
    for (const n of notes) {
      if (n.start === null) continue;
      let at = 0;
      const parts = [];
      const walk = document.createTreeWalker(verse, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) { parts.push([walk.currentNode, at]); at += walk.currentNode.data.length; }
      for (const [node, from] of parts) {
        const a = Math.max(0, n.start - from); const b = Math.min(node.data.length, n.end - from);
        if (a >= b) continue;
        const piece = a ? node.splitText(a) : node;
        if (b - a < piece.data.length) piece.splitText(b - a);
        const span = el('span', { class: 'noted', 'data-note': n.id });
        piece.replaceWith(span); span.append(piece);
      }
    }
  };
  const drawNotes = () => {
    if (!notes.length) { list.innerHTML = help; return; }
    list.replaceChildren(el('ul', { class: 'comments' }, ...notes.map((n) => el('li', { id: `note-${n.id}` }, el('blockquote', { lang: 'kn' }, n.quote), n.body ? el('p', {}, n.body) : null,
      el('p', { class: 'quiet' }, [n.mine ? t('ನೀವು', 'You') : n.author, n.date, n.visibility === 'private' ? t('ಖಾಸಗಿ', 'private') : n.status === 'pending' ? t('ಒಪ್ಪಿಗೆಗೆ ಕಾಯುತ್ತಿದೆ', 'waiting for approval') : null, n.start === null ? t('ಪಠ್ಯ ಬದಲಾಗಿದೆ', 'the text has changed') : null].filter(Boolean).join(', ')),
      n.can ? el('div', { class: 'actions' }, n.mine ? el('button', { type: 'button', class: 'button button-plain', onclick: () => write(n) }, t('ತಿದ್ದು', 'Edit')) : null, el('button', { type: 'button', class: 'button button-plain button-danger', async onclick() { if (confirm(t('ಈ ಟಿಪ್ಪಣಿ ಅಳಿಸಬೇಕೇ?', 'Delete this note?'))) { await send(`/notes/${n.id}/delete`).catch(failed); loadNotes(); } } }, t('ಅಳಿಸು', 'Delete'))) : null))));
  };
  const failed = () => toast(t('ಉಳಿಸಲು ಆಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.', 'That did not work. Please try again.'));
  const loadNotes = async () => {
    notes = await fetch(`${base}/vachanas/${reader.dataset.vachana}/notes`).then((r) => (r.ok ? r.json() : [])).catch(() => []);
    if (script === 'kn') drawScript();
    drawNotes();
    if (location.hash.startsWith('#note-')) document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: 'center' });
  };
  const write = (n) => {
    const body = el('textarea', { rows: 4, maxlength: 5000 });
    body.value = n.body ?? '';
    const shared = el('input', { type: 'checkbox' });
    shared.checked = n.visibility === 'public';
    const sheet = el('dialog', { class: 'sheet', 'aria-label': t('ಟಿಪ್ಪಣಿ', 'Note'), onclose() { sheet.remove(); } },
      el('form', { class: 'stack', async onsubmit(e) {
        e.preventDefault();
        const data = { body: body.value, visibility: shared.checked ? 'public' : 'private' };
        try { await (n.id ? send(`/notes/${n.id}`, data) : send('/notes', { ...data, vachana_id: Number(reader.dataset.vachana), start: n.start, end: n.end })); sheet.close(); loadNotes(); toast(t('ಉಳಿಸಲಾಗಿದೆ', 'Saved')); } catch { failed(); }
      } }, el('blockquote', { lang: 'kn' }, n.quote), el('label', { class: 'field' }, el('span', {}, t('ಟಿಪ್ಪಣಿ (ಖಾಲಿ ಬಿಟ್ಟರೆ ಸಾಲಿಗೆ ಗುರುತು ಮಾತ್ರ)', 'Note (leave empty to only underline)')), body), el('label', { class: 'check' }, shared, t('ಎಲ್ಲರಿಗೂ ತೋರಿಸು', 'Share with everyone')),
      el('div', { class: 'actions' }, el('button', { class: 'button' }, t('ಉಳಿಸು', 'Save')), el('button', { type: 'button', class: 'button button-plain', onclick: () => sheet.close() }, t('ರದ್ದು', 'Cancel')))));
    document.body.append(sheet);
    sheet.showModal();
    body.focus();
  };
  const pick = el('button', { type: 'button', class: 'button pick', hidden: true }, signed ? t('ಟಿಪ್ಪಣಿ ಬರೆ', 'Add note') : t('ಟಿಪ್ಪಣಿ ಬರೆಯಲು ಪ್ರವೇಶಿಸಿ', 'Sign in to add a note'));
  document.body.append(pick);
  let chosen;
  document.addEventListener('selectionchange', () => {
    const s = getSelection();
    const r = s.rangeCount && !s.isCollapsed ? s.getRangeAt(0) : null;
    if (!r || script !== 'kn' || !verse.contains(r.commonAncestorContainer)) { pick.hidden = true; return; }
    const before = document.createRange();
    before.setStart(verse, 0); before.setEnd(r.startContainer, r.startOffset);
    const raw = r.toString();
    const quote = raw.trim();
    if (!quote) { pick.hidden = true; return; }
    const start = before.toString().length + raw.indexOf(quote);
    chosen = { start, end: start + quote.length, quote };
    const box = r.getBoundingClientRect();
    pick.hidden = false;
    pick.style.left = `${Math.max(12, Math.min(innerWidth - pick.offsetWidth - 12, box.left + box.width / 2 - pick.offsetWidth / 2)) + scrollX}px`;
    pick.style.top = `${box.bottom + scrollY + 10}px`;
  });
  pick.addEventListener('mousedown', (e) => e.preventDefault());
  pick.addEventListener('click', () => { pick.hidden = true; if (signed) write(chosen); else location.href = `${base}/login?next=${encodeURIComponent(location.pathname.replace(/^\/en(?=\/)/, ''))}`; });
  drawScript();
  loadNotes();
}

// ---- Small helpers

// The searched word starts in the middle, however narrow the screen is.
for (const box of $$('.scroll')) {
  if (box.scrollWidth > box.clientWidth) box.tabIndex = 0; // so that the arrow keys can scroll it
  const word = $('.kwic mark', box);
  if (word) box.scrollLeft += word.getBoundingClientRect().left + word.offsetWidth / 2 - box.getBoundingClientRect().left - box.clientWidth / 2;
}

document.addEventListener('click', async (e) => {
  const another = e.target.closest('[data-another]');
  if (another) {
    e.preventDefault();
    const r = await fetch(`${another.href}?part=1`).catch(() => null);
    if (r?.ok) { $('[data-today]').outerHTML = await r.text(); $('[data-another]').focus(); } else location.href = another.href;
  }
});
function copyButtons(root = document) {
  for (const b of $$('[data-copy]', root)) { b.hidden = false; b.addEventListener('click', () => copy(b.parentElement.querySelector('pre, .answer').textContent.trim())); }
}
copyButtons();
for (const s of $$('select[data-submit]')) s.addEventListener('change', () => s.form.requestSubmit());
for (const f of $$('form')) {
  let dirty = false;
  if ('guard' in f.dataset) {
    f.addEventListener('input', () => { dirty = true; });
    addEventListener('beforeunload', (e) => { if (dirty) e.preventDefault(); });
  }
  f.addEventListener('submit', (e) => {
    if (f.dataset.confirm && !confirm(f.dataset.confirm)) { e.preventDefault(); return; }
    dirty = false;
    if ('busy' in f.dataset) f.setAttribute('aria-busy', 'true');
  });
}
addEventListener('pageshow', () => $$('form[aria-busy]').forEach((f) => f.removeAttribute('aria-busy')));
for (const input of $$('[data-into]')) input.addEventListener('change', async () => { document.getElementById(input.dataset.into).value = await input.files[0]?.text() ?? ''; });
const pay = $('[data-razorpay]');
if (pay) { const s = el('script', { src: 'https://checkout.razorpay.com/v1/payment-button.js', async: true, 'data-payment_button_id': pay.dataset.razorpay }); pay.append(s); }
const { analytics } = document.body.dataset;
if (analytics) {
  globalThis.dataLayer = [];
  globalThis.gtag = function gtag() { dataLayer.push(arguments); }; // the tag reads this exact object
  gtag('js', new Date()); gtag('config', analytics);
  document.head.append(el('script', { async: true, src: `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(analytics)}` }));
}
