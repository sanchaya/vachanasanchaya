import { readFileSync } from 'node:fs';
import { html, icon } from '../src/html.js';
import theses from './vachana-theses.js';

/** Writing about the site, the newest first: date, title, where in Kannada and English, address, and others that carried the same article. Open each before adding it. */
const PRESS = [
  ['2024', 'Ramanashree Sharana Uttejana Award 2024: Omshivaprakash H. L.', ['ರಮಣಶ್ರೀ ಪ್ರತಿಷ್ಠಾನ', 'Ramanashree Pratishthana'], 'https://ramanashreesharanaawards.com/award-archives/2024-english/'],
  ['2021-12-22', '22 in 2022: Omshivaprakash H L', ['ಡೆಕ್ಕನ್ ಹೆರಾಲ್ಡ್', 'Deccan Herald'], 'https://22in22.deccanherald.com/omshivaprakash-h-l'],
  ['2021-06-21', 'How Bengaluru techies are saving Kannada literature', ['ದಿ ಫೆಡರಲ್', 'The Federal'], 'https://thefederal.com/the-eighth-column/how-bengaluru-techies-are-saving-kannada-literature'],
  ['2020-12-02', 'ಸಮಗ್ರ ವಚನ ಸಂಪುಟ ಪುಸ್ತಕಗಳ ಡಿಜಿಟಲೀಕರಣ', ['ಸಂಚಯ', 'Sanchaya'], 'https://sanchaya.org/%e0%b2%b8%e0%b2%ae%e0%b2%97%e0%b3%8d%e0%b2%b0-%e0%b2%b5%e0%b2%9a%e0%b2%a8-%e0%b2%b8%e0%b2%82%e0%b2%aa%e0%b3%81%e0%b2%9f-%e0%b2%aa%e0%b3%81%e0%b2%b8%e0%b3%8d%e0%b2%a4%e0%b2%95%e0%b2%97%e0%b2%b3/'],
  ['2015-02-01', 'Techies to help make digitised Kannada books accessible', ['ದಿ ಹಿಂದೂ', 'The Hindu'], 'https://www.thehindu.com/news/national/karnataka/techies-to-help-make-digitised-kannada-books-accessible/article6843017.ece'],
  ['2014-12-23', "Now read 'Vachanas' online", ['ದಿ ಎಕನಾಮಿಕ್ ಟೈಮ್ಸ್', 'The Economic Times'], 'https://economictimes.indiatimes.com/magazines/panache/now-read-vachanas-online/articleshow/45611801.cms'],
  ['2014-12-20', 'Conserving Linguistic Heritage the FOSS way', ['ಸಂಚಯ, ಸ್ವತಂತ್ರ ೨೦೧೪ರ ಉಪನ್ಯಾಸ', 'Sanchaya, a talk at Swatantra 2014'], 'https://sanchaya.org/conserving-linguistic-heritage-the-foss-way/'],
  ['2014-10-25', 'Basavakalyan Development Board to support online Vachana research tool', ['ದಿ ಹಿಂದೂ', 'The Hindu'], 'https://www.thehindu.com/todays-paper/tp-national/tp-karnataka/basavakalyan-development-board-to-support-online-vachana-research-tool/article6532005.ece'],
  ['2014-07-06', 'ಅಕ್ಷಯ ಸಂಚಯ', ['ಉದಯವಾಣಿ', 'Udayavani'], 'https://sanchaya.org/%e0%b2%85%e0%b2%95%e0%b3%8d%e0%b2%b7%e0%b2%af-%e0%b2%b8%e0%b2%82%e0%b2%9a%e0%b2%af/'],
  ['2014-06-29', 'ವಚನ ಬಹುವಚನ', ['ಉದಯವಾಣಿ', 'Udayavani'], 'https://sanchaya.org/%e0%b2%b5%e0%b2%9a%e0%b2%a8-%e0%b2%ac%e0%b2%b9%e0%b3%81%e0%b2%b5%e0%b2%9a%e0%b2%a8/'],
  ['2014-03-12', 'Vachana Sanchaya: 11th century Kannada literature to enrich Wikisource', ['ವಿಕಿಮೀಡಿಯ ಬ್ಲಾಗ್', 'Wikimedia blog'], 'https://diff.wikimedia.org/2014/03/12/11th-century-kannada-literature-to-enrich-wikisource/', [
    ['Global Voices', 'https://globalvoices.org/2014/03/18/11th-century-kannada-literature-available-on-wikisource/'],
    ['Opensource.com', 'https://opensource.com/life/14/3/wikipedia-project-hindu-poetry'],
    ['DNA', 'https://cis-india.org/openness/blog-old/dna-march-30-2014-rohini-lakshane-11th-century-kannada-literature-now-on-wikisource'],
    ['FOSS Force', 'https://fossforce.com/2014/04/open-source-project-brings-11th-century-kannada-verses-online/'],
    ['Open Access Week', 'https://cis-india.org/openness/blog-old/openaccessweek-april-3-2014-subhashish-panigrahi-vachana-sanchaya'],
    ['Centre for Internet and Society', 'https://cis-india.org/openness/blog-old/vachana-sanchaya-11th-century-kannada-literature-to-enrich-wikisource'],
  ]],
  ['2014-03-04', 'Vachana site gets more than 5 lakh hits', ['ದಿ ಹಿಂದೂ', 'The Hindu'], 'https://www.thehindu.com/news/national/karnataka/vachana-site-gets-more-than-5-lakh-hits/article5733383.ece'],
  ['2014-02-09', 'Vachana Vijayotsava in Bidar from February 12', ['ದಿ ಹಿಂದೂ', 'The Hindu'], 'https://www.thehindu.com/todays-paper/tp-national/tp-karnataka/vachana-vijayotsava-in-bidar-from-february-12/article5669528.ece'],
  ['2014-02-04', 'ವಚನಗಳ ಸಂಗ್ರಹ ಹೊತ್ತ ವಿಶಿಷ್ಟ ವೆಬ್ ತಾಣ', ['ಒನ್‌ಇಂಡಿಯಾ ಕನ್ನಡ', 'OneIndia Kannada'], 'https://kannada.oneindia.com/news/karnataka/vachana-sanchaya-net-website-a-unique-collection-vachanas-081446.html'],
  ['2014-02-02', 'ಜಾಲತಾಣದಲ್ಲೀಗ ವಚನಗಳ ಅನುರಣನ', ['ವಾರ್ತಾ ಭಾರತಿ', 'Vartha Bharati'], 'https://sanchaya.org/%e0%b2%9c%e0%b2%be%e0%b2%b2%e0%b2%a4%e0%b2%be%e0%b2%a3%e0%b2%a6%e0%b2%b2%e0%b3%8d%e0%b2%b2%e0%b3%80%e0%b2%97-%e0%b2%b5%e0%b2%9a%e0%b2%a8%e0%b2%97%e0%b2%b3-%e0%b2%85%e0%b2%a8%e0%b3%81%e0%b2%b0%e0%b2%a3/'],
  ['2014-01-30', 'ಅನಿರ್ವಚನ, ಇ ನಿರ್ವಚನ', ['ಪ್ರಜಾವಾಣಿ', 'Prajavani'], 'https://www.prajavani.net/article/%E0%B2%85%E0%B2%A8%E0%B2%BF%E0%B2%B0%E0%B3%8D%E0%B2%B5%E0%B2%9A%E0%B2%A8-%E0%B2%87-%E0%B2%A8%E0%B2%BF%E0%B2%B0%E0%B3%8D%E0%B2%B5%E0%B2%9A%E0%B2%A8'],
  ['2014-01-20', 'ವಚನ ಸಂಚಯವನ್ನು ಜನರಿಗೆ ಪರಿಚಯಿಸಿದ ಮೊದಲ ಪ್ರಕಟಣೆ', ['ಪ್ರಜಾವಾಣಿ', 'Prajavani'], 'https://sanchaya.org/%e0%b2%b5%e0%b2%9a%e0%b2%a8-%e0%b2%b8%e0%b2%82%e0%b2%9a%e0%b2%af%e0%b2%b5%e0%b2%a8%e0%b3%8d%e0%b2%a8%e0%b3%81-%e0%b2%9c%e0%b2%a8%e0%b2%b0%e0%b2%bf%e0%b2%97%e0%b3%86-%e0%b2%aa%e0%b2%b0%e0%b2%bf/'],
];
/** What the site can do, each with a page that shows it: address, name and explanation in Kannada and English. */
const FEATURES = [
  ['search', 'ಹುಡುಕಿ', 'Search', [
    ['/vachanas?vachana=ಕಾಯಕ', 'ಪದ ಅಥವಾ ಸಾಲು', 'A word or a line', 'ಕನ್ನಡದಲ್ಲಿ ಬರೆಯಿರಿ, ಅಥವಾ kayaka ಎಂದು. ಪದದ ಭಾಗ, ಆರಂಭ, ಕೊನೆಯಿಂದಲೂ ಸಿಗುತ್ತದೆ', 'Type in Kannada, or kayaka in Latin letters. Parts, beginnings and endings work too'],
    ['/vachanakaaras', 'ವಚನಕಾರರು', 'Vachanakaras', 'ಹೆಸರು, ಅಂಕಿತನಾಮ, ಪರಿಚಯ ಮತ್ತು ಎಲ್ಲ ವಚನಗಳು', 'Name, signature name, introduction and all their vachanas'],
    ['/vachanas', 'ಮೊದಲ ಅಕ್ಷರ', 'First letter', 'ಅಕ್ಷರದಿಂದ ಆರಿಸಿ, ಒಬ್ಬರು ಅಥವಾ ಹಲವು ವಚನಕಾರರಿಗೆ ಸೀಮಿತಗೊಳಿಸಿ', 'Browse by letter, and keep to one or several vachanakaras'],
    ['/glossaries', 'ಪದಕೋಶ', 'Glossary', 'ವಚನಗಳ ಪದಗಳು ಮತ್ತು ಪರಿಭಾಷೆಯ ಅರ್ಥ', 'What the words and terms of the vachanas mean'],
  ]],
  ['book', 'ಓದಿ', 'Read', [
    ['/vachanas/random', 'ಒತ್ತಿದ ಪದದ ಅರ್ಥ', 'Meanings at a touch', 'ಓದುವಾಗ ಯಾವ ಪದವನ್ನಾದರೂ ಒತ್ತಿ', 'Press any word while you read'],
    ['/', 'ಇಂದಿನ ವಚನ', 'Vachana of the day', 'ಪ್ರತಿದಿನ ಹೊಸದೊಂದು, ಹಂಚಲು ಚಿತ್ರದೊಂದಿಗೆ', 'A new one every day, with a picture to share'],
    ['/help', 'ಆರು ಲಿಪಿಗಳು ಮತ್ತು ಧ್ವನಿ', 'Six scripts, and a voice', 'ISO 15919, ದೇವನಾಗರಿ, ತೆಲುಗು, ತಮಿಳು, ಮಲಯಾಳಂನಲ್ಲೂ ಓದಿ. ಸಾಧನದಲ್ಲಿ ಕನ್ನಡ ಧ್ವನಿ ಇದ್ದರೆ ಕೇಳಿ', 'Kannada, ISO 15919, Devanagari, Telugu, Tamil or Malayalam. Listen, if your device has a Kannada voice'],
    ['/vachanas/saved', 'ಉಳಿಸಿದ ವಚನಗಳು', 'Saved vachanas', 'ವರ್ಗಗಳಾಗಿ ಜೋಡಿಸಿ. ಆ್ಯಪ್ ಆಗಿ ಸ್ಥಾಪಿಸಿದರೆ ಇಂಟರ್ನೆಟ್ ಇಲ್ಲದೆಯೂ ಓದಿ', 'Sort them into categories. Install the site as an app to read them offline'],
  ]],
  ['chart', 'ಸಂಶೋಧಿಸಿ', 'Research', [
    ['/vachanas?view=kwic&vachana=ಅನುಭಾವ', 'ಸಂದರ್ಭ ಸೂಚಿ', 'Concordance', 'ಪದದ ಪ್ರತಿ ಬಳಕೆ, ಅದರ ಸಾಲಿನೊಂದಿಗೆ', 'Every use of a word, in its line'],
    ['/research', 'ಪದಗಳ ಬಳಕೆ', 'Word frequencies', 'ಯಾವ ಪದ ಎಷ್ಟು ಬಾರಿ, ಯಾರಲ್ಲಿ', 'Which words come how often, and with whom'],
    ['/ngram?words=ಕಾಯಕ,ಭಕ್ತಿ', 'ಪದಗಳ ಹೋಲಿಕೆ', 'Words side by side', 'ಶತಮಾನ ಮತ್ತು ವಚನಕಾರರ ಪ್ರಕಾರ ನಕ್ಷೆ', 'A chart by century or by vachanakara'],
    ['/vachanas?view=near&vachana=ಲಿಂಗ', 'ಜೊತೆಯ ಪದಗಳು', 'Nearby words', 'ಒಂದು ಪದದ ಹತ್ತಿರ ಹೆಚ್ಚಾಗಿ ಬರುವ ಪದಗಳು', 'The company a word keeps'],
    ['/phrases', 'ಮರುಕಳಿಸುವ ಪದಗುಚ್ಛಗಳು', 'Repeated phrases', 'ಎರಡರಿಂದ ಐದು ಪದಗಳ ಗುಚ್ಛಗಳು', 'Runs of two to five words that recur'],
    ['/compare', 'ವಚನಕಾರರ ಹೋಲಿಕೆ', 'Vachanakaras compared', 'ಒಬ್ಬರು ಇನ್ನೊಬ್ಬರಿಗಿಂತ ಹೆಚ್ಚು ಬಳಸುವ ಪದಗಳು', 'The words that set two of them apart'],
    ['/vachanas/ai_search', 'ಎಐ ಸಂಶೋಧನೆ', 'AI research', 'ವಚನಗಳನ್ನು ಆಧಾರವಾಗಿ ಕೊಡುವ ಉತ್ತರ, ನಿಮ್ಮದೇ ಎಪಿಐ ಕೀಯೊಂದಿಗೆ', 'Answers that show their vachanas, with your own API key'],
  ]],
  ['quote', 'ಉಲ್ಲೇಖಿಸಿ, ಹಂಚಿ', 'Cite and share', [
    ['/help', 'ಉಲ್ಲೇಖ', 'Citations', 'ಪ್ರತಿ ವಚನಕ್ಕೂ ಎಂಎಲ್‌ಎ, ಎಪಿಎ, ಚಿಕಾಗೊ ಮತ್ತು BibTeX', 'MLA, APA, Chicago and BibTeX for every vachana'],
    ['/reading-lists', 'ಓದುವ ಪಟ್ಟಿಗಳು', 'Reading lists', 'ತರಗತಿಗಾಗಿ ವಚನಗಳನ್ನು ಆರಿಸಿ ಒಂದೇ ಕೊಂಡಿಯಲ್ಲಿ ಹಂಚಿ', 'Choose vachanas for a class and share one link'],
    ['/word-of-the-week', 'ವಾರದ ಪದ', 'Word of the week', 'ಒಂದೇ ಪದ, ಬೇರೆ ಬೇರೆ ವಚನಕಾರರ ಮಾತಿನಲ್ಲಿ', 'One word, as different vachanakaras used it'],
  ]],
  ['bookmark', 'ಪುಸ್ತಕಗಳು', 'Books', [
    ['/books', 'ವಚನ ಸಾಹಿತ್ಯದ ಪುಸ್ತಕಗಳು', 'Books on Vachana Sahitya', 'ಸ್ಕ್ಯಾನ್ ಆದವನ್ನು ಇಲ್ಲೇ ಓದಿ, ಮಾರಾಟದಲ್ಲಿರುವುದನ್ನು ಕೊಳ್ಳಿ', 'Read the scanned ones here, and find where to buy others'],
    ['/theses', 'ಸಂಶೋಧನ ಪ್ರಬಂಧಗಳು', 'Theses', 'ವಚನ ಸಾಹಿತ್ಯದ ಬಗ್ಗೆ ವಿಶ್ವವಿದ್ಯಾಲಯದ ಸಂಶೋಧನೆ, ವಿಷಯದ ಪ್ರಕಾರ', 'University research on vachana literature, by subject'],
    ['/reference_books', 'ಆಧಾರ ಗ್ರಂಥಗಳು', 'Sources', 'ಈ ಪಠ್ಯ ಬಂದ ಮುದ್ರಿತ ಸಂಪುಟಗಳು', 'The printed volumes these texts come from'],
  ]],
  ['edit', 'ಜೊತೆಯಾಗಿ', 'Together', [
    ['/take-part', 'ತಿದ್ದುಪಡಿ ಸೂಚಿಸಿ', 'Suggest a correction', 'ತಪ್ಪು ಕಂಡರೆ ತಿಳಿಸಿ. ಪರಿಶೀಲಕರು ನೋಡಿ ಸೇರಿಸುತ್ತಾರೆ', 'Tell us about a mistake. A reviewer checks it first'],
    ['/help', 'ಟಿಪ್ಪಣಿಗಳು', 'Notes', 'ಖಾತೆಯೊಂದಿಗೆ ವಚನದ ಸಾಲಿಗೆ ಖಾಸಗಿ ಅಥವಾ ಸಾರ್ವಜನಿಕ ಟಿಪ್ಪಣಿ ಬರೆಯಿರಿ', 'With an account, write private or public notes on a passage'],
    ['/cited-by', 'ಈ ತಾಣ ಬಳಸಿದ ಸಂಶೋಧನೆ', 'Research that cites this site', 'ಪ್ರಬಂಧಗಳು ಮತ್ತು ದತ್ತಾಂಶಗಳು', 'Papers and datasets'],
  ]],
];

