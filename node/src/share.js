// The picture that WhatsApp, X, Facebook and others show with a link. A page describes its picture in the picture's own
// address, signed, so nobody can have other words drawn under this site's name, and nothing has to be stored.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { existsSync } from 'node:fs';
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas';

const HERE = new URL('..', import.meta.url).pathname;
for (const [file, name] of [['kannada-400', 'Kannada'], ['kannada-700', 'Kannada Bold'], ['latin-400', 'Latin'], ['latin-700', 'Latin Bold'], ['verse-500', 'Verse']]) GlobalFonts.registerFromPath(`${HERE}assets/fonts/share/${file}.ttf`, `Share ${name}`);

const W = 1200;
const H = 630;
const EDGE = 72;
const WIDE = W - 2 * EDGE;
const FOOT = 74;
const INK = '#1d1b20';
const QUIET = '#625c66';
/** Told apart with any colour vision; checked for this background. The words also stand beside their colours. */
const SERIES = ['#8e3f86', '#c77a12', '#2a78b5', '#3f8f5b'];
/** Raise this when the drawing changes: every address changes with it, so no app keeps showing the old picture. */
const DRAWING = 1;

const signature = (body, secret) => createHmac('sha256', secret).update(`share ${body}`).digest().subarray(0, 16);

export function shareAddress(spec, secret) {
  const body = deflateRawSync(JSON.stringify({ v: DRAWING, ...spec })).toString('base64url');
  return `/share/${body}.${signature(body, secret).toString('base64url')}.png`;
}

export function readAddress(name, secret) {
  const [, body, sign] = name.match(/^([\w-]+)\.([\w-]{22})\.png$/) ?? [];
  if (!body || !timingSafeEqual(signature(body, secret), Buffer.from(sign, 'base64url'))) return null;
  return JSON.parse(inflateRawSync(Buffer.from(body, 'base64url'), { maxOutputLength: 20000 }));
}

const sans = (size, bold) => (bold ? `${size}px "Share Kannada Bold", "Share Latin Bold"` : `${size}px "Share Kannada", "Share Latin"`);
const serif = (size) => `${size}px "Share Verse", "Share Latin"`;

/** Breaks text into lines no wider than the space. What doesn't fit ends in "…". */
function wrap(x, text, width, most, inset = 0) {
  const lines = [''];
  const room = () => width - (lines.length > 1 ? inset : 0);
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const longer = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
    if (x.measureText(longer).width <= room() || !lines.at(-1)) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  const kept = lines.slice(0, most);
  let last = kept.pop();
  if (lines.length > most) last += '…';
  // Cut between whole letters: a Kannada letter can be several characters.
  while (x.measureText(last).width > width - (kept.length ? inset : 0) && last.length > 2) last = `${[...new Intl.Segmenter('kn').segment(last.replace(/…$/, ''))].slice(0, -1).map((s) => s.segment).join('')}…`;
  return [...kept, last];
}

/** The largest size at which the text needs no more than so many lines. */
function fit(x, font, text, width, most, sizes) {
  for (const size of sizes) {
    x.font = font(size);
    const lines = wrap(x, text, width, most);
    if (!lines.at(-1).endsWith('…') || size === sizes.at(-1)) return { size, lines };
  }
}

const write = (x, text, font, colour, left, base, align = 'left') => { x.font = font; x.fillStyle = colour; x.textAlign = align; x.fillText(text, left, base); };

function heading(x, spec, top, most = 2) {
  const { size, lines } = fit(x, (s) => sans(s, true), spec.t, WIDE, most, [76, 66, 58, 50, 44]);
  let y = top;
  for (const line of lines) { y += size * 1.24; write(x, line, sans(size, true), INK, EDGE, y); }
  if (spec.s) {
    y += size * 0.22; // letters reach far below the line in Kannada
    x.font = sans(32);
    for (const line of wrap(x, spec.s, WIDE, spec.f || spec.r || spec.g ? 1 : 4)) { y += 48; write(x, line, sans(32), QUIET, EDGE, y); }
  }
  return y;
}

/** The opening of a vachana, as large as its lines allow. A line that wraps goes on further in. */
function verse(x, spec, top, bottom) {
  const inset = 44;
  let shown;
  for (const size of [50, 46, 42, 38, 35]) {
    x.font = serif(size);
    const step = size * 1.62;
    const most = Math.floor((bottom - top) / step);
    const lines = spec.l.flatMap((l) => wrap(x, l, WIDE, 3, inset).map((text, i) => ({ text, inset: i ? inset : 0 })));
    shown = { size, step, lines: lines.slice(0, most), cut: spec.more || lines.length > most };
    if (lines.length <= most) break;
  }
  const { size, step, lines, cut } = shown;
  if (cut) lines.at(-1).text = `${lines.at(-1).text.replace(/[\s.,;:!|।॥…]+$/, '')}…`;
  let y = top + (bottom - top - lines.length * step) / 2 - step * 0.28;
  for (const l of lines) { y += step; write(x, l.text, serif(size), INK, EDGE + l.inset, y); }
}

function figures(x, list, top) {
  const each = WIDE / list.length;
  list.forEach(([number, label], i) => {
    write(x, number, sans(62, true), INK, EDGE + i * each, top + 58);
    x.font = sans(28);
    write(x, wrap(x, label, each - 20, 1)[0], sans(28), QUIET, EDGE + i * each, top + 102);
  });
  return top + 102;
}

