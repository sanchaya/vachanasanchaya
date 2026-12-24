class Html extends String {}

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ESC[c]);
/** Marks text as finished HTML. Never pass it anything a visitor typed. */
export const raw = (s) => new Html(s);

/** html`<p>${value}</p>` escapes every value that is not itself html`` or raw(). */
export function html(parts, ...values) {
  let out = parts[0];
  for (let i = 0; i < values.length; i++) out += show(values[i]) + parts[i + 1];
  return new Html(out);
}
const show = (v) => (v === null || v === undefined || v === false || v === true ? ''
  : Array.isArray(v) ? v.map(show).join('') : v instanceof Html ? v.toString() : esc(v));

/** Opens every link that leaves the site in a new tab. The layout holds the note that `new-tab` points to. */
export const newTabs = (page, siteUrl) => page.replace(/<a (?=[^>]*\bhref="(https?:\/\/[^"/?#]+))(?![^>]*\btarget=)/g,
  (tag, origin) => (origin === siteUrl ? tag : '<a target="_blank" aria-describedby="new-tab" '));

/** JSON that is safe inside a <script> element. */
export const json = (v) => raw(JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, ' '));

// Line icons on a 24 px grid.
const ICONS = {
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  home: '<path d="M4 11.5 12 4.5l8 7M6 10v9.5h12V10"/>',
  book: '<path d="M12 6.5C10 5 7 4.5 3.5 4.5v13c3.5 0 6.5.5 8.5 2 2-1.5 5-2 8.5-2v-13C17 4.5 14 5 12 6.5Zm0 0v13"/>',
  people: '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 19.5c.5-3.5 3-5.5 6.5-5.5s6 2 6.5 5.5M15.5 5.300a3.5 3.5 0 0 1 0 6.400M18 14.5c2 .8 3.2 2.5 3.5 5"/>',
  chart: '<path d="M4 20h16M7 16v-5M12 16V5M17 16V9"/>',
  text: '<path d="M4 6h16M4 12h16M4 18h9"/>',
  bookmark: '<path d="M6.5 4h11v16.5L12 16l-5.5 4.5Z"/>',
  more: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
  person: '<circle cx="12" cy="8.5" r="4"/><path d="M4.5 20c.7-4 3.5-6 7.5-6s6.8 2 7.5 6"/>',
  share: '<path d="M12 15V3.5M8 7l4-3.5L16 7M6.5 11H5v9.5h14V11h-1.5"/>',
  copy: '<path d="M8.5 8.500h11v11.500h-11ZM15.500 8.500V4H4.500v11.500h4"/>',
  quote: '<path d="M5 17c2.5-1 3.5-2.5 3.5-5H5V7h5.5v5c0 4-1.5 6-4.5 7ZM14 17c2.5-1 3.5-2.5 3.5-5H14V7h5.5v5c0 4-1.5 6-4.5 7Z"/>',
  note: '<path d="M4 5h16v11H11l-4.5 4v-4H4Z"/>',
  shuffle: '<path d="M3.5 7H7l9 10h4.5M3.5 17H7l2.5-2.700M13.5 9.7 16 7h4.5M18 4.5 20.5 7 18 9.5M18 14.5l2.5 2.5-2.5 2.5"/>',
  chevron: '<path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>',
  back: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
  latin: '<path d="M6 20 12 8l6 12M8.200 15.500h7.600M8.500 4.500h7"/>',
  addbox: '<path d="M8 4h8a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4ZM12 8.500v7M8.500 12h7"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c5 5.5 5 11.5 0 17-5-5.5-5-11.5 0-17Z"/>',
  keyboard: '<path d="M3 6.5h18v11H3ZM6.5 10h.01M10 10h.01M13.5 10h.01M17 10h.01M8 14h8"/>',
  full: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
  download: '<path d="M12 4v11.5M8 12l4 3.5 4-3.5M5 20h14"/>',
  edit: '<path d="M4 20l1-4.5L16 4.5 19.5 8 8.5 19Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400"/>',
  moon: '<path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10Z"/>',
  half: '<circle cx="12" cy="12" r="8"/><path fill="currentColor" d="M12 4a8 8 0 0 1 0 16Z"/>',
  // Brand marks are filled, not drawn with a line.
  facebook: '<path fill="currentColor" stroke="none" d="M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z"/>',
  x: '<path fill="currentColor" stroke="none" d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z"/>',
  heart: '<path d="M12 20C6 16 3.5 12.5 3.5 9A4.3 4.3 0 0 1 12 7.5 4.3 4.3 0 0 1 20.5 9c0 3.5-2.5 7-8.5 11Z"/>',
  shield: '<path d="M12 3.5 19 6v5.5c0 4.5-2.7 7.5-7 9-4.3-1.5-7-4.5-7-9V6Z"/>',
  spark: '<path d="M12 3.5c.8 5 3.5 7.7 8.5 8.5-5 .8-7.7 3.5-8.5 8.5-.8-5-3.5-7.7-8.5-8.5 5-.8 7.7-3.5 8.5-8.5Z"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
  out: '<path d="M13.5 4.5h6v6M19.5 4.5 11 13M17 14v5.5H4.5V7H10"/>',
  speaker: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5ZM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
};
export const icon = (name) => raw(`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`);