/** The department's certificate for its books, signed by the director. It names no edition. */
const DECLARATION = 'https://commons.wikimedia.org/wiki/File:Kannada_and_culture_department_Govt_of_Karnataka_Declaration.pdf';

/** The women whose vachanas are in volume 5 of Samagra Vachana Samputa (ಶಿವಶರಣೆಯರ ವಚನ ಸಂಪುಟ, ed. Veeranna Rajur), all 35 of its list, by their names on this site.
    The last two are known only by their signature names; the volume counts them among the women. */
const WOMEN = [
  'ಅಕ್ಕಮಹಾದೇವಿ', 'ಅಕ್ಕಮ್ಮ', 'ಅಮುಗೆ ರಾಯಮ್ಮ', 'ಆಯ್ದಕ್ಕಿ ಲಕ್ಕಮ್ಮ',
  'ಉರಿಲಿಂಗಪೆದ್ದಿಗಳ ಪುಣ್ಯಸ್ತ್ರೀ ಕಾಳವ್ವೆ', 'ಎಡೆಮಠದ ನಾಗಿದೇವಯ್ಯಗಳ ಪುಣ್ಯಸ್ತ್ರೀ ಮಸಣಮ್ಮ', 'ಕದಿರಕಾಯಕದ ಕಾಳವ್ವೆ', 'ಕದಿರರೆಮ್ಮವ್ವೆ',
  'ಕನ್ನಡಿಕಾಯಕದ ರೇಮಮ್ಮ', 'ಕಾಟಕೂಟಯ್ಯಗಳ ಪುಣ್ಯಸ್ತ್ರೀ ರೇಚವ್ವೆ', 'ಕಾಲಕಣ್ಣಿಯ ಕಾಮಮ್ಮ', 'ಕೊಂಡೆಮಂಚಣ್ಣಗಳ ಪುಣ್ಯಸ್ತ್ರೀ ಲಕ್ಷ್ಮಮ್ಮ',
  'ಕೊಟ್ಟಣದ ಸೋಮಮ್ಮ', 'ಗಂಗಾಂಬಿಕೆ', 'ಗಜೇಶಮಸಣಯ್ಯಗಳ ಪುಣ್ಯಸ್ತ್ರೀ', 'ಗುಂಡಯ್ಯಗಳ ಪುಣ್ಯಸ್ತ್ರೀ ಕೇತಲದೇವಿ',
  'ಗೊಗ್ಗವ್ವೆ', 'ದಸರಯ್ಯಗಳ ಪುಣ್ಯಸ್ತ್ರೀ ವೀರಮ್ಮ', 'ದುಗ್ಗಳೆ', 'ನಾಗಲಾಂಬಿಕೆ',
  'ನೀಲಮ್ಮ', 'ಬತ್ತಲೇಶ್ವರನ ಪುಣ್ಯಸ್ತ್ರೀ ಗುಡ್ಡವ್ವೆ', 'ಬಾಚಿಕಾಯಕದ ಬಸವಯ್ಯಗಳ ಪುಣ್ಯಸ್ತ್ರೀ ಕಾಳವ್ವೆ', 'ಬೊಂತಾದೇವಿ',
  'ಮುಕ್ತಾಯಕ್ಕ', 'ಮೋಳಿಗೆ ಮಹಾದೇವಿ', 'ರಾಯಸದ ಮಂಚಣ್ಣಗಳ ಪುಣ್ಯಸ್ತ್ರೀ ರಾಯಮ್ಮ', 'ರೇವಣಸಿದ್ಧಯ್ಯಗಳ ಪುಣ್ಯಸ್ತ್ರೀ ರೇಕಮ್ಮ',
  'ಸತ್ಯಕ್ಕ', 'ಸಿದ್ಧಬುದ್ಧಯ್ಯಗಳ ಪುಣ್ಯಸ್ತ್ರೀ ಕಾಳವ್ವೆ', 'ಸೂಳೆಸಂಕವ್ವೆ', 'ಹಡಪದಪ್ಪಣ್ಣಗಳ ಪುಣ್ಯಸ್ತ್ರೀ ಲಿಂಗಮ್ಮ',
  'ಹಾದರಕಾಯಕದ ಮಾರಯ್ಯಗಳ ಪುಣ್ಯಸ್ತ್ರೀ ಗಂಗಮ್ಮ', 'ಕುರಂಗೇಶ್ವರಲಿಂಗ', 'ಮಸಣಯ್ಯಪ್ರಿಯ ಮಾರೇಶ್ವರಲಿಂಗ',
];

