import { html } from '../src/html.js';
import theses from './vachana-theses.js';

const PRESS = [
  ['https://www.thehindu.com/news/national/karnataka/vachana-site-gets-more-than-5-lakh-hits/article5733383.ece', 'Vachana site gets more than 5 lakh hits', 'The Hindu, 2014'],
  ['https://www.thehindu.com/todays-paper/tp-national/tp-karnataka/vachana-vijayotsava-in-bidar-from-february-12/article5669528.ece', 'Vachana Vijayotsava in Bidar from February 12', 'The Hindu, 9 February 2014'],
  ['https://www.prajavani.net/article/%E0%B2%85%E0%B2%A8%E0%B2%BF%E0%B2%B0%E0%B3%8D%E0%B2%B5%E0%B2%9A%E0%B2%A8-%E0%B2%87-%E0%B2%A8%E0%B2%BF%E0%B2%B0%E0%B3%8D%E0%B2%B5%E0%B2%9A%E0%B2%A8', 'ಕಾಮನಬಿಲ್ಲು ಅನಿರ್ವಚನ, ಇ ನಿರ್ವಚನ', 'ಪ್ರಜಾವಾಣಿ, 30 January 2014'],
  ['https://kannada.oneindia.in/news/karnataka/vachana-sanchaya-net-website-a-unique-collection-vachanas-081446.html', 'ವಚನಗಳ ಸಂಗ್ರಹ ಹೊತ್ತ ವಿಶಿಷ್ಟ ವೆಬ್ ತಾಣ', 'OneIndia, 4 February 2014'],
  ['https://vbnewsonline.com/Writer/144169/', 'ಜಾಲತಾಣದಲ್ಲೀಗ ವಚನಗಳ ಅನುರಣನ', 'Vbnewsonline, 2 February 2014'],
  ['https://blog.wikimedia.org/2014/03/12/11th-century-kannada-literature-to-enrich-wikisource/', 'Vachana Sanchaya: 11th century Kannada literature to enrich Wikisource', 'Wikimedia blog, 12 March 2014'],
  ['https://opensource.com/life/14/3/wikipedia-project-hindu-poetry', 'Digitize any book in the public domain', 'opensource.com, 27 March 2014'],
  ['https://cis-india.org/openness/blog/vachana-sanchaya-11th-century-kannada-literature-to-enrich-wikisource', 'Vachana Sanchaya: 11th century Kannada literature to enrich Wikisource', 'Centre for Internet and Society, 27 March 2014'],
  ['https://www.dnaindia.com/blogs/post-11th-century-kannada-literature-now-on-wikisource-1973558', '11th Century Kannada Literature Now on Wikisource', 'DNA, 30 March 2014'],
  ['https://openaccessweek.org/profiles/blogs/vachana-sanchaya-bringing-access-to-11th-century-kannada', 'Bringing access to 11th century Kannada literature', 'Open Access Week, 3 April 2014'],
  ['https://globalvoicesonline.org/2014/03/18/11th-century-kannada-literature-available-on-wikisource/', '11th Century Kannada Literature Available On Wikisource', 'Global Voices, 18 March 2014'],
  ['https://fossforce.com/2014/04/open-source-project-brings-11th-century-kannada-verses-online/', 'Open Source Project Brings 11th Century Kannada Verses Online', 'FOSS Force, 2 April 2014'],
  ['https://openaccess.cmb.med.rug.nl/?author=406', 'Vachana Sanchaya: Bringing access to 11th century Kannada literature', 'openaccess, 3 April 2014'],
  ['https://www.udayavani.com/news/495600L15-%E0%B2%B5%E0%B2%9A%E0%B2%A8-%E0%B2%AC%E0%B2%B9-%E0%B2%B5%E0%B2%9A%E0%B2%A8.html', 'ವಚನ ಬಹುವಚನ', 'ಉದಯವಾಣಿ, 29 June 2014'],
  ['https://www.udayavani.com/news/497871L15-%E0%B2%85%E0%B2%95-%E0%B2%B7%E0%B2%AF-%E0%B2%B8-%E0%B2%9A%E0%B2%AF.html', 'ಅಕ್ಷಯ ಸಂಚಯ', 'ಉದಯವಾಣಿ, 6 July 2014'],
  ['https://www.thehindu.com/todays-paper/tp-national/tp-karnataka/basavakalyan-development-board-to-support-online-vachana-research-tool/article6532005.ece', 'Basavakalyan Development Board to support online Vachana research tool', 'The Hindu, 25 October 2014'],
  ['https://economictimes.indiatimes.com/magazines/panache/now-read-vachanas-online/articleshow/45611801.cms', "Now read 'Vachanas' online", 'The Economic Times, 23 December 2014'],
];
const HISTORY = [
  ['2.0', 'ಹೊಸ ವಿನ್ಯಾಸ, ವೇಗದ ಹುಡುಕಾಟ, ಸಂದರ್ಭ ಸೂಚಿ, ಜೊತೆಯ ಪದಗಳು, ಪದಗುಚ್ಛಗಳು, ವಚನಕಾರರ ಹೋಲಿಕೆ, ಟಿಪ್ಪಣಿಗಳು, ಹೊಸ ನಿರ್ವಹಣಾ ವಿಭಾಗ', 'New design, faster search, concordance, nearby words, phrases, comparison of poets, notes and a new admin'],
  ['0.2.2', 'ಪರಿಶೀಲನಾ ವಿಭಾಗ ಮತ್ತು ವಚನಕಾರರ ಸಂಚಾರದ ಸುಧಾರಣೆ', 'Review desk fixes and a new vachanakara navigation'],
  ['0.2', 'ಪರಿಶೀಲಕರು, ಪ್ರಕಾಶಕರು ಮತ್ತು ನಿರ್ವಾಹಕರಿಗೆ ಪರಿಶೀಲನಾ ವಿಭಾಗ, ವಚನಕಾರರ ಸಮಗ್ರ ಸಂಪುಟ', 'Review desk for reviewers, publishers and admins, collected works for each vachanakara'],
  ['0.1.4', 'ವಚನಕಾರರ ಪರಿಚಯ', 'Introductions to the vachanakaras'], ['0.1.3', 'ಪದಕೋಶ', 'Glossary'],
  ['0.1.2', 'ಅಂಕಿತನಾಮ ಮತ್ತು ವಚನಕಾರರ ಹುಡುಕಾಟ', 'Search by signature name and vachanakara'],
  ['0.1.1', 'ಪದಗಳ ಸಂದರ್ಭ ಸೂಚಿ ಮತ್ತು ನಕ್ಷೆಗಳು', 'Concordance of words and graphs'], ['0.1', 'ಮೊದಲ ಬೀಟಾ', 'First beta release'],
];

