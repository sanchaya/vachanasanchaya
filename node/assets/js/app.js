import { SCRIPTS, fold, inScript, romanize, wordKey } from '../../src/kannada.js';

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
  node.append(...children.flat().filter((c) => c !== null && c !== undefined));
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

const themes = $$('[data-theme-choice] input');
const showTheme = () => { for (const input of themes) input.checked = input.value === (document.documentElement.dataset.theme ?? 'auto'); };
for (const input of themes) {
  input.closest('[data-theme-choice]').hidden = false;
  input.addEventListener('change', () => {
    try { localStorage.setItem('theme', input.value); } catch { /* storage is off */ }
    if (input.value === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = input.value;
    showTheme();
  });
}
showTheme();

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
    $('.foot-about').before(el('label', { class: 'field' }, el('span', {}, t('ಕನ್ನಡ ಕೀಲಿಮಣೆ (Ctrl+M)', 'Kannada keyboard (Ctrl+M)')), pick));
  }
}

// ---- Suggestions while typing

let boxes = 0;
/** Turns a field into a box with a list to choose from. show(items, at) opens the list; each item is { word, roman, count }. */
function combobox(input, label, choose) {
  const id = `suggest-${boxes++}`;
  const list = el('ul', { class: 'suggest', role: 'listbox', id, hidden: true, 'aria-label': label });
  for (const [k, v] of [['role', 'combobox'], ['aria-autocomplete', 'list'], ['aria-expanded', 'false'], ['aria-controls', id]]) input.setAttribute(k, v);
  let items = [];
  let at = -1;
  const close = () => { list.hidden = true; at = -1; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); };
  const move = (to) => {
    list.children[at]?.setAttribute('aria-selected', 'false');
    at = to;
    list.children[at].setAttribute('aria-selected', 'true');
    list.scrollTop = list.children[at].offsetTop - list.clientHeight / 2;
    input.setAttribute('aria-activedescendant', list.children[at].id);
  };
  const show = (found, first = -1) => {
    items = found;
    at = -1;
    input.removeAttribute('aria-activedescendant');
    list.replaceChildren(...items.map((w, i) => el('li', { role: 'option', id: `${id}-${i}`, 'aria-selected': 'false', onmousedown(e) { e.preventDefault(); close(); choose(w); } }, el('span', { lang: 'kn' }, w.word), el('span', { class: 'roman' }, w.roman), w.count === undefined ? null : el('span', { class: 'num' }, number.format(w.count)))));
    list.hidden = !items.length;
    list.classList.remove('leftward');
    list.classList.toggle('leftward', list.getBoundingClientRect().right > innerWidth);
    input.setAttribute('aria-expanded', String(items.length > 0));
    if (first >= 0 && items.length) move(first);
  };
  input.addEventListener('keydown', (e) => {
    if (list.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key === 'Enter' && at >= 0) { e.preventDefault(); const w = items[at]; close(); choose(w); return; }
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    move((at + step + items.length + (at < 0 && step < 0 ? 1 : 0)) % items.length);
  });
  return { list, show, close };
}

for (const input of $$('[data-suggest]')) {
  let timer;
  let asked = 0;
  const box = combobox(input, t('ಸಲಹೆಗಳು', 'Suggestions'), (w) => { input.value = w.word; input.form.requestSubmit(); });
  const stop = () => { asked++; box.close(); };
  input.parentElement.append(box.list);
  input.addEventListener('input', () => {
    clearTimeout(timer);
    const q = input.value.trim();
    if (!q || q.includes(' ')) { stop(); return; }
    timer = setTimeout(async () => {
      const mine = ++asked;
      const words = await fetch(`${input.dataset.suggest}?counts=1&q=${encodeURIComponent(q)}`).then((r) => (r.ok ? r.json() : [])).catch(() => []);
      if (mine === asked && document.activeElement === input) box.show(words);
    }, 120);
  });
  input.addEventListener('blur', stop);
}

// ---- Finding a name in a long menu by typing part of it, in Kannada or Latin letters