/** Names with a bar and a figure each. */
function rows(x, list, top, bottom, accent) {
  const step = Math.min(62, (bottom - top) / list.length);
  list.forEach(([label, number, part], i) => {
    const base = top + (i + 0.68) * step;
    x.font = sans(28);
    write(x, wrap(x, label, 380, 1)[0], sans(28), INK, EDGE, base);
    x.fillStyle = accent;
    x.beginPath();
    x.roundRect(EDGE + 410, base - 19, Math.max(5, part * (WIDE - 410 - 130)), 20, [0, 4, 4, 0]);
    x.fill();
    write(x, number, sans(28, true), INK, W - EDGE, base, 'right');
  });
}

/** Columns for up to four words in each century, with a figure on every column when there is room. */
function chart(x, spec, top, bottom) {
  let left = EDGE;
  const each = WIDE / spec.g.length;
  spec.g.forEach(([word, number], i) => {
    x.fillStyle = SERIES[i];
    x.beginPath(); x.roundRect(left, top + 2, 24, 24, 5); x.fill();
    x.font = sans(30, true);
    x.font = sans(26);
    const beside = x.measureText(number).width;
    x.font = sans(30, true);
    const both = x.measureText(word).width + beside < each - 72; // the word matters more than its number
    const w = wrap(x, word, each - 56, 1)[0];
    write(x, w, sans(30, true), INK, left + 36, top + 25);
    const at = left + 48 + x.measureText(w).width;
    if (both) write(x, number, sans(26), QUIET, at, top + 25);
    left += each;
  });
  const base = bottom - 48;
  const high = base - top - 92;
  const most = Math.max(...spec.g.flatMap((g) => g[2]), 1e-9);
  const span = WIDE / spec.x.length;
  const bar = Math.min(64, (span * 0.78) / spec.g.length);
  x.fillStyle = '#d9d2dc';
  x.fillRect(EDGE, base, WIDE, 2);
  spec.x.forEach((label, k) => {
    const middle = EDGE + (k + 0.5) * span;
    x.font = sans(26);
    write(x, wrap(x, label, span - 12, 1)[0], sans(26), QUIET, middle, base + 40, 'center');
    spec.g.forEach(([, , values, texts], i) => {
      const h = values[k] ? Math.max(3, (values[k] / most) * high) : 0;
      const start = middle + (i - spec.g.length / 2) * bar + 1;
      x.fillStyle = SERIES[i];
      x.beginPath(); x.roundRect(start, base - h, bar - 2, h, [Math.min(4, h), Math.min(4, h), 0, 0]); x.fill();
      x.font = sans(22);
      if (x.measureText(texts[k]).width <= bar + 4) write(x, texts[k], sans(22), INK, start + bar / 2 - 1, base - h - 9, 'center');
    });
  });
}

/** Draws one picture and returns it as PNG. */
export async function draw(site, spec) {
  const { literature, config } = site;
  const accent = literature.accent?.[0] ?? '#7a4574';
  const canvas = createCanvas(W, H);
  const x = canvas.getContext('2d');
  x.fillStyle = '#fffdff';
  x.fillRect(0, 0, W, H);

  // Whose page it is: the logo above, the address below.
  site.brand ??= Promise.all(['logo.png', '512.png', 'wordmark.png'].map((f) => `${HERE}public/icons/${literature.id}-${f}`).map((f) => (existsSync(f) ? loadImage(f) : null)));
  const [logo, icon, wordmark] = await site.brand;
  const mark = logo ?? icon;
  if (mark) x.drawImage(mark, EDGE, 40, 64, 64);
  if (wordmark) x.drawImage(wordmark, EDGE + 80, 54, (wordmark.width / wordmark.height) * 38, 38);
  else write(x, literature.name[0], sans(36, true), accent, EDGE + (mark ? 82 : 0), 85);
  x.fillStyle = accent;
  x.fillRect(0, H - FOOT, W, FOOT);
  write(x, new URL(config.siteUrl).host, sans(28, true), '#fff', EDGE, H - 27);
  if (spec.n) write(x, spec.n, sans(26), '#fff', W - EDGE, H - 27, 'right');

  const top = 128;
  const bottom = H - FOOT - 24;
  if (spec.l) {
    verse(x, spec, top, bottom - 62);
    x.font = sans(34, true);
    write(x, wrap(x, spec.b, WIDE, 1)[0], sans(34, true), accent, EDGE, bottom - 12);
  } else {
    // A title alone stands in the middle, with figures it goes on top.
    const more = spec.f || spec.r || spec.g;
    let y = heading(x, spec, more ? top - 16 : 190, spec.g || spec.r ? 1 : 2);
    if (spec.f) y = figures(x, spec.f, spec.r?.length ? y + 18 : Math.max(y + 40, bottom - 160));
    if (spec.r?.length) rows(x, spec.r, y + 20, bottom, accent);
    if (spec.g) chart(x, spec, y + 36, bottom);
  }
  return canvas.encode('png');
}

/** The route for the pictures. Drawn ones are kept, few are drawn at a time, and with too much to do the general picture is shown. */
export function shareRoutes(app, site) {
  const { config } = site;
  const kept = new Map();
  let busy = 0;
  let last = Promise.resolve();
  app.get('/share/*', async (req, reply) => {
    const name = req.params['*'];
    const spec = readAddress(name, config.secret);
    if (!spec) return reply.callNotFound();
    let picture = kept.get(name);
    if (!picture) {
      if (busy >= 20 || !site.allow(`share:${req.ip}`, 60, 60)) return reply.header('cache-control', 'no-store').redirect(req.c.iconFile('share.png') ?? req.c.iconFile('512.png'), 302);
      busy++;
      picture = last.then(() => draw(site, spec)).finally(() => { busy--; }); // one after another
      last = picture.catch(() => {});
      kept.set(name, picture);
      picture.catch(() => kept.delete(name));
      if (kept.size > 200) kept.delete(kept.keys().next().value); // about 20 MB
    }
    return reply.header('cache-control', 'public, max-age=31536000, immutable').type('image/png').send(await picture);
  });
}
