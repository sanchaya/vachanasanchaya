/** Settings of one literature: names, wording, addresses, features. See docs/new-literature.md. */
export async function loadSite(id = process.env.SITE || 'vachana') {
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error('SITE may only hold small letters, digits and hyphens.');
  const { default: site } = await import(`../sites/${id}.js`);
  return { id, paths: {}, words: null, features: {}, examples: [], importMap: {}, ...site };
}

/**
 * The wording of the app is written for vachanas. Another literature lists its own words in pairs,
 * longest first. Text between two \u0001 marks came from a visitor or the database and stays as it is.
 */
export function wording(words) {
  if (!words) return (s) => s.replaceAll('\u0001', '');
  const map = new Map(words);
  const any = new RegExp(words.map(([w]) => w).join('|'), 'g');
  return (s) => s.split('\u0001').map((part, i) => (i % 2 ? part : part.replace(any, (w) => map.get(w)))).join('');
}

/** Between the addresses the app uses and those visitors see: /vachanas is /poems on some sites. */
export function addresses(paths) {
  const swap = (pairs) => (path) => {
    for (const [from, to] of pairs) {
      if (path.startsWith(from) && /^(?:[/?#.]|$)/.test(path.slice(from.length))) return to + path.slice(from.length);
    }
    return path;
  };
  const pairs = Object.entries(paths);
  return { outward: swap(pairs), inward: swap(pairs.map(([a, b]) => [b, a])) };
}