const cross = el('template');
cross.innerHTML = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>';
for (const menu of $$('.field > select')) {
  if (menu.options.length < 50) continue;
  const names = [...menu.options].map((o, i) => ({ i, word: o.text.trim(), roman: o.value && /[\u0c80-\u0cff]/.test(o.text.replace(/\(.*\)$/, '')) ? romanize(o.text.trim()) : '', key: ` ${fold(o.text)}` }));
  const chosen = () => names[menu.selectedIndex] ?? names[0];
  // Names that have a word beginning with the letters come before names that only contain them.
  const find = (q) => {
    const k = fold(q.trim());
    const has = names.filter((x) => x.key.includes(k));
    return k ? [...has.filter((x) => x.key.includes(` ${k}`)), ...has.filter((x) => !x.key.includes(` ${k}`))] : names;
  };
  const label = $('span', menu.parentElement).textContent;
  // Where several can be chosen, each choice becomes a tag below the form and the field is free for the next name.
  const many = 'many' in menu.parentElement.dataset;
  const tags = $('.tags', menu.form);
  const add = (x) => {
    menu.selectedIndex = 0;
    input.value = '';
    if (!menu.options[x.i].value || $$('input', tags).some((i) => i.value === menu.options[x.i].value)) return;
    tags.append(el('span', { class: 'tag' }, el('input', { type: 'hidden', name: 'vachanakaara', value: menu.options[x.i].value }), el('span', { lang: 'kn' }, x.word),
      el('button', { type: 'button', 'aria-label': t(`${x.word} ತೆಗೆ`, `Remove ${x.word}`) }, cross.content.cloneNode(true))));
    invite();
  };
  const invite = () => { input.placeholder = tags.childElementCount ? t('ಇನ್ನೊಬ್ಬರನ್ನು ಸೇರಿಸಿ', 'Add another') : names[0].word; };
  const input = el('input', { type: 'text', 'aria-label': label, value: chosen().word, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: t('ಹೆಸರು ಬರೆಯಿರಿ', 'Type a name') });
  const box = combobox(input, label, (x) => {
    if (many) { add(x); return; }
    menu.selectedIndex = x.i;
    input.value = x.word;
    menu.dispatchEvent(new Event('change', { bubbles: true }));
  });
  const open = () => { input.select(); box.show(names, many ? -1 : chosen().i); };
  menu.hidden = true;
  menu.parentElement.classList.add('find');
  menu.before(input);
  menu.after(box.list);
  if (many) {
    names[0].word = t('ಎಲ್ಲರೂ', 'Everyone');
    menu.removeAttribute('name');
    input.value = '';
    invite();
    tags.addEventListener('click', (e) => {
      const off = e.target.closest('a, button');
      if (!off) return;
      e.preventDefault();
      off.closest('.tag').remove();
      invite();
      input.focus();
      box.close();
      if (off.matches('a')) menu.form.requestSubmit(); // these results were for the vachanakaara just removed
    });
  }
  input.addEventListener('focus', open);
  input.addEventListener('click', () => { if (box.list.hidden) open(); });
  input.addEventListener('input', () => box.show(find(input.value), input.value.trim() ? 0 : -1));
  input.addEventListener('blur', () => {
    box.close();
    if (many ? !input.value.trim() : input.value === chosen().word) return;
    // Someone who types a name and goes straight to the Search button means the name at the top of the list.
    const x = find(input.value)[0] ?? chosen();
    if (many) { add(x); return; }
    menu.selectedIndex = x.i;
    input.value = x.word;
  });
}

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
  const page = $('a[href$="/saved"]').href;
  const texts = Object.values(lists()).filter((ids) => ids.length).map((ids) => `${page}?ids=${ids.slice(0, 500).join(',')}`);
  const urls = new Set([page, ...texts]);
  const saved = await caches.open('saved');
  for (const url of urls) {
    const r = await fetch(url, { credentials: 'omit' });
    if (r.ok) await saved.put(url, r);
  }
  for (const r of await saved.keys()) if (!urls.has(r.url)) await saved.delete(r);
}
// Moving to another page stops it, so the next page finishes the work. The site works without it.
const offline = () => { store.set('unstored', true); return storeSaved().then(() => store.set('unstored', false)).catch(() => {}); };
if (store.get('unstored')) offline();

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
      ids.length ? el('a', { class: 'button', href: `${base}/reading-lists/view?v=${ids.slice(0, 60).join(',')}` }, t('ತರಗತಿಗೆ ಹಂಚಿ', 'Share with a class')) : null,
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
// Arrows on what scrolls sideways, on each side that has more to see. Swiping and the arrow keys work as before.
const SIDEWAYS = '.segmented, .letters, .scroll, .side, .shelf, .peek, .split > :has(> table)';
/** How far an arrow goes: on a shelf to the first book that is not whole yet, elsewhere most of the width. */
const stride = (box) => { const [a] = box.children; const col = box.matches('.shelf') && a.offsetWidth + parseFloat(getComputedStyle(box).columnGap); return col ? Math.max(1, Math.floor((box.clientWidth + 1) / col)) * col : box.clientWidth * 0.75; };
function slideArrows(root = document) {
  for (const box of $$(SIDEWAYS, root)) {
    if (box.closest('.concord-index') && box.matches('.scroll')) continue; // scrolls downwards
    let frame;
    const update = () => {
      const more = box.scrollWidth - box.clientWidth;
      if (!frame && more < 8) return;
      if (!frame) {
        const arrow = (side, step) => el('span', { class: `slide-${side}`, 'aria-hidden': 'true' }, el('button', { type: 'button', tabindex: '-1', onclick: () => box.scrollBy({ left: step * stride(box), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) }, chevron.content.cloneNode(true)));
        frame = el('div', { class: 'slide' });
        const at = [box.scrollLeft, box.scrollTop]; // moving a box in the page puts it back to its start
        box.replaceWith(frame);
        frame.append(box, arrow('back', -1), arrow('on', 1));
        [box.scrollLeft, box.scrollTop] = at;
        const here = $('[aria-current]', box);
        if (here && !at[0]) box.scrollLeft = here.offsetLeft - box.clientWidth / 2 + here.offsetWidth / 2;
        box.addEventListener('scroll', update, { passive: true });
      }
      frame.classList.toggle('more-back', box.scrollLeft > 4);
      frame.classList.toggle('more-on', box.scrollLeft < more - 4);
      frame.classList.toggle('tall', box.clientHeight > 240);
    };
    new ResizeObserver(update).observe(box);
  }
}
const chevron = el('template');
chevron.innerHTML = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 5.5 6.5 6.5-6.5 6.5"/></svg>';

async function openOver(link, label, kind) {
  const part = await partOf(link);
  if (part === null) return null;
  const sheet = el('dialog', { class: `sheet reading ${kind}`, 'aria-label': label, onclose() { sheet.remove(); globalThis.speechSynthesis?.cancel(); }, onclick(x) { if (x.target === sheet) sheet.close(); } });
  sheet.innerHTML = part;
  sheet.prepend(el('button', { type: 'button', class: 'round close', 'aria-label': t('ಮುಚ್ಚು', 'Close'), onclick: () => sheet.close() }, '✕'));
  sheet.tabIndex = -1; // the text is what was opened, so the focus starts there and not on the close button
  document.body.append(sheet);
  sheet.showModal();
  sheet.focus();
  return sheet;
}
// ---- Words and their meanings

let card;
/** What is known of a word: the glossary, the dictionary, how often it is used. */
async function aboutWord(word, near = '') {
  const r = await fetch(`${base}/words/${encodeURIComponent(wordKey(word))}${near ? `?near=${encodeURIComponent(near)}` : ''}`).catch(() => null);
  if (!r?.ok) { toast(t('ಅರ್ಥಗಳನ್ನು ತರಲಾಗಲಿಲ್ಲ. ಸ್ವಲ್ಪ ಬಿಟ್ಟು ಪ್ರಯತ್ನಿಸಿ.', 'The meanings could not be loaded. Try again in a moment.')); return null; }
  const w = await r.json();
  const main = w.meanings.filter((m) => !m.extra);
  const more = w.meanings.filter((m) => m.extra);
  const meaning = (m) => el('div', {}, el('p', { class: 'meaning', lang: 'kn' }, m.label ? [el('span', { class: 'hidden-sense', lang: document.documentElement.lang }, m.label), ' '] : '', m.word !== w.word ? el('strong', {}, `${m.word}: `) : '', m.meaning), m.source ? el('p', { class: 'quiet' }, m.source, m.page ? `, ${m.page}. ` : m.url ? '. ' : '', m.url ? el('a', { href: m.url }, t('ಪೂರ್ಣ ಅರ್ಥ', 'Whole entry')) : '') : null);
  return [el('h2', { lang: 'kn' }, w.word), el('p', { class: 'roman' }, w.roman),
    ...(w.meanings.length ? [...main.filter((m, i) => i < 4 || m.label).map(meaning), ...(more.length ? [el('details', { class: 'disclosure', open: main.every((m) => m.thin) }, el('summary', {}, t(`ಇತರ ನಿಘಂಟುಗಳ ಹೆಚ್ಚುವರಿ ಅರ್ಥಗಳು (${number.format(more.length)})`, `Additional meanings from other dictionaries (${number.format(more.length)})`)), ...more.map(meaning))] : [])]
      : [el('p', { class: 'quiet' }, t('ಪದಕೋಶ ಮತ್ತು ನಿಘಂಟಿನಲ್ಲಿ ಈ ಪದ ಸಿಗಲಿಲ್ಲ.', 'Not found in the glossary or the dictionary.')),
        el('p', {}, el('a', { href: `${base}/glossaries/suggest?word=${encodeURIComponent(w.word)}`, rel: 'nofollow' }, t('ಅರ್ಥ ಗೊತ್ತೇ? ಸೂಚಿಸಿ', 'Do you know its meaning? Suggest it')))]),
    el('p', {}, t(`${number.format(w.docs)} ಪಠ್ಯಗಳಲ್ಲಿ ${number.format(w.count)} ಬಾರಿ`, `${number.format(w.count)} times in ${number.format(w.docs)} texts`)),
    el('p', { class: 'actions' }, el('a', { class: 'button button-plain', href: w.url }, t('ಪೂರ್ಣ ವಿವರ', 'Full profile')),
      el('a', { class: 'button button-plain', href: `https://pada.sanchaya.net/?search=${encodeURIComponent(w.meanings[0]?.word ?? w.word)}`, target: '_blank', rel: 'noopener' }, t('ಪದ ಸಂಚಯ', 'Pada Sanchaya')))];
}
/** Pressing a word of the verse shows its meaning beside it; the button lists all words of the vachana. */
function wireWords(root, verse, readable = () => true) {
  const button = $('[data-meanings]', root);
  button.hidden = false;
  let panel;
  button.addEventListener('click', async () => {
    if (panel) { panel.hidden = !panel.hidden; button.setAttribute('aria-expanded', String(!panel.hidden)); return; }
    const list = await fetch(`${base}/vachanas/${button.dataset.meanings}/words`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (!list || panel) { if (!list) toast(t('ಪದಗಳನ್ನು ತರಲಾಗಲಿಲ್ಲ.', 'The words could not be loaded.')); return; }
    const out = el('div', { class: 'word-meaning', 'aria-live': 'polite' }, el('p', { class: 'quiet' }, t('ಅರ್ಥಕ್ಕೆ ಪದವನ್ನು ಒತ್ತಿ. ಮಸುಕಾದ ಪದಗಳ ಅರ್ಥ ಇಲ್ಲಿಲ್ಲ.', 'Press a word for its meaning. Faint words have none here.')));
    panel = el('div', { class: 'words-panel', role: 'group', 'aria-label': t('ಪದಗಳ ಅರ್ಥ', 'Meanings') },
      el('div', { class: 'chips', lang: 'kn' }, ...list.map(({ word, known }) => el('button', { type: 'button', class: `chip${known ? '' : ' unknown'}`, 'aria-pressed': 'false', async onclick(e) {
        const chip = e.currentTarget;
        for (const x of $$('[aria-pressed="true"]', panel)) x.setAttribute('aria-pressed', 'false');
        chip.setAttribute('aria-pressed', 'true');
        const about = await aboutWord(word);
        if (about && chip.getAttribute('aria-pressed') === 'true') { out.replaceChildren(...about); out.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
      } }, word))), out);
    button.closest('.actions').after(panel);
    panel.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    button.setAttribute('aria-expanded', 'true');
  });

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
    if (!readable() || !getSelection().isCollapsed) return;
    const range = wordAt(e.clientX, e.clientY);
    if (!range) return;
    // The words beside it on the same line, because some terms are made of several words.
    const { startContainer: { data }, startOffset: a, endOffset: b } = range;
    const near = `${data.slice(0, a).split('\n').at(-1).split(/\s+/).slice(-4).join(' ')}${data.slice(a, b)}${data.slice(b).split('\n')[0].split(/\s+/).slice(0, 4).join(' ')}`;
    const about = await aboutWord(range.toString(), near);
    if (!about || !verse.isConnected) return;
    if (!card) {
      card = el('div', { class: 'card', popover: 'auto', role: 'dialog', 'aria-label': t('ಪದದ ವಿವರ', 'About this word') });
      card.addEventListener('toggle', (x) => { if (x.newState === 'closed') globalThis.CSS?.highlights?.delete('word'); });
    }
    (verse.closest('dialog') ?? document.body).append(card); // outside an open dialog it could not be pressed
    if (globalThis.Highlight) CSS.highlights.set('word', new Highlight(range));
    card.replaceChildren(...about);
    place(range.getBoundingClientRect());
  });
}

/** The buttons to listen to a vachana, copy it with its author and address, and share it. */
function verseTools(root, verse, poet, url, text = verse.textContent) {
  readAloud($('[data-speak]', root), text);
  const copyVerse = $('[data-copy-verse]', root);
  copyVerse.hidden = false;
  copyVerse.addEventListener('click', () => copy(`${verse.textContent.trim()}\n\n${inScript(poet.trim(), verse.dataset.script)}\n${url}`));
  const share = $('[data-share]', root);
  if (!share) return;
  share.hidden = false;
  share.addEventListener('click', () => { if (navigator.share) navigator.share({ title: `${text.trim().split('\n')[0]} (${poet.trim()})`, url }).catch(() => {}); else copy(url); });
}
for (const b of $$('[data-share-page]')) {
  b.hidden = false;
  b.addEventListener('click', () => { const url = $('meta[property="og:url"]').content; if (navigator.share) navigator.share({ title: document.title, url }).catch(() => {}); else copy(url); });
}
/** Shows a vachana in the script the reader chose, here or on another page. */
function chooseScript(root, verse) {
  const menu = $('[data-script]', root);
  const select = $('select', menu);
  const words = verse.classList.contains('words');
  const texts = [];
  for (const walk = document.createTreeWalker(verse, NodeFilter.SHOW_TEXT); walk.nextNode();) texts.push([walk.currentNode, walk.currentNode.data]);
  const show = () => {
    const [value, , lang] = SCRIPTS.find(([v]) => v === store.get('script')) ?? SCRIPTS[0];
    for (const [node, text] of texts) node.data = inScript(text, value); // piece by piece, so the marked word stays marked
    verse.lang = lang;
    verse.dataset.script = select.value = value;
    verse.classList.toggle('words', words && value === 'kn');
    menu.classList.toggle('on', value !== 'kn');
  };
  menu.hidden = false;
  select.addEventListener('change', () => { store.set('script', select.value); show(); });
  show();
}
const today = () => { const v = $('[data-today] .verse'); if (v) { showSaved($('[data-today]')); verseTools($('[data-today]'), v, v.dataset.poet, v.dataset.url); chooseScript($('[data-today]'), v); } };
today();

/** Makes the buttons of a vachana that was brought into the page work. */
function wireVachana(root) {
  const verse = $('[data-verse]', root);
  showSaved(root);
  verseTools(root, verse, verse.dataset.poet, verse.dataset.url);
  chooseScript(root, verse);
  wireWords(root, verse, () => verse.lang === 'kn');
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
  const link = e.target.closest('.verse-link, .kwic th a, .lines a, [data-cite], [data-look]');
  if (!link || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || !getSelection().isCollapsed) return;
  e.preventDefault();
  if (link.matches('[data-cite]')) { const cites = await openOver(link, t('ಉಲ್ಲೇಖ', 'Citation'), 'cites'); if (cites) copyButtons(cites); return; }
  if (link.matches('[data-look]')) { const look = await openOver(link, t('ಪ್ರಬಂಧ', 'Thesis'), 'looking'); if (look) slideArrows(look); return; }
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
/** Long lists go on as the reader scrolls. Without scripts, and for search engines, the page numbers stay. */
async function readOn() {
  const pager = $('.page .pager');
  let next = pager && !$('.admin') && $('a[rel="next"]', pager)?.href;
  if (!next) return;
  const listBefore = (p) => { const x = p?.previousElementSibling; return x?.matches('ul, ol') ? x : x && $('ol, ul, tbody', x); };
  const list = listBefore(pager);
  if (!list) return;
  const status = el('p', { class: 'sr', role: 'status' });
  const button = el('button', { type: 'button', class: 'button button-plain more', hidden: true, async onclick() {
    const first = list.classList.contains('short') ? (list.classList.remove('short'), list.children[5]) : await more();
    unasked = phone ? 0 : 3;
    first?.querySelector('a')?.focus({ preventScroll: true });
  } }, t('ಇನ್ನಷ್ಟು ತೋರಿಸು', 'Show more'));
  // Page numbers would no longer say where the reader is. The way back stays for those who came to a later page.
  pager.replaceChildren(...$$('a[rel="prev"]', pager), button);
  pager.after(status);
  let pages = 0;
  const pane = pager.closest('.pane, .concord > div');
  const inner = () => (pane && getComputedStyle(pane).overflowY === 'auto' ? pane : null); // the list scrolls by itself, not the page
  // Whole vachanas make a long page on a phone: five at first, and more only when asked for.
  const phone = list.matches('.verses') && matchMedia('(max-width: 860px)').matches;
  if (phone && list.children.length > 5) list.classList.add('short');
  if (phone) button.hidden = false;
  let unasked = phone ? 0 : 3; // then a button, so that the foot of the page can be reached
  let loading;
  const fetchMore = async () => {
    const r = await fetch(next).catch(() => null);
    if (!r?.ok) { unasked = 0; button.hidden = false; toast(t('ಇನ್ನಷ್ಟು ತರಲಾಗಲಿಲ್ಲ. ಸ್ವಲ್ಪ ಬಿಟ್ಟು ಪ್ರಯತ್ನಿಸಿ.', 'More could not be loaded. Try again in a moment.')); return null; }
    const other = $('.page .pager', new DOMParser().parseFromString(await r.text(), 'text/html'));
    const items = [...(listBefore(other)?.children ?? [])];
    list.append(...items);
    pages++;
    next = other && $('a[rel="next"]', other)?.href;
    status.textContent = t(`ಇನ್ನೂ ${number.format(items.length)} ಸೇರಿಸಲಾಗಿದೆ`, `${number.format(items.length)} more shown`);
    showSaved();
    pack();
    button.hidden = !next;
    return items[0];
  };
  const more = () => (loading ??= fetchMore().finally(() => { loading = null; }));

  // Coming back from another page: the same place in the same list.
  const place = JSON.parse(sessionStorage.getItem('place') ?? 'null');
  addEventListener('pagehide', () => sessionStorage.setItem('place', JSON.stringify({ href: location.href, pages, y: scrollY, inner: inner()?.scrollTop, short: list.classList.contains('short') })));
  if ((place?.pages || place?.short === false) && place.href === location.href && performance.getEntriesByType('navigation')[0]?.type === 'back_forward') {
    if (!place.short) list.classList.remove('short');
    while (pages < place.pages && next && await more());
    requestAnimationFrame(() => requestAnimationFrame(() => { scrollTo({ top: place.y, behavior: 'instant' }); inner()?.scrollTo({ top: place.inner, behavior: 'instant' }); }));
  }
  const near = new IntersectionObserver(async ([entry]) => {
    if (!entry.isIntersecting || !next || unasked < 1) return;
    unasked--;
    await more();
    near.unobserve(pager); // asked again, as a short page may still be in view
    near.observe(pager);
  }, { root: inner(), rootMargin: '800px' });
  near.observe(pager);
}
readOn();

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
        const both = script === 'both';
        const shown = el('span', { class: both ? 'latin' : '', lang: SCRIPTS.find(([v]) => v === (both ? 'iso' : script))[2] }, inScript(line, both ? 'iso' : script));
        return [i ? '\n' : '', ...(both && line.trim() ? [line, '\n'] : []), shown];
      }));
    }
    verse.dataset.script = script;
    verse.classList.toggle('words', script === 'kn');
  };
  const scripts = $('[data-script]');
  scripts.hidden = false;
  const choice = $('select', scripts);
  if ($$('option', choice).some((o) => o.value === store.get('script'))) script = choice.value = store.get('script');
  choice.addEventListener('change', () => { script = choice.value; store.set('script', script); drawScript(); });
  const SIZES = [0.8, 1, 1.2, 1.45, 1.75];
  let size = SIZES.includes(store.get('size')) ? store.get('size') : 1;
  const resize = () => verse.style.setProperty('--reading', size);
  for (const b of $$('[data-size]')) { b.hidden = false; b.addEventListener('click', () => { size = SIZES[Math.min(4, Math.max(0, SIZES.indexOf(size) + Number(b.dataset.size)))]; store.set('size', size); resize(); }); }
  resize();

  verseTools(document, verse, $('.reader-head p:last-child a').textContent, $('link[rel=canonical]').href, plain);
  wireWords(document, verse, () => script === 'kn');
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