export default {
  name: ['ವಚನ ಸಂಚಯ', 'Vachana Sanchaya'],
  /** Marked as women in the database once. After that the admin decides, on the page of each vachanakara. */
  women: WOMEN,
  mark: 'ವ',
  /** Width and height of public/icons/vachana-logo.png. Without it the icon is drawn from mark and accent. */
  logo: [192, 192],
  /** The same for vachana-wordmark.png, the name drawn as letters. Without it the name is plain text. */
  wordmark: [755, 108],
  /** What search engines are told about the site as a whole. */
  seo: {
    title: ['Vachana Sanchaya — ವಚನ ಸಂಚಯ | ವಚನ ಸಾಹಿತ್ಯ ಸಂಶೋಧನೆ', 'Vachana Sanchaya — ವಚನ ಸಂಚಯ | Study Vachana Sahitya'],
    description: ['ವಚನ ಸಂಚಯ (Vachana Sanchaya): ವಚನ ಸಾಹಿತ್ಯ (Vachana Sahitya) ಓದಿ, ಹುಡುಕಿ, ಅಧ್ಯಯನ ಮಾಡಿ: ಬಸವಣ್ಣ, ಅಲ್ಲಮಪ್ರಭು, ಅಕ್ಕಮಹಾದೇವಿ ಮತ್ತು ೨೪೦ಕ್ಕೂ ಹೆಚ್ಚು ವಚನಕಾರರ ೨೦,೦೦೦ಕ್ಕೂ ಹೆಚ್ಚು ವಚನಗಳು, ಪದಗಳ ಅರ್ಥ ಮತ್ತು ಸಂದರ್ಭ ಸೂಚಿಯೊಂದಿಗೆ.', 'Vachana Sanchaya (ವಚನ ಸಂಚಯ): read, search and study Vachana Sahitya, the Kannada vachana literature: more than 20,000 vachanas by Basavanna, Allamaprabhu, Akka Mahadevi and over 240 other vachanakaras, with meanings and a concordance.'],
    keywords: ['ವಚನ ಸಂಚಯ', 'ವಚನ ಸಾಹಿತ್ಯ', 'ವಚನಗಳು', 'ವಚನಕಾರರು', 'ಶರಣ ಸಾಹಿತ್ಯ', 'ಬಸವಣ್ಣನವರ ವಚನಗಳು', 'ಅಕ್ಕಮಹಾದೇವಿ ವಚನಗಳು', 'Vachana Sanchaya', 'Vachana Sahitya', 'Kannada vachanagalu', 'vachanakara', 'vachanakaara', 'Sharana Sahitya', 'Basavanna vachana'],
    otherNames: ['Vachana Sahitya Sanchaya', 'Vachanasanchaya', 'ವಚನ ಸಾಹಿತ್ಯ ಸಂಚಯ'],
    about: ['ವಚನ ಸಂಚಯ (Vachana Sanchaya) ಯೋಜನೆಯ ಹಿನ್ನೆಲೆ, ತಂಡ, ಸೌಲಭ್ಯಗಳು ಮತ್ತು ಈ ತಾಣದ ಬಗ್ಗೆ ಬಂದ ಲೇಖನಗಳು.', 'The story of Vachana Sanchaya (ವಚನ ಸಂಚಯ), the people behind it, what the site can do, and what has been written about it.'],
    /** Opening text on the home page, for readers who come from a search engine. */
    intro: (c) => html`<h2>${c.t('ವಚನ ಸಾಹಿತ್ಯ ಎಂದರೇನು?', 'What is Vachana Sahitya?')}</h2>
      <p>${c.t('ವಚನ ಸಾಹಿತ್ಯ (Vachana Sahitya) ಹನ್ನೊಂದನೇ ಶತಮಾನದಲ್ಲಿ ಆರಂಭವಾಗಿ ಹನ್ನೆರಡನೇ ಶತಮಾನದ ಶರಣ ಚಳವಳಿಯಲ್ಲಿ ಅರಳಿದ ಕನ್ನಡ ಸಾಹಿತ್ಯ ಪ್ರಕಾರ. ಬಸವಣ್ಣ, ಅಲ್ಲಮಪ್ರಭು, ಅಕ್ಕಮಹಾದೇವಿ, ಚೆನ್ನಬಸವಣ್ಣ ಮೊದಲಾದ ವಚನಕಾರರು ಆಡುಮಾತಿಗೆ ಹತ್ತಿರವಾದ ಗದ್ಯದಲ್ಲಿ ಭಕ್ತಿ, ಕಾಯಕ, ಸಮಾನತೆ ಮತ್ತು ಅನುಭಾವದ ಬಗ್ಗೆ ಬರೆದರು. ಪ್ರತಿ ವಚನದಲ್ಲಿ ಸಾಮಾನ್ಯವಾಗಿ ಅವರ ಅಂಕಿತನಾಮ ಇರುತ್ತದೆ.', 'Vachana Sahitya (ವಚನ ಸಾಹಿತ್ಯ) is a form of Kannada writing that began in the eleventh century and flourished with the Sharana movement of the twelfth. Vachanakaras such as Basavanna, Allamaprabhu, Akka Mahadevi and Channabasavanna wrote in rhythmic prose close to everyday speech, about devotion, work, equality and inner experience. A vachana usually carries the signature name, or ankita, of its author.')}</p>
      <p>${c.t('ವಚನ ಸಂಚಯ (Vachana Sanchaya) ಈ ವಚನಗಳನ್ನು ಒಂದೆಡೆ ಉಚಿತವಾಗಿ ಓದಲು, ಹುಡುಕಲು ಮತ್ತು ಸಂಶೋಧಿಸಲು ಇರುವ ಮುಕ್ತ ತಾಣ.', 'Vachana Sanchaya (ವಚನ ಸಂಚಯ) is a free and open site to read, search and research these vachanas in one place.')} <a href="${c.href('/about_us')}">${c.t('ಯೋಜನೆಯ ಬಗ್ಗೆ', 'About the project')}</a></p>`,
  },
  /** The word of the week, one after the other from 21 December 2026. Add new ones at the end: changing the order changes past weeks. */
  /** Questions for a scholar about whose vachana it is, answered at a private address (npm run review-link). */
  nameQuestions: JSON.parse(readFileSync(new URL('./vachana-names.json', import.meta.url))),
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
  /** Words of the own glossary that end so have a meaning that is not the ordinary one, and this label says which. */
  hiddenMark: ['(ಬೆ)', ['ಬೆಡಗಿನ ಅರ್ಥ', 'Hidden meaning in bedagu vachanas']],
  /** Printed glossaries loaded with `npm run import-glossary`, by the source of their entries. `read` is the book at the Internet Archive, `licence` stands beside each entry that is used under one, and `page` is where a printed page can be seen. `general` marks a dictionary of the whole language, at the address `url`: only its words that occur in the texts are in ಪದಕೋಶ, after the others. `extra` marks one whose meanings are shown apart, as additional meanings from other dictionaries. `hidden` labels meanings that are not the ordinary ones; they come last. */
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
    'Kittel, 1894': { general: true, url: 'https://dsal.uchicago.edu/dictionaries/kittel/' },
    'V. Krishna, Alar': { general: true, extra: true, url: 'https://alar.ink', licence: ['ODbL', 'https://opendatacommons.org/licenses/odbl/1-0/'] },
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
  /** Public id of the Razorpay payment button. Leave out to hide the donation page. */
  razorpayButton: 'pl_FTB1pZqrFP6jrt',
  /** Terms of use. Text written in the admin replaces them, as for the other pages. */
  terms: (c) => html`<h1>${c.t('ಬಳಕೆಯ ನಿಯಮಗಳು', 'Terms of use')}</h1><div class="parts">
    <section><h2>${c.t('ವಚನಗಳು', 'The vachanas')}</h2><p>${c.t('ವಚನಗಳ ಪಠ್ಯ ಸಾರ್ವಜನಿಕ ಸ್ವತ್ತು. ಅದರ ಹಕ್ಕು ಯಾರಿಗೂ ಸೇರಿಲ್ಲ. ಯಾರು ಬೇಕಾದರೂ, ಯಾವ ಉದ್ದೇಶಕ್ಕಾದರೂ ಅನುಮತಿ ಕೇಳದೆ ಬಳಸಬಹುದು.', 'The text of the vachanas is in the public domain. Nobody owns the rights to it, and anyone may use it for any purpose without asking.')}</p></section>
    <section><h2>${c.t('ಮುದ್ರಿತ ಸಂಪುಟಗಳು', 'The printed volumes')}</h2><p>${c.en ? html`We use the volumes of Samagra Vachana Samputa under <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>. The Department of Kannada and Culture, Government of Karnataka, released its 15 volumes under this licence (<a href="${DECLARATION}">certificate of 18 August 2014</a>). When you reuse what the editors wrote, name the volume and share it under the same licence.` : html`ಸಮಗ್ರ ವಚನ ಸಂಪುಟಗಳನ್ನು <a href="https://creativecommons.org/licenses/by-sa/3.0/deed.kn">CC BY-SA 3.0</a> ಪರವಾನಗಿಯಡಿ ಬಳಸಿದ್ದೇವೆ. ಕರ್ನಾಟಕ ಸರ್ಕಾರದ ಕನ್ನಡ ಮತ್ತು ಸಂಸ್ಕೃತಿ ಇಲಾಖೆ ತನ್ನ ೧೫ ಸಂಪುಟಗಳನ್ನು ಈ ಪರವಾನಗಿಯಡಿ ಬಿಡುಗಡೆ ಮಾಡಿದೆ (<a href="${DECLARATION}">೧೮ ಆಗಸ್ಟ್ ೨೦೧೪ರ ಪ್ರಮಾಣಪತ್ರ</a>). ಸಂಪಾದಕರ ಬರಹವನ್ನು ಮರುಬಳಸುವಾಗ ಸಂಪುಟವನ್ನು ಹೆಸರಿಸಿ, ಅದೇ ಪರವಾನಗಿಯಡಿ ಹಂಚಿ.`}</p></section>
    <section><h2>${c.t('ಪದಗಳ ಅರ್ಥಗಳು', 'Word meanings')}</h2><p>${c.t('ಮುದ್ರಿತ ಪದಕೋಶಗಳಿಂದ ತೆಗೆದುಕೊಂಡ ಅರ್ಥಗಳ ಜೊತೆ ಆ ಪುಸ್ತಕದ ಹೆಸರಿದೆ. ಅವನ್ನು ಮರುಬಳಸುವ ಮೊದಲು ಆ ಪುಸ್ತಕದ ಪರವಾನಗಿ ನೋಡಿ. ವಚನಗಳಲ್ಲಿ ಬರುವ ಪದಗಳಿಗೆ ಕಿಟೆಲ್ ನಿಘಂಟಿನ (೧೮೯೪) ಮತ್ತು ವಿ. ಕೃಷ್ಣ ಅವರ ಅಲರ್ ನಿಘಂಟಿನ (ODbL) ಅರ್ಥಗಳನ್ನೂ ಕೊಟ್ಟಿದ್ದೇವೆ.', 'Meanings taken from printed glossaries are credited to their books. Check the licence of the book before you reuse them. For the words of the vachanas we also give meanings from Kittel\'s dictionary (1894) and from Alar by V. Krishna (ODbL).')}</p></section>
    <section><h2>${c.t('ನಮ್ಮನ್ನು ಉಲ್ಲೇಖಿಸಿ', 'Please cite us')}</h2><p>${c.t('ಇಲ್ಲಿನ ವಿಷಯವನ್ನು ಬಳಸಿದಾಗ ವಚನ ಸಂಚಯವನ್ನು ಉಲ್ಲೇಖಿಸಿ ಎಂದು ಕೋರುತ್ತೇವೆ. ಇದು ನಿಬಂಧನೆಯಲ್ಲ, ಆದರೆ ಈ ಯೋಜನೆಯನ್ನು ಮುಂದುವರಿಸಲು ನೆರವಾಗುತ್ತದೆ. ಪ್ರತಿ ವಚನದ "ಉಲ್ಲೇಖ" ಗುಂಡಿ ಸಿದ್ಧ ಉಲ್ಲೇಖವನ್ನು ಕೊಡುತ್ತದೆ.', 'When you use the vachanas from this site, we ask you to cite Vachana Sanchaya. It is not a condition, but it helps us keep this project active. The Cite button of each vachana gives you a ready citation.')}</p></section>
    <section><h2>${c.t('ವಾಣಿಜ್ಯೇತರ ಯೋಜನೆ', 'A non-commercial project')}</h2><p>${c.t('ಈ ತಾಣವನ್ನು ಲಾಭಕ್ಕಾಗಿ ನಡೆಸುತ್ತಿಲ್ಲ.', 'This site is not run for profit.')}</p>${c.site.config.amazonTag ? html`<p lang="en">As an Amazon Associate I earn from qualifying purchases.</p>` : ''}</section>
    <section><h2>${c.t('ಏನಾದರೂ ತೆಗೆಯಬೇಕೇ?', 'Should something be removed?')}</h2><p><a href="${c.href('/removal-request')}">${c.t('ತೆಗೆದುಹಾಕಲು ಮನವಿ', 'Ask for something to be removed')}</a></p></section></div>`,
  about: (c) => html`<h1>${c.t('ವಚನ ಸಂಚಯದ ಬಗ್ಗೆ', 'About Vachana Sanchaya')}</h1>
    <p class="opening">${c.t('ವಚನ ಸಂಚಯ ಕನ್ನಡ ಸಾಹಿತ್ಯಾಸಕ್ತರು, ಸಂಶೋಧಕರು ಮತ್ತು ವಿದ್ಯಾರ್ಥಿಗಳಿಗಾಗಿ ರೂಪಿಸಿದ ಮುಕ್ತ ವೇದಿಕೆ. ಇದು ಕನ್ನಡ ಸಂಚಯ ಯೋಜನೆಯ ಭಾಗ, ಮತ್ತು ವಾಣಿಜ್ಯೇತರ ಯೋಜನೆ. ಲಾಭದ ಉದ್ದೇಶವಿಲ್ಲದೆ, ಶಾಸ್ತ್ರೀಯ ಕನ್ನಡ ಸಾಹಿತ್ಯದ ಸಂಶೋಧನೆಗೆ ಬೇಕಾದ ತಾಂತ್ರಿಕ ಸಾಧನಗಳನ್ನು ಎಲ್ಲರಿಗೂ ಒದಗಿಸುವುದು ನಮ್ಮ ಗುರಿ.', 'Vachana Sanchaya is an open platform for readers, researchers and students of Kannada literature. It is part of Kannada Sanchaya, a community that builds language technology together. It is a non-commercial project, not run for profit.')}</p>
    <section class="features"><h2>${c.t('ಇಲ್ಲಿ ಏನೇನು ಮಾಡಬಹುದು', 'What you can do here')}</h2>
      <p class="lead">${c.t(`${c.n(c.site.corpus.size.poets)} ವಚನಕಾರರ ${c.n(c.site.corpus.size.docs)} ವಚನಗಳು, ${c.n(c.site.corpus.size.tokens)} ಪದಗಳು. ಯಾವುದನ್ನಾದರೂ ಒತ್ತಿ ನೋಡಿ.`, `${c.n(c.site.corpus.size.docs)} vachanas by ${c.n(c.site.corpus.size.poets)} vachanakaras, ${c.n(c.site.corpus.size.tokens)} words. Press any of these to try it.`)}</p>
      <div>${FEATURES.map(([sign, kn, en, list]) => html`<section><h3>${icon(sign)}${c.t(kn, en)}</h3><ul>${list.map(([p, a, b, da, db]) => html`<li><a href="${c.href(p)}">${c.t(a, b)}</a><small>${c.t(da, db)}</small></li>`)}</ul></section>`)}</div></section>
    <div class="about"><section><h2>${c.t('ಹಿನ್ನೆಲೆ', 'How it began')}</h2>
    <p>${c.t('೨೦೧೩ರಲ್ಲಿ ಪ್ರೊ. ಓ.ಎಲ್. ನಾಗಭೂಷಣ ಸ್ವಾಮಿ ಮತ್ತು ಲೇಖಕ, ಪ್ರಕಾಶಕ ವಸುಧೇಂದ್ರ ಅವರ ವಚನ ಸಂಶೋಧನೆಗೆ ನೆರವಾಗುವಾಗ ಈ ಕೆಲಸ ಆರಂಭವಾಯಿತು. ಆಗ ಲಭ್ಯವಿದ್ದ ವಚನಗಳು ಯೂನಿಕೋಡ್‌ನಲ್ಲಿ ಇರಲಿಲ್ಲ, ಹಾಗಾಗಿ ಹುಡುಕಲು ಆಗುತ್ತಿರಲಿಲ್ಲ.', 'The work began in 2013, while helping Professor O.L. Nagabhushana Swamy and the author and publisher Vasudhendra with research on the vachanas. The texts available then were not in Unicode, so they could not be searched.')}</p>
    <p>${c.t('ಪವಿತ್ರ ಹಂಚಗಯ್ಯ ಪಠ್ಯವನ್ನು ಯೂನಿಕೋಡ್‌ಗೆ ಪರಿವರ್ತಿಸಿದರು, ಓಂಶಿವಪ್ರಕಾಶ್ ವೇದಿಕೆಯ ವಿನ್ಯಾಸ ರೂಪಿಸಿದರು, ದೇವರಾಜ್ ಅದನ್ನು ನಿರ್ಮಿಸಿದರು. ವಾರಾಂತ್ಯ ಮತ್ತು ರಜಾದಿನಗಳಲ್ಲಿ, ಮುಕ್ತ ತಂತ್ರಾಂಶಗಳನ್ನು ಬಳಸಿ ಈ ಯೋಜನೆ ಬೆಳೆಯಿತು.', 'Pavithra Hanchagaiah converted the texts to Unicode, Omshivaprakash designed the platform and Devaraj built it. The project grew over weekends and holidays, using free and open source software.')}</p></section>
    <aside><h2>${c.t('ಮಾರ್ಗದರ್ಶನ', 'Guidance')}</h2><ul><li>${c.t('ವಸುಧೇಂದ್ರ', 'Vasudhendra')}</li><li>${c.t('ಓ.ಎಲ್. ನಾಗಭೂಷಣ ಸ್ವಾಮಿ', 'O.L. Nagabhushana Swamy')}</li></ul>
    <h2>${c.t('ತಂತ್ರಜ್ಞರ ತಂಡ', 'Technical team')}</h2><ul><li>${c.t('ದೇವರಾಜ್ ಕೆ.', 'Devaraj K.')}</li><li>${c.t('ಪವಿತ್ರ ಹೆಚ್.', 'Pavithra H.')}</li><li>${c.t('ಓಂಶಿವಪ್ರಕಾಶ್ ಎಚ್.ಎಲ್.', 'Omshivaprakash H.L.')}</li></ul>
    <h2>${c.t('ಇನ್ನಷ್ಟು', 'More')}</h2><ul><li><a href="https://sanchaya.org">${c.t('ಕನ್ನಡ ಸಂಚಯ', 'Kannada Sanchaya')}</a></li><li><a href="https://pada.sanchaya.net/about">${c.t('ಸಂಚಯ ತಂಡ', 'The Sanchaya team')}</a></li><li><a href="https://sanchi.org">${c.t('ಸಂಚಿ ಪ್ರತಿಷ್ಠಾನ', 'Sanchi Foundation')}</a></li></ul></aside></div>
    <section class="press"><h2>${c.t('ವಚನ ಸಂಚಯದ ಬಗ್ಗೆ ಲೇಖನಗಳು', 'Articles about Vachana Sanchaya')}</h2><ul>${PRESS.map(([date, title, where, url, also]) => html`<li><a href="${url}"${/[ಀ-೿]/.test(title) ? html` lang="kn"` : html` lang="en"`}>${title}</a> <span class="quiet">${c.t(...where)}, ${date.length === 4 ? date : c.date(date)}</span>${also ? html`<small class="quiet">${c.t('ಇಲ್ಲೂ ಪ್ರಕಟವಾಗಿದೆ:', 'Also in')} ${also.map(([name, link], i) => html`${i ? ', ' : ''}<a href="${link}" lang="en">${name}</a>`)}</small>` : ''}</li>`)}</ul>
      <p><a href="${c.href('/cited-by')}">${c.t('ಈ ತಾಣ ಬಳಸಿದ ಸಂಶೋಧನೆ', 'Research that cites this site')}</a></p></section>`,
};
