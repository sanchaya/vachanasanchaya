import { firstLine, shorten, sourceOf, vachanaPath } from './views/ui.js';

const today = () => new Date().toISOString().slice(0, 10);
const braces = (s) => String(s ?? '').replace(/[{}\\]/g, '').replace(/\s+/g, ' ').trim();

export const bibtex = (site, v) => `@misc{${site.literature.id}${v.id},
  author = {${braces(v.poet)}},
  title = {${braces(shorten(firstLine(v.vachana), 80))}},
  note = {${site.literature.name[0]}${v.vachanaid ? `, ${v.vachanaid}` : ''}${v.source_book ? `. ಆಕರ: ${braces(sourceOf(v))}` : ''}},
  howpublished = {${site.literature.name[1]}},
  url = {${site.url(vachanaPath(v))}},
  urldate = {${today()}}
}
`;

export function citations(site, v) {
  const [kn, en] = site.literature.name;
  const url = site.url(vachanaPath(v));
  const title = shorten(firstLine(v.vachana), 80);
  const day = new Date();
  const long = day.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const american = day.toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
  const book = v.source_book ? ` ಆಕರ: ${[sourceOf(v), v.source_publisher, v.source_year].filter(Boolean).join(', ')}.` : '';
  const list = [
    ['ಕನ್ನಡ', `${v.poet}. "${title}". ${kn}${v.vachanaid ? `, ${v.vachanaid}` : ''}. ${url}`],
    ['MLA', `${v.poet}. "${title}." ${en}, ${url}. Accessed ${long}.`],
    ['APA', `${v.poet}. (n.d.). ${title}. ${en}. Retrieved ${american}, from ${url}`],
    ['Chicago', `${v.poet}. "${title}." ${en}. Accessed ${american}. ${url}.`],
  ];
  return [...list.map(([style, text]) => [style, text + book]), ['BibTeX', bibtex(site, v)]];
}
