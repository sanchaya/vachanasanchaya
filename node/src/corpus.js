import { Worker } from 'node:worker_threads';
import { formsOf } from './forms.js';
import { century, fold, isKannada, romanize, tokens, wordKey } from './text.js';

export const TEXTS = "SELECT id, vachanakaara_id AS poet, vachana_first_letter AS letter, vachana FROM vachanas WHERE vachana > '' ORDER BY id";
export const AUTHORS = 'SELECT id, name, time_period, ankitha_naama, sex FROM vachanakaaras ORDER BY id';

/** How many items there are for each value of a field. */
export const tally = (rows, field) => {
  const counts = new Map();
  for (const r of rows) counts.set(r[field], (counts.get(r[field]) ?? 0) + 1);
  return counts;
};

/** One poet or a list of them, as a list. */
const named = (poet) => [poet ?? []].flat().filter(Boolean);
/** A test for the texts of one poet or of any in a list. No one named means everyone. */
const by = (poet) => {
  const ids = new Set(named(poet));
  return (d) => !ids.size || ids.has(d.poet);
};

/** Reads and counts all texts on another thread, so that visitors do not wait for it. */
export async function loadCorpus(db, signal) {
  const worker = new Worker(new URL('./corpus-worker.js', import.meta.url), { workerData: db.address });
  const stop = () => worker.terminate();
  signal?.addEventListener('abort', stop);
  const index = await new Promise((done, failed) => {
    worker.once('message', done);
    worker.once('error', failed);
    worker.once('exit', (code) => failed(new Error(`Counting words stopped with code ${code}`)));
  }).finally(() => signal?.removeEventListener('abort', stop));
  return openCorpus(index);
}

/**
 * The whole corpus as numbers in memory. Every token is the index of its word in an alphabetical
 * word list, so counting, sorting contexts and comparing poets are array walks instead of SQL joins.
 */
export function indexTexts(rows, authors) {
  const docs = [];
  const seen = new Map(); // word -> provisional id
  const spelled = new Map(); // word as written -> provisional id
  const raw = [];
  const docStart = [0];
  const poets = new Map(authors.map((p) => [p.id, { ...p, century: century(p.time_period), tokens: 0, docs: 0 }]));

  for (const v of rows) {
    for (const t of tokens(v.vachana)) {
      let id = spelled.get(t.text);
      if (id === undefined) {
        const key = wordKey(t.text);
        id = seen.get(key);
        if (id === undefined) seen.set(key, (id = seen.size));
        spelled.set(t.text, id);
      }
      raw.push(id);
    }
    const p = poets.get(v.poet);
    docs.push({ id: v.id, poet: v.poet, letter: v.letter, century: p?.century ?? null });
    docStart.push(raw.length);
    if (p) { p.docs++; p.tokens += raw.length - docStart.at(-2); }
  }

  const words = [...seen.keys()].sort((a, b) => (a < b ? -1 : 1));
  const rank = new Uint32Array(words.length);
  words.forEach((w, i) => { rank[seen.get(w)] = i; });
  const N = raw.length;
  const tok = Uint32Array.from(raw, (id) => rank[id]);
  const docOf = new Uint32Array(N);
  for (let d = 0; d < docs.length; d++) docOf.fill(d, docStart[d], docStart[d + 1]);

  // Positions of each word, in text order.
  const freq = new Uint32Array(words.length);
  for (const w of tok) freq[w]++;
  const at = new Uint32Array(words.length + 1);
  for (let i = 0; i < words.length; i++) at[i + 1] = at[i] + freq[i];
  const positions = new Uint32Array(N);
  const next = at.slice();
  for (let i = 0; i < N; i++) positions[next[tok[i]]++] = i;
  const df = new Uint32Array(words.length);
  for (let w = 0; w < words.length; w++) {
    let last = -1;
    for (let i = at[w]; i < at[w + 1]; i++) if (docOf[positions[i]] !== last) { last = docOf[positions[i]]; df[w]++; }
  }
  const norm = new Float32Array(docs.length);
  const idf = Float32Array.from(df, (n) => Math.log(docs.length / Math.max(1, n)));
  const termCounts = (d) => {
    const m = new Map();
    for (let i = docStart[d]; i < docStart[d + 1]; i++) m.set(tok[i], (m.get(tok[i]) ?? 0) + 1);
    return m;
  };
  for (let d = 0; d < docs.length; d++) {
    let s = 0;
    for (const [w, n] of termCounts(d)) s += (n * idf[w]) ** 2;
    norm[d] = Math.sqrt(s) || 1;
  }
  // Joined, because one long string moves between threads much faster than many short ones.
  return { docs, poets, words: words.join('\n'), folded: words.map(fold).join('\n'), tok, docStart: Uint32Array.from(docStart), docOf, freq, at, positions, df, norm, idf };
}

