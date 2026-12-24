// Reads alar.yml: https://github.com/alar-dict/data
import { wordKey } from './text.js';

/** A YAML scalar on one line: plain, 'quoted' or "quoted". */
const scalar = (s) => (s[0] === "'" ? s.slice(1, -1).replaceAll("''", "'") : s[0] === '"' ? JSON.parse(s) : s);

/** [word, meaning] for each entry, its senses joined in their order, the kind of word named where it changes. */
export function parseAlar(yaml) {
  const out = [];
  let entry;
  const finish = () => {
    if (!entry?.word || !entry.senses.length) return;
    let kind = '';
    const text = entry.senses.map((s, i, all) => {
      const named = s.kind && s.kind !== kind ? `(${kind = s.kind}) ` : '';
      return `${named}${all.length > 1 ? `${i + 1}. ` : ''}${s.text}`;
    }).join(' ');
    out.push([wordKey(entry.word), text.normalize('NFC')]);
  };
  for (const [n, line] of yaml.split(/\r?\n/).entries()) {
    const m = line.match(/^(- id|  - id|  (?:head|entry|phone|origin|info|defs)|    (?:entry|type)): ?(.*)$/);
    if (!m) { if (!line.trim()) continue; throw new Error(`Line ${n + 1} is not in the expected layout: ${line.slice(0, 80)}`); }
    const value = m[1].endsWith('id') || m[1] === '  defs' ? '' : scalar(m[2].trim());
    if (m[1] === '- id') { finish(); entry = { word: '', senses: [] }; }
    else if (m[1] === '  entry') entry.word = value;
    else if (m[1] === '    entry' && value) entry.senses.push({ text: value, kind: '' });
    else if (m[1] === '    type' && entry.senses.length) entry.senses.at(-1).kind = value;
  }
  finish();
  return out;
}