/** The department's certificate for its books, signed by the director. It names no edition. */
const DECLARATION = 'https://commons.wikimedia.org/wiki/File:Kannada_and_culture_department_Govt_of_Karnataka_Declaration.pdf';

export default {
  name: ['ವಚನ ಸಂಚಯ', 'Vachana Sanchaya'],
  mark: 'ವ',
  /** Width and height of public/icons/vachana-logo.png. Without it the icon is drawn from mark and accent. */
  logo: [192, 192],
  /** The same for vachana-wordmark.png, the name drawn as letters. Without it the name is plain text. */
  wordmark: [755, 108],
  /** What search engines are told about the site as a whole. */
  seo: {
    title: ['ವಚನ ಸಂಚಯ (Vachana Sanchaya): ವಚನ ಸಾಹಿತ್ಯದ ಹುಡುಕಾಟ ಮತ್ತು ಸಂಶೋಧನೆ', 'Vachana Sanchaya (ವಚನ ಸಂಚಯ): search and study Vachana Sahitya'],
    description: ['ವಚನ ಸಾಹಿತ್ಯ (Vachana Sahitya) ಓದಿ, ಹುಡುಕಿ, ಅಧ್ಯಯನ ಮಾಡಿ: ಬಸವಣ್ಣ, ಅಲ್ಲಮಪ್ರಭು, ಅಕ್ಕಮಹಾದೇವಿ ಮತ್ತು ೨೪೦ಕ್ಕೂ ಹೆಚ್ಚು ವಚನಕಾರರ ೨೦,೦೦೦ಕ್ಕೂ ಹೆಚ್ಚು ವಚನಗಳು, ಪದಗಳ ಅರ್ಥ ಮತ್ತು ಸಂದರ್ಭ ಸೂಚಿಯೊಂದಿಗೆ.', 'Read, search and study Vachana Sahitya, the Kannada vachana literature: more than 20,000 vachanas by Basavanna, Allamaprabhu, Akka Mahadevi and over 240 other vachanakaras, with meanings and a concordance.'],
    keywords: ['ವಚನ ಸಂಚಯ', 'ವಚನ ಸಾಹಿತ್ಯ', 'ವಚನಗಳು', 'ವಚನಕಾರರು', 'ಶರಣ ಸಾಹಿತ್ಯ', 'ಬಸವಣ್ಣನವರ ವಚನಗಳು', 'ಅಕ್ಕಮಹಾದೇವಿ ವಚನಗಳು', 'Vachana Sanchaya', 'Vachana Sahitya', 'Kannada vachanagalu', 'vachanakara', 'vachanakaara', 'Sharana Sahitya', 'Basavanna vachana'],
    otherNames: ['Vachana Sanchaya', 'Vachana Sahitya Sanchaya', 'Vachanasanchaya', 'ವಚನ ಸಾಹಿತ್ಯ ಸಂಚಯ'],
    /** Opening text on the home page, for readers who come from a search engine. */
    intro: (c) => html`<h2>${c.t('ವಚನ ಸಾಹಿತ್ಯ ಎಂದರೇನು?', 'What is Vachana Sahitya?')}</h2>
      <p>${c.t('ವಚನ ಸಾಹಿತ್ಯ (Vachana Sahitya) ಹನ್ನೊಂದನೇ ಶತಮಾನದಲ್ಲಿ ಆರಂಭವಾಗಿ ಹನ್ನೆರಡನೇ ಶತಮಾನದ ಶರಣ ಚಳವಳಿಯಲ್ಲಿ ಅರಳಿದ ಕನ್ನಡ ಸಾಹಿತ್ಯ ಪ್ರಕಾರ. ಬಸವಣ್ಣ, ಅಲ್ಲಮಪ್ರಭು, ಅಕ್ಕಮಹಾದೇವಿ, ಚೆನ್ನಬಸವಣ್ಣ ಮೊದಲಾದ ವಚನಕಾರರು ಆಡುಮಾತಿಗೆ ಹತ್ತಿರವಾದ ಗದ್ಯದಲ್ಲಿ ಭಕ್ತಿ, ಕಾಯಕ, ಸಮಾನತೆ ಮತ್ತು ಅನುಭಾವದ ಬಗ್ಗೆ ಬರೆದರು. ಪ್ರತಿ ವಚನದಲ್ಲಿ ಸಾಮಾನ್ಯವಾಗಿ ಅವರ ಅಂಕಿತನಾಮ ಇರುತ್ತದೆ.', 'Vachana Sahitya (ವಚನ ಸಾಹಿತ್ಯ) is a form of Kannada writing that began in the eleventh century and flourished with the Sharana movement of the twelfth. Vachanakaras such as Basavanna, Allamaprabhu, Akka Mahadevi and Channabasavanna wrote in rhythmic prose close to everyday speech, about devotion, work, equality and inner experience. A vachana usually carries the signature name, or ankita, of its author.')}</p>
      <p>${c.t('ವಚನ ಸಂಚಯ (Vachana Sanchaya) ಈ ವಚನಗಳನ್ನು ಒಂದೆಡೆ ಉಚಿತವಾಗಿ ಓದಲು, ಹುಡುಕಲು ಮತ್ತು ಸಂಶೋಧಿಸಲು ಇರುವ ಮುಕ್ತ ತಾಣ.', 'Vachana Sanchaya (ವಚನ ಸಂಚಯ) is a free and open site to read, search and research these vachanas in one place.')} <a href="${c.href('/about_us')}">${c.t('ಯೋಜನೆಯ ಬಗ್ಗೆ', 'About the project')}</a></p>`,
  },
  /** The word of the week, one after the other from 21 December 2026. Add new ones at the end: changing the order changes past weeks. */
  weeklyWords: 'ಕಾಯಕ ದಾಸೋಹ ಅನುಭಾವ ಅರಿವು ಬಯಲು ದಯೆ ಮಳೆ ಜಂಗಮ ಬೆಳಗು ನುಡಿ ಪ್ರಸಾದ ಮೌನ ಸತ್ಯ ಕೋಗಿಲೆ ಆಚಾರ ಜ್ಯೋತಿ ನಿಷ್ಠೆ ಬೀಜ ಭಕ್ತಿ ಕನ್ನಡಿ ಶರಣ ಸಮುದ್ರ ಅಹಂಕಾರ ಪರಿಮಳ ಗುರು ಆಕಾಶ ಶೂನ್ಯ ಮುತ್ತು ವಿಭೂತಿ ನದಿ ಮಾಯೆ ದೀಪ ಧರ್ಮ ಹಂಸ ಕೈಲಾಸ ಹಾಲು ಜ್ಞಾನ ಕರ್ಪೂರ ಲಿಂಗ ಸಂಸಾರ ನಿರಾಳ ಸೂರ್ಯ ಆಸೆ ಐಕ್ಯ ದೇಗುಲ ಶಬ್ದ ಮರ ಅಮೃತ ರುದ್ರಾಕ್ಷಿ ಸುಖ ಪುಷ್ಪ ವಚನ'.split(' '),
  /** Theses for /theses, each entered into the database once. */
  theses,
  /** Research that names this site as a source, each entered into the database once. Add new ones at the end, or in the admin. */
  citedBy: [
    { title: 'KannadaLit4NLP: A comprehensive classical kannada literary dataset of Vachanas, Tripadis, and Kagga with scholarly interpretations for natural language processing', authors: 'Basavanna C, S. Manjunath, D. S. Guru', venue: 'Data in Brief', published_year: '2026', url: 'https://doi.org/10.1016/j.dib.2026.112983',
      note: 'ಈ ದತ್ತಾಂಶದ ವಚನಗಳನ್ನು ಮೊದಲು ವಚನ ಸಂಚಯದಿಂದ ಪಡೆದು, ನಂತರ ಮುದ್ರಿತ ಸಮಗ್ರ ವಚನ ಸಂಪುಟದೊಂದಿಗೆ ಹೋಲಿಸಿ ತಿದ್ದಲಾಗಿದೆ.', note_en: 'The vachanas of this dataset were first taken from Vachana Sanchaya, then corrected by hand against the printed Samagra Vachana Samputa.' },
    { title: 'ವಚನಗಳಲ್ಲಿ ವೈಚಾರಿಕತೆಯ ಮುಖಾಮುಖಿ', authors: 'ಕೃಷ್ಣಮೂರ್ತಿ ಜಿ.', venue: 'International Journal of Kannada Research, 10(3), 90–94', published_year: '2024', url: 'https://doi.org/10.22271/24545813.2024.v10.i3b.1022', note: 'ಆಕರಗಳ ಪಟ್ಟಿಯಲ್ಲಿ ವಚನ ಸಂಚಯ ಮೊದಲನೆಯದು.', note_en: 'Vachana Sanchaya is the first of its references.' },
    { title: 'ವಚನ ಸಾಹಿತ್ಯದಲ್ಲಿ ಸಾಮಾಜಿಕ ವಿಡಂಬನೆಯ ಸ್ವರೂಪ', authors: 'ಗಜಾನಂದ ಎಮ್.', venue: 'Zenodo', published_year: '2026', url: 'https://doi.org/10.5281/zenodo.21234523', note: 'ವಚನ ಸಂಚಯವನ್ನು ಆಕರವಾಗಿ ಹೆಸರಿಸಿದೆ.', note_en: 'Names Vachana Sanchaya as its source.' },
  ],
  examples: ['ಕಾಯಕ', 'ಭಕ್ತಿ', 'ಲಿಂಗ', 'ಅನುಭಾವ', 'ದಾಸೋಹ'],
  hint: 'ಕಾಯಕ, kayaka',
  /** Shown at the foot of every page. It speaks of the texts alone: introductions, meanings and book covers may belong to others. */
  licence: (c) => html`${c.t('ವಚನಗಳ ಪಠ್ಯ ಸಾರ್ವಜನಿಕ ಸ್ವತ್ತು:', 'The text of the vachanas is in the public domain:')} <a href="${c.t('https://creativecommons.org/publicdomain/zero/1.0/deed.kn', 'https://creativecommons.org/publicdomain/zero/1.0/')}" rel="license">CC0 1.0</a>. `,
  /** Printed glossaries loaded with `npm run import-glossary`, by the source of their entries. `read` is the book at the Internet Archive, `licence` stands beside each entry that is used under one, and `page` is where a printed page can be seen. `hidden` labels meanings that are not the ordinary ones; they come last. */
  dictionaries: {
    'ಮಹಾದೇವಪ್ಪ, ವಚನ ಪರಿಭಾಷಾಕೋಶ, ೨೦೦೧': {
      read: 'vachana_paribhashakosha001',
      licence: ['CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/'],
      page: (n) => `https://archive.org/details/vachana_paribhashakosha001/page/n${n + 31}`,
    },
    'ವಿದ್ಯಾಶಂಕರ, ವಚನ ಪರಿಭಾಷಾಕೋಶ, ೧೯೯೩': {
      hidden: ['ಬೆಡಗಿನ ಅರ್ಥ', 'Hidden meaning in bedagu vachanas'],
      read: 'shn.vachanaparibhash0000drsv',
      // Volume 15 of the set that the Department of Kannada and Culture released in 2014: https://commons.wikimedia.org/wiki/File:Kannada_and_culture_department_Govt_of_Karnataka_Declaration.pdf
      licence: ['CC BY-SA 3.0', 'https://creativecommons.org/licenses/by-sa/3.0/'],
      page: (n) => `https://archive.org/details/shn.vachanaparibhash0000drsv/page/n${n + 23}`,
    },
  },
  /** Books at the Internet Archive. Leave out to hide the page. */
  bookSearch: 'vachana OR ವಚನ OR sharana OR ಶರಣ OR basavanna OR ಬಸವಣ್ಣ',
  /** The kinds of books, in the order of the menu. The list of books names them by the word on the left. */
  bookCategories: {
    vachanas: ['ವಚನ ಸಂಪುಟಗಳು ಮತ್ತು ಸಂಗ್ರಹಗಳು', 'Vachana collections'], translations: ['ಅನುವಾದಗಳು', 'Translations'], shunyasampadane: ['ಶೂನ್ಯಸಂಪಾದನೆ', 'Shunyasampadane'],
    biography: ['ಶರಣರ ಜೀವನ ಚರಿತ್ರೆ', 'Lives of the sharanas'], studies: ['ಅಧ್ಯಯನ ಮತ್ತು ವಿಮರ್ಶೆ', 'Studies and criticism'], poetry: ['ಪುರಾಣ, ರಗಳೆ ಮತ್ತು ಕಾವ್ಯ', 'Puranas, ragales and poems'],
    fiction: ['ಕಾದಂಬರಿ ಮತ್ತು ನಾಟಕ', 'Novels and plays'], virashaiva: ['ವೀರಶೈವ ಮತ್ತು ಲಿಂಗಾಯತ', 'Virashaiva and Lingayat works'], modern: ['ಆಧುನಿಕ ವಚನಗಳು', 'Modern vachanas'], other: ['ಇತರೆ', 'Other related books'],
  },
  /** Address, names, and the logo from src/html.js. */
  social: [['https://www.facebook.com/vachanasanchaya', 'ಫೇಸ್‌ಬುಕ್', 'Facebook', 'facebook'], ['https://twitter.com/vachanasanchaya', 'ಟ್ವಿಟರ್', 'Twitter', 'x']],
  /** Public id of the payment button. Leave out to hide the support page. */
  razorpayButton: 'pl_FTB1pZqrFP6jrt',
  /** Terms of use. Text written in the admin replaces them, as for the other pages. */
  terms: (c) => html`<h1>${c.t('ಬಳಕೆಯ ನಿಯಮಗಳು', 'Terms of use')}</h1><div class="parts">
    <section><h2>${c.t('ವಚನಗಳು', 'The vachanas')}</h2><p>${c.t('ವಚನಗಳ ಪಠ್ಯ ಸಾರ್ವಜನಿಕ ಸ್ವತ್ತು. ಅದರ ಹಕ್ಕು ಯಾರಿಗೂ ಸೇರಿಲ್ಲ. ಯಾರು ಬೇಕಾದರೂ, ಯಾವ ಉದ್ದೇಶಕ್ಕಾದರೂ ಅನುಮತಿ ಕೇಳದೆ ಬಳಸಬಹುದು.', 'The text of the vachanas is in the public domain. Nobody owns the rights to it, and anyone may use it for any purpose without asking.')}</p></section>
    <section><h2>${c.t('ಮುದ್ರಿತ ಸಂಪುಟಗಳು', 'The printed volumes')}</h2><p>${c.en ? html`We use the volumes of Samagra Vachana Samputa under <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>. The Department of Kannada and Culture, Government of Karnataka, released its 15 volumes under this licence (<a href="${DECLARATION}">certificate of 18 August 2014</a>). When you reuse what the editors wrote, name the volume and share it under the same licence.` : html`ಸಮಗ್ರ ವಚನ ಸಂಪುಟಗಳನ್ನು <a href="https://creativecommons.org/licenses/by-sa/3.0/deed.kn">CC BY-SA 3.0</a> ಪರವಾನಗಿಯಡಿ ಬಳಸಿದ್ದೇವೆ. ಕರ್ನಾಟಕ ಸರ್ಕಾರದ ಕನ್ನಡ ಮತ್ತು ಸಂಸ್ಕೃತಿ ಇಲಾಖೆ ತನ್ನ ೧೫ ಸಂಪುಟಗಳನ್ನು ಈ ಪರವಾನಗಿಯಡಿ ಬಿಡುಗಡೆ ಮಾಡಿದೆ (<a href="${DECLARATION}">೧೮ ಆಗಸ್ಟ್ ೨೦೧೪ರ ಪ್ರಮಾಣಪತ್ರ</a>). ಸಂಪಾದಕರ ಬರಹವನ್ನು ಮರುಬಳಸುವಾಗ ಸಂಪುಟವನ್ನು ಹೆಸರಿಸಿ, ಅದೇ ಪರವಾನಗಿಯಡಿ ಹಂಚಿ.`}</p></section>
    <section><h2>${c.t('ಪದಗಳ ಅರ್ಥಗಳು', 'Word meanings')}</h2><p>${c.t('ಮುದ್ರಿತ ಪದಕೋಶಗಳಿಂದ ತೆಗೆದುಕೊಂಡ ಅರ್ಥಗಳ ಜೊತೆ ಆ ಪುಸ್ತಕದ ಹೆಸರಿದೆ. ಅವನ್ನು ಮರುಬಳಸುವ ಮೊದಲು ಆ ಪುಸ್ತಕದ ಪರವಾನಗಿ ನೋಡಿ.', 'Meanings taken from printed glossaries are credited to their books. Check the licence of the book before you reuse them.')}</p></section>
    <section><h2>${c.t('ನಮ್ಮನ್ನು ಉಲ್ಲೇಖಿಸಿ', 'Please cite us')}</h2><p>${c.t('ಇಲ್ಲಿನ ವಿಷಯವನ್ನು ಬಳಸಿದಾಗ ವಚನ ಸಂಚಯವನ್ನು ಉಲ್ಲೇಖಿಸಿ ಎಂದು ಕೋರುತ್ತೇವೆ. ಇದು ನಿಬಂಧನೆಯಲ್ಲ, ಆದರೆ ಈ ಯೋಜನೆಯನ್ನು ಮುಂದುವರಿಸಲು ನೆರವಾಗುತ್ತದೆ. ಪ್ರತಿ ವಚನದ "ಉಲ್ಲೇಖ" ಗುಂಡಿ ಸಿದ್ಧ ಉಲ್ಲೇಖವನ್ನು ಕೊಡುತ್ತದೆ.', 'When you use the vachanas from this site, we ask you to cite Vachana Sanchaya. It is not a condition, but it helps us keep this project active. The Cite button of each vachana gives you a ready citation.')}</p></section>
    <section><h2>${c.t('ವಾಣಿಜ್ಯೇತರ ಯೋಜನೆ', 'A non-commercial project')}</h2><p>${c.t('ಈ ತಾಣವನ್ನು ಲಾಭಕ್ಕಾಗಿ ನಡೆಸುತ್ತಿಲ್ಲ.', 'This site is not run for profit.')}</p>${c.site.config.amazonTag ? html`<p lang="en">As an Amazon Associate I earn from qualifying purchases.</p>` : ''}</section>
    <section><h2>${c.t('ಏನಾದರೂ ತೆಗೆಯಬೇಕೇ?', 'Should something be removed?')}</h2><p><a href="${c.href('/removal-request')}">${c.t('ತೆಗೆದುಹಾಕಲು ಮನವಿ', 'Ask for something to be removed')}</a></p></section></div>`,
  about: (c) => html`<h1>${c.t('ವಚನ ಸಂಚಯದ ಬಗ್ಗೆ', 'About Vachana Sanchaya')}</h1>
    <p class="opening">${c.t('ವಚನ ಸಂಚಯ ಕನ್ನಡ ಸಾಹಿತ್ಯಾಸಕ್ತರು, ಸಂಶೋಧಕರು ಮತ್ತು ವಿದ್ಯಾರ್ಥಿಗಳಿಗಾಗಿ ರೂಪಿಸಿದ ಮುಕ್ತ ವೇದಿಕೆ. ಇದು ಕನ್ನಡ ಸಂಚಯ ಯೋಜನೆಯ ಭಾಗ, ಮತ್ತು ವಾಣಿಜ್ಯೇತರ ಯೋಜನೆ. ಲಾಭದ ಉದ್ದೇಶವಿಲ್ಲದೆ, ಶಾಸ್ತ್ರೀಯ ಕನ್ನಡ ಸಾಹಿತ್ಯದ ಸಂಶೋಧನೆಗೆ ಬೇಕಾದ ತಾಂತ್ರಿಕ ಸಾಧನಗಳನ್ನು ಎಲ್ಲರಿಗೂ ಒದಗಿಸುವುದು ನಮ್ಮ ಗುರಿ.', 'Vachana Sanchaya is an open platform for readers, researchers and students of Kannada literature. It is part of Kannada Sanchaya, a community that builds language technology together. It is a non-commercial project, not run for profit.')}</p>
    <div class="about"><section><h2>${c.t('ಹಿನ್ನೆಲೆ', 'How it began')}</h2>
    <p>${c.t('೨೦೧೩ರಲ್ಲಿ ಪ್ರೊ. ಓ.ಎಲ್. ನಾಗಭೂಷಣ ಸ್ವಾಮಿ ಮತ್ತು ಲೇಖಕ, ಪ್ರಕಾಶಕ ವಸುಧೇಂದ್ರ ಅವರ ವಚನ ಸಂಶೋಧನೆಗೆ ನೆರವಾಗುವಾಗ ಈ ಕೆಲಸ ಆರಂಭವಾಯಿತು. ಆಗ ಲಭ್ಯವಿದ್ದ ವಚನಗಳು ಯೂನಿಕೋಡ್‌ನಲ್ಲಿ ಇರಲಿಲ್ಲ, ಹಾಗಾಗಿ ಹುಡುಕಲು ಆಗುತ್ತಿರಲಿಲ್ಲ.', 'The work began in 2013, while helping Professor O.L. Nagabhushana Swamy and the author and publisher Vasudhendra with research on the vachanas. The texts available then were not in Unicode, so they could not be searched.')}</p>
    <p>${c.t('ಪವಿತ್ರ ಹಂಚಗಯ್ಯ ಪಠ್ಯವನ್ನು ಯೂನಿಕೋಡ್‌ಗೆ ಪರಿವರ್ತಿಸಿದರು, ಓಂಶಿವಪ್ರಕಾಶ್ ವೇದಿಕೆಯ ವಿನ್ಯಾಸ ರೂಪಿಸಿದರು, ದೇವರಾಜ್ ಅದನ್ನು ನಿರ್ಮಿಸಿದರು. ವಾರಾಂತ್ಯ ಮತ್ತು ರಜಾದಿನಗಳಲ್ಲಿ, ಮುಕ್ತ ತಂತ್ರಾಂಶಗಳನ್ನು ಬಳಸಿ ಈ ಯೋಜನೆ ಬೆಳೆಯಿತು.', 'Pavithra Hanchagaiah converted the texts to Unicode, Omshivaprakash designed the platform and Devaraju built it. The project grew over weekends and holidays, using free and open source software.')}</p>
    <h2>${c.t('ಆವೃತ್ತಿಗಳು', 'Versions')}</h2><dl class="versions">${HISTORY.map(([v, kn, en]) => html`<div><dt>${v}</dt><dd>${c.t(kn, en)}</dd></div>`)}</dl></section>
    <aside><h2>${c.t('ಮಾರ್ಗದರ್ಶನ', 'Guidance')}</h2><ul><li>${c.t('ವಸುಧೇಂದ್ರ', 'Vasudhendra')}</li><li>${c.t('ಓ.ಎಲ್. ನಾಗಭೂಷಣ ಸ್ವಾಮಿ', 'O.L. Nagabhushana Swamy')}</li></ul>
    <h2>${c.t('ತಂತ್ರಜ್ಞರ ತಂಡ', 'Technical team')}</h2><ul><li>${c.t('ದೇವರಾಜ್ ಕೆ.', 'Devaraj K.')}</li><li>${c.t('ಪವಿತ್ರ ಹೆಚ್.', 'Pavithra H.')}</li><li>${c.t('ಓಂಶಿವಪ್ರಕಾಶ್ ಎಚ್.ಎಲ್.', 'Omshivaprakash H.L.')}</li></ul>
    <h2>${c.t('ಇನ್ನಷ್ಟು', 'More')}</h2><ul><li><a href="https://sanchaya.org">${c.t('ಕನ್ನಡ ಸಂಚಯ', 'Kannada Sanchaya')}</a></li><li><a href="https://pada.sanchaya.net/about">${c.t('ಸಂಚಯ ತಂಡ', 'The Sanchaya team')}</a></li><li><a href="https://sanchi.org">${c.t('ಸಂಚಿ ಪ್ರತಿಷ್ಠಾನ', 'Sanchi Foundation')}</a></li></ul></aside></div>
    <section class="press"><h2>${c.t('ಸುದ್ದಿಯಲ್ಲಿ', 'In the news')}</h2><ul>${PRESS.map(([url, title, where]) => html`<li><a href="${url}">${title}</a> <span class="quiet">${where}</span></li>`)}</ul></section>`,
};