/** Questions about an index made by indexTexts. */
export function openCorpus(index) {
  const { docs, poets, tok, docStart, docOf, freq, at, positions, df, norm, idf } = index;
  const words = index.words ? index.words.split('\n') : [];
  const folded = index.folded ? index.folded.split('\n') : [];
  /** Dictionary entries for the words of the texts: [id, word, source]. */
  const entries = index.entries ? index.entries.split('\n').map((l) => l.split('\t')) : [];
  const N = tok.length;
  const docIndex = new Map(docs.map((d, i) => [d.id, i]));
  let ranks;

  /** First word not less than `s`. */
  function lowerBound(s) {
    let lo = 0;
    let hi = words.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (words[mid] < s) lo = mid + 1; else hi = mid;
    }
    return lo;
  }
  const wordId = (s) => {
    const k = wordKey(s);
    const i = lowerBound(k);
    return words[i] === k ? i : -1;
  };

  /** Word ids matching one query word. "*" stands for any letters; Latin letters match by sound. */
  function matchWords(term, mode = 'exact') {
    const latin = !isKannada(term) && /[a-z]/i.test(term);
    const list = latin ? folded : words;
    const key = latin ? term.split('*').map(fold).join('*') : wordKey(term);
    if (!key.replaceAll('*', '')) return [];
    if (key.includes('*')) {
      const re = new RegExp(`^${key.split(/\*+/).map((p) => p.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')).join('.*')}$`, 'u');
      return pick(list, (w) => re.test(w));
    }
    if (mode === 'contains') return pick(list, (w) => w.includes(key));
    if (mode === 'ends') return pick(list, (w) => w.endsWith(key));
    if (mode === 'starts' && latin) return pick(list, (w) => w.startsWith(key));
    if (mode === 'starts') {
      const out = [];
      for (let i = lowerBound(key); i < words.length && words[i].startsWith(key); i++) out.push(i);
      return out;
    }
    if (latin) return pick(list, (w) => w === key);
    const i = wordId(key);
    return i < 0 ? [] : [i];
  }

  let vowelFirst;
  /** Whether letters in ISO 15919 are a word of the texts that begins with a vowel, which sandhi can join to the word before. */
  const joins = (w) => (vowelFirst ??= new Set(words.slice(lowerBound('ಅ'), lowerBound('ಕ')).map(romanize))).has(w);
  /** The words of the texts that are forms of a noun or verb: [{ id, group }]. */
  function forms(word, kind) {
    const { prefixes, groupOf } = formsOf(word, kind, joins);
    return prefixes.flatMap((p) => matchWords(p, 'starts')).map((id) => ({ id, group: groupOf(romanize(words[id])) })).filter((f) => f.group);
  }

  /** The words of a query. */
  const terms = (query) => String(query ?? '').split(/[^\p{L}\p{M}\p{N}\u200b-\u200d*]+/u).filter((t) => t.replaceAll('*', '')).slice(0, 8);

  /**
   * Places where the query occurs. Several words must follow each other, or with mode "all"
   * occur anywhere in the same vachana. filter: { poet, letter, century, sets }; poet is an id or a list of ids; sets holds the word ids for each word of the query, when they are known.
   */
  function search(query, mode = 'exact', filter = {}) {
    const asked = terms(query);
    const sets = filter.sets ?? asked.map((t) => matchWords(t, mode === 'all' ? 'exact' : mode));
    const mine = by(filter.poet);
    const keep = (d) => mine(docs[d]) && (!filter.letter || docs[d].letter === filter.letter)
      && (!filter.century || docs[d].century === filter.century);
    let hits = [];
    let length = 1;
    if (asked.length && sets.every((s) => s.length)) {
      if (asked.length === 1 || mode === 'all') {
        const per = sets.map((s) => {
          const h = [];
          for (const w of s) for (let i = at[w]; i < at[w + 1]; i++) h.push(positions[i]);
          return h;
        });
        let allowed = null;
        for (const h of per) {
          const inDocs = new Set(h.map((p) => docOf[p]));
          allowed = allowed ? new Set([...allowed].filter((d) => inDocs.has(d))) : inDocs;
        }
        hits = [...new Set(per.flat())].filter((p) => allowed.has(docOf[p]) && keep(docOf[p])).sort((a, b) => a - b);
      } else {
        length = asked.length;
        const member = sets.map((s) => new Set(s));
        // Start from the rarest word of the phrase.
        const total = sets.map((s) => s.reduce((n, w) => n + freq[w], 0));
        const k = total.indexOf(Math.min(...total));
        for (const w of sets[k]) {
          for (let i = at[w]; i < at[w + 1]; i++) {
            const start = positions[i] - k;
            const d = docOf[positions[i]];
            if (start >= docStart[d] && start + length <= docStart[d + 1] && keep(d)
              && member.every((m, j) => m.has(tok[start + j]))) hits.push(start);
          }
        }
        hits.sort((a, b) => a - b);
      }
    }
    return { terms: asked, hits, length, matched: sets.flat(), poet: filter.poet };
  }

  /** Vachanas behind the hits: [{ id, poet, letter, count, at }] in text order; at lists word numbers within the vachana. */
  function byVachana({ hits }) {
    const out = [];
    for (const p of hits) {
      const d = docs[docOf[p]];
      const index = p - docStart[docOf[p]];
      if (out.at(-1)?.id === d.id) { out.at(-1).count++; out.at(-1).at.push(index); }
      else out.push({ id: d.id, poet: d.poet, letter: d.letter, count: 1, at: [index] });
    }
    return out;
  }

  const per10k = (n, of) => (of ? (n * 10000) / of : 0);
  /** Words of text for each century, of everyone or of the poets named. */
  const datedTokens = (poet) => {
    const sum = new Map();
    for (const p of poet ? named(poet).map((id) => poets.get(id)) : poets.values()) if (p?.century) sum.set(p.century, (sum.get(p.century) ?? 0) + p.tokens);
    return sum;
  };
  const centuryTokens = datedTokens();
  /** How much text these poets have, or everyone. */
  const sizeOf = (poet) => (named(poet).length ? named(poet).reduce((n, id) => n + (poets.get(id)?.tokens ?? 0), 0) : N);

  function distribution({ hits, poet: among }) {
    const poet = new Map();
    const cent = new Map();
    let dated = 0;
    for (const p of hits) {
      const d = docs[docOf[p]];
      const e = poet.get(d.poet) ?? { count: 0, docs: new Set() };
      e.count++;
      e.docs.add(d.id);
      poet.set(d.poet, e);
      if (d.century) { dated++; cent.set(d.century, (cent.get(d.century) ?? 0) + 1); }
    }
    return {
      poets: [...poet].filter(([id]) => poets.has(id)).map(([id, e]) => ({ id, name: poets.get(id).name, count: e.count, docs: e.docs.size, rate: per10k(e.count, poets.get(id).tokens) }))
        .sort((a, b) => b.count - a.count || a.id - b.id),
      centuries: [...(named(among).length ? datedTokens(among) : centuryTokens)].sort((a, b) => a[0] - b[0]).map(([c, n]) => ({ century: c, count: cent.get(c) ?? 0, tokens: n, rate: per10k(cent.get(c) ?? 0, n) })),
      dated,
    };
  }

  /** Concordance lines. sort: text | left | right | poet. */
  function concordance({ hits, length }, { sort = 'text', offset = 0, limit = 50 } = {}) {
    let order = hits;
    if (sort === 'left' || sort === 'right') {
      const key = (p, k) => {
        const q = sort === 'left' ? p - 1 - k : p + length + k;
        const d = docOf[p];
        return q >= docStart[d] && q < docStart[d + 1] ? tok[q] : -1;
      };
      order = [...hits].sort((a, b) => key(a, 0) - key(b, 0) || key(a, 1) - key(b, 1) || key(a, 2) - key(b, 2) || a - b);
    } else if (sort === 'poet') {
      const name = (p) => poets.get(docs[docOf[p]].poet)?.name ?? '';
      order = hits.map((p) => [name(p), p]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1])).map((x) => x[1]);
    }
    return order.slice(offset, offset + limit).map((p) => ({ id: docs[docOf[p]].id, poet: docs[docOf[p]].poet, index: p - docStart[docOf[p]], length }));
  }

  /** Words found within `window` words of the hits, with association scores. */
  function collocates({ hits, length, poet }, { left = 4, right = 4, min = 3, sort = 'logDice', limit = 100 } = {}) {
    const seenAt = new Map();
    for (const p of hits) {
      const d = docOf[p];
      for (let q = Math.max(docStart[d], p - left); q < Math.min(docStart[d + 1], p + length + right); q++) {
        if (q >= p && q < p + length) continue;
        const e = seenAt.get(tok[q]);
        if (!e) seenAt.set(tok[q], { left: +(q < p), right: +(q > p) });
        else if (q < p) e.left++; else e.right++;
      }
    }
    const node = hits.length;
    const span = left + right;
    // The measure is how these poets use the words, when the search keeps to some.
    const uses = counts(poet);
    const size = sizeOf(poet);
    const out = [];
    for (const [w, { left: l, right: r }] of seenAt) {
      const o = l + r;
      if (o < min) continue;
      const e = (node * uses[w] * span) / size;
      out.push({ word: words[w], count: o, left: l, right: r, freq: uses[w],
        logDice: 14 + Math.log2((2 * Math.min(o, uses[w])) / (node + uses[w])),
        mi: Math.log2(o / e), ll: logLikelihood(o, node * span, uses[w] - Math.min(o, uses[w]), Math.max(1, size - node * span)) });
    }
    const by = { count: 'count', mi: 'mi', ll: 'll' }[sort] ?? 'logDice';
    return out.sort((a, b) => b[by] - a[by] || b.count - a.count).slice(0, limit);
  }

  /** Counts for one poet, for a list of poets, or for everyone. */
  function counts(poet) {
    if (!named(poet).length) return freq;
    const mine = by(poet);
    const c = new Uint32Array(words.length);
    for (let d = 0; d < docs.length; d++) if (mine(docs[d])) for (let i = docStart[d]; i < docStart[d + 1]; i++) c[tok[i]]++;
    return c;
  }

  function frequencies({ q = '', mode = 'starts', poet, sort = 'count', min = 1, offset = 0, limit = 100 } = {}) {
    const c = counts(poet);
    let ids = q ? matchWords(q, mode) : words.map((_, i) => i);
    ids = ids.filter((i) => c[i] >= Math.max(1, min));
    const occurrences = ids.reduce((n, i) => n + c[i], 0);
    if (sort === 'count') ids.sort((a, b) => c[b] - c[a] || a - b);
    else if (sort === 'ending') {
      const rev = new Map(ids.map((i) => [i, [...words[i]].reverse().join('')]));
      ids.sort((a, b) => (rev.get(a) < rev.get(b) ? -1 : 1));
    }
    const size = sizeOf(poet);
    const mine = by(poet);
    return { total: ids.length, occurrences, rows: ids.slice(offset, offset + limit).map((i) => ({ word: words[i], count: c[i], docs: c === freq ? df[i] : docsOf(i, mine), poets: [...poetsOf(i).keys()].filter((id) => named(poet).length < 2 || mine({ poet: id })).length, rate: per10k(c[i], size) })) };
  }

  /** How many texts that pass the test have the word. */
  function docsOf(w, mine) {
    let n = 0;
    for (let i = at[w], last = -1; i < at[w + 1]; i++) if (docOf[positions[i]] !== last) { last = docOf[positions[i]]; n += mine(docs[last]); }
    return n;
  }

  /** How often each poet uses a word: poet id -> count. */
  function poetsOf(w) {
    const own = new Map();
    for (let i = at[w]; i < at[w + 1]; i++) { const p = docs[docOf[positions[i]]].poet; own.set(p, (own.get(p) ?? 0) + 1); }
    return own;
  }

  /** Frequency, rank and evenness of one word. */
  function profile(word) {
    const w = wordId(word);
    if (w < 0) return null;
    ranks ??= Uint32Array.from(freq).sort().reverse();
    let rank = 0;
    for (let lo = 0, hi = ranks.length; lo < hi;) { const m = (lo + hi) >> 1; if (ranks[m] > freq[w]) lo = m + 1; else hi = m; rank = lo; }
    // Gries' DP over poets: 0 is perfectly even, 1 is all in one place.
    const own = poetsOf(w);
    let dp = 0;
    for (const p of poets.values()) dp += Math.abs((own.get(p.id) ?? 0) / freq[w] - p.tokens / N);
    return { word: words[w], count: freq[w], docs: df[w], poets: own.size, rank: rank + 1, rate: per10k(freq[w], N), dp: dp / 2 };
  }

  /** Words that begin the same way, most frequent first: a rough word family. */
  function family(word, limit = 24) {
    const k = wordKey(word);
    const stem = k.replace(/[\u0cbe-\u0ccd\u0c82\u0c83]+$/, '');
    const base = [...stem].length >= 2 ? stem : k;
    return matchWords(base, 'starts').filter((i) => words[i] !== k).sort((a, b) => freq[b] - freq[a]).slice(0, limit).map((i) => ({ word: words[i], count: freq[i] }));
  }

  /** Close spellings for a word that was not found. */
  function suggest(word, limit = 6) {
    const f = fold(word);
    const max = f.length >= 8 ? 2 : 1;
    if (f.length < 3) return [];
    return pick(folded, (w) => distance(w, f, max) <= max).sort((a, b) => freq[b] - freq[a]).slice(0, limit).map((i) => words[i]);
  }

  /** Word completions: beginnings first, by frequency. */
  function complete(q, limit = 10) {
    return matchWords(q, 'starts').sort((a, b) => freq[b] - freq[a]).slice(0, limit).map((i) => ({ word: words[i], count: freq[i] }));
  }

  /** Vachanas with the most similar vocabulary (cosine of tf-idf weights). */
  const termCounts = (d) => {
    const m = new Map();
    for (let i = docStart[d]; i < docStart[d + 1]; i++) m.set(tok[i], (m.get(tok[i]) ?? 0) + 1);
    return m;
  };
  function related(vachanaId, limit = 6) {
    const d = docIndex.get(vachanaId);
    if (d === undefined) return [];
    const score = new Float32Array(docs.length);
    for (const [w, n] of termCounts(d)) {
      for (let i = at[w]; i < at[w + 1]; i++) score[docOf[positions[i]]] += n * idf[w] ** 2;
    }
    score[d] = 0;
    const best = [];
    for (let i = 0; i < docs.length; i++) {
      const s = score[i] / norm[i] / norm[d];
      if (s <= 0 || (best.length === limit && s <= best.at(-1).score)) continue;
      best.push({ id: docs[i].id, score: s });
      best.sort((a, b) => b.score - a.score);
      best.length = Math.min(limit, best.length);
    }
    return best;
  }

  /** Repeated runs of n words. A longer run can only repeat if its beginning does, so rare ones drop out early. */
  const phraseCache = new Map();
  function phrases(n, poet) {
    const cacheKey = `${n}:${poet ?? ''}`;
    if (phraseCache.has(cacheKey)) return phraseCache.get(cacheKey);
    if (!named(poet).length && index.phrases) {
      return index.phrases[n - 2].split('\n').filter(Boolean).map((l) => { const [run, count, inDocs] = l.split('\t'); return { words: run.split(' '), count: Number(count), docs: Number(inDocs) }; });
    }
    const mine = by(poet);
    let ids = Float64Array.from(tok, (w, i) => (mine(docs[docOf[i]]) ? w : -1));
    let found = [];
    for (let k = 2; k <= n; k++) {
      const count = new Map();
      const key = (i) => (ids[i] >= 0 && i + k <= docStart[docOf[i] + 1] ? ids[i] * words.length + tok[i + k - 1] : -1);
      for (let i = 0; i < N; i++) { const x = key(i); if (x >= 0) count.set(x, (count.get(x) ?? 0) + 1); }
      const renamed = new Map();
      const following = new Float64Array(N).fill(-1);
      found = [];
      for (let i = 0; i < N; i++) {
        const x = key(i);
        if (x < 0 || count.get(x) < 3) continue;
        let id = renamed.get(x);
        if (id === undefined) { renamed.set(x, (id = found.length)); found.push({ at: i, count: count.get(x), docs: new Set() }); }
        following[i] = id;
        if (k === n) found[id].docs.add(docOf[i]);
      }
      ids = following;
    }
    const result = found.filter((f) => f.docs.size > 1).sort((a, b) => b.count - a.count)
      .map((f) => ({ words: Array.from(tok.subarray(f.at, f.at + n), (w) => words[w]), count: f.count, docs: f.docs.size }));
    if (phraseCache.size > 40) phraseCache.clear();
    phraseCache.set(cacheKey, result);
    return result;
  }

  /** Words one poet uses more than another, or more than everyone else. Either may be a list of poets. */
  function keyness(poet, other, limit = 40) {
    const a = counts(poet);
    const b = other ? counts(other) : freq.map((f, i) => f - a[i]);
    const na = sizeOf(poet);
    const nb = other ? sizeOf(other) : N - na;
    const more = [];
    const less = [];
    for (let i = 0; i < words.length; i++) {
      if (a[i] + b[i] < 3) continue;
      const ll = logLikelihood(a[i], na, b[i], nb);
      if (ll < 6.63) continue; // p < 0.01
      const row = { word: words[i], a: a[i], b: b[i], rateA: per10k(a[i], na), rateB: per10k(b[i], nb), ll };
      (row.rateA > row.rateB ? more : less).push(row);
    }
    const top = (l) => l.sort((x, y) => y.ll - x.ll).slice(0, limit);
    return { more: top(more), less: top(less) };
  }

  /** Vocabulary figures for one poet or a list of poets. */
  function vocabulary(poet) {
    const c = counts(poet);
    let types = 0; let once = 0;
    for (const n of c) { if (n) types++; if (n === 1) once++; }
    const size = sizeOf(poet);
    const texts = named(poet).reduce((n, id) => n + (poets.get(id)?.docs ?? 0), 0);
    return { tokens: size, docs: texts, types, once, average: texts ? size / texts : 0 };
  }

  /** The index never changes, so an answer about a vachanakara is worked out once. */
  const once = (answer) => {
    const known = new Map();
    return (...args) => { const key = JSON.stringify(args); if (!known.has(key)) { if (known.size > 500) known.clear(); known.set(key, answer(...args)); } return known.get(key); };
  };

  return {
    entries,
    size: { tokens: N, types: words.length, docs: docs.length, poets: poets.size },
    /** The women among the poets, by id. As on the old site, 0 in the column sex is a woman and 1 a man. */
    women: [...poets.values()].filter((p) => p.sex === 0).map((p) => p.id),
    poets, docs, words, wordId, freq, matchWords, terms, joins, forms: once(forms), search, byVachana, distribution, concordance, collocates, frequencies, profile, family,
    suggest, complete, related, phrases, keyness: once(keyness), vocabulary: once(vocabulary),
    letters: [...new Set(docs.map((d) => d.letter))].filter((l) => l && isKannada(l)).sort(),
    /** Vachanas by first letter, of everyone, of one poet or of a list of poets. */
    vachanaLetters: once((...poets) => tally(docs.filter(by(poets)), 'letter')),
    /** Different words by first letter. */
    wordLetters: once(() => tally(words, 0)),
    /** A text of readable length, or any text. */
    random() {
      const some = docs.filter((d, i) => docStart[i + 1] - docStart[i] >= 12 && docStart[i + 1] - docStart[i] <= 90);
      const from = some.length ? some : docs;
      return from[Math.floor(Math.random() * from.length)]?.id;
    },
    centuries: () => [...centuryTokens.keys()].sort((a, b) => a - b),
  };
}

const pick = (list, test) => {
  const out = [];
  for (let i = 0; i < list.length; i++) if (test(list[i])) out.push(i);
  return out;
};

/** Dunning's log-likelihood for a word seen a times in na words and b times in nb words. */
export function logLikelihood(a, na, b, nb) {
  const e1 = (na * (a + b)) / (na + nb);
  const e2 = (nb * (a + b)) / (na + nb);
  return 2 * ((a ? a * Math.log(a / e1) : 0) + (b ? b * Math.log(b / e2) : 0));
}

/** Edit distance, counting a swap of neighbours as one; stops once it passes max. */
function distance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let before = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      let d = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, before[j - 2] + 1);
      row[j] = d;
      if (d < best) best = d;
    }
    if (best > max) return max + 1;
    before = prev;
    prev = row;
  }
  return prev[b.length];
}