// A cover that cannot be had leaves a plain one.
const bookIcon = el('template');
bookIcon.innerHTML = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6.5C10 5 7 4.5 3.5 4.5v13c3.5 0 6.5.5 8.5 2 2-1.5 5-2 8.5-2v-13C17 4.5 14 5 12 6.5Zm0 0v13"/></svg>';
const uncovered = (img) => img.replaceWith(el('span', { class: 'nocover' }, bookIcon.content.cloneNode(true)));
document.addEventListener('error', (e) => { if (e.target.matches?.('.books img')) uncovered(e.target); else if (e.target.matches?.('.peek img')) e.target.parentNode.remove(); }, true);
for (const img of $$('.books img')) if (img.complete && img.currentSrc && !img.naturalWidth) uncovered(img);

// The searched word starts in the middle, however narrow the screen is.
slideArrows();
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
    if (r?.ok) { globalThis.speechSynthesis?.cancel(); $('[data-today]').outerHTML = await r.text(); today(); $('[data-another]').focus(); } else location.href = another.href;
  }
});
function copyButtons(root = document) {
  for (const b of $$('[data-copy]', root)) { b.hidden = false; b.addEventListener('click', () => copy(b.parentElement.querySelector('pre, .answer').textContent.trim())); }
}
copyButtons();
for (const b of $$('[data-print]')) { b.hidden = false; b.addEventListener('click', () => print()); }
// Where the device can share files, the picture itself goes to WhatsApp and others. It is fetched beforehand, because sharing has to follow the press at once.
for (const b of $$('[data-share-picture]')) {
  if (!navigator.canShare?.({ files: [new File([''], 'a.png', { type: 'image/png' })] })) break;
  fetch(b.dataset.sharePicture).then((r) => (r.ok ? r.blob() : Promise.reject(r))).then((blob) => {
    const files = [new File([blob], 'word.png', { type: 'image/png' })];
    b.hidden = false;
    b.addEventListener('click', () => navigator.share({ files, text: `${b.dataset.text}\n${b.dataset.url}` }).catch(() => {}));
  }).catch(() => {});
}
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
if (pay) { const s = el('script', { src: 'https://checkout.razorpay.com/v1/payment-button.js', async: true, 'data-payment_button_id': pay.dataset.razorpay }); s.addEventListener('error', () => { $('[data-late]').hidden = false; pay.hidden = true; }); pay.append(s); setTimeout(() => { if (!pay.innerText.trim()) $('[data-late]').hidden = false; }, 5000); }
const { analytics } = document.body.dataset;
if (analytics) {
  globalThis.dataLayer = [];
  globalThis.gtag = function gtag() { dataLayer.push(arguments); }; // the tag reads this exact object
  gtag('js', new Date()); gtag('config', analytics);
  document.head.append(el('script', { async: true, src: `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(analytics)}` }));
}

