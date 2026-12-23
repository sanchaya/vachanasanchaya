import { esc } from './html.js';
import { firstLine, shorten, vachanaPath, verse } from './views/ui.js';

const today = () => new Date().toISOString().slice(0, 10);
const braces = (s) => String(s ?? '').replace(/[{}\\]/g, '').replace(/\s+/g, ' ').trim();

export const bibtex = (site, v) => `@misc{${site.literature.id}${v.id},
  author = {${braces(v.poet)}},
  title = {${braces(shorten(firstLine(v.vachana), 80))}},
  note = {${site.literature.name[0]}${v.vachanaid ? `, ${v.vachanaid}` : ''}},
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
  return [
    ['ಕನ್ನಡ', `${v.poet}. "${title}". ${kn}${v.vachanaid ? `, ${v.vachanaid}` : ''}. ${url}`],
    ['MLA', `${v.poet}. "${title}." ${en}, ${url}. Accessed ${long}.`],
    ['APA', `${v.poet}. (n.d.). ${title}. ${en}. Retrieved ${american}, from ${url}`],
    ['Chicago', `${v.poet}. "${title}." ${en}. Accessed ${american}. ${url}.`],
    ['BibTeX', bibtex(site, v)],
  ];
}

/** TEI P5, the format digital humanities projects exchange texts in. */
export const tei = (site, v) => `<?xml version="1.0" encoding="UTF-8"?>
<TEI xmlns="http://www.tei-c.org/ns/1.0" xml:id="${site.literature.id}-${v.id}">
  <teiHeader><fileDesc>
    <titleStmt><title xml:lang="kn">${esc(shorten(firstLine(v.vachana), 80))}</title><author xml:lang="kn">${esc(v.poet ?? '')}</author></titleStmt>
    <publicationStmt><publisher>${esc(site.literature.name[1])}</publisher><idno type="URL">${esc(site.url(vachanaPath(v)))}</idno><idno type="${site.literature.id}">${v.id}</idno></publicationStmt>
    <sourceDesc><p xml:lang="kn">${esc(v.book_name ?? 'Not recorded')}</p></sourceDesc>
  </fileDesc></teiHeader>
  <text xml:lang="kn"><body>
${verse(v.vachana).split(/\n\s*\n/).map((s) => `    <lg>${s.split('\n').map((l) => `<l>${esc(l.trim())}</l>`).join('')}</lg>`).join('\n')}
  </body></text>
</TEI>
`;