// ---- As an app

if (navigator.serviceWorker && !navigator.connection?.saveData) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {})); // the site works without it
if ($('[data-book]')) import('./book.js').then(({ openBook }) => openBook({ $, el, t }, $('[data-book]')));
import('./install.js').then(({ install }) => install({ $, el, t, store, icon: (name) => $('[data-icons]').content.querySelector(`[data-icon="${name}"] svg`).cloneNode(true) }));
const readBox = $('[data-read]');
if (readBox) {
  const again = $('[data-again]');
  again.hidden = false;
  again.addEventListener('click', () => location.reload());
  (async () => {
    const read = await caches.open('read');
    const seen = new Set();
    for (const request of (await read.keys()).reverse()) {
      const { pathname } = new URL(request.url);
      if (seen.has(pathname)) continue;
      seen.add(pathname);
      const page = new DOMParser().parseFromString(await (await read.match(request)).text(), 'text/html');
      const poet = $('.reader-head a', page)?.textContent ?? '';
      const line = ($('.verse', page)?.textContent ?? '').trim().split('\n')[0];
      if (line) $('ul', readBox).append(el('li', {}, el('a', { href: pathname, class: 'verse-link' }, el('span', {}, line, el('small', {}, poet)))));
    }
    readBox.hidden = !seen.size;
  })().catch(() => {});
}
