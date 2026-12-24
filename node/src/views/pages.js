import { html } from '../html.js';

const PARTS = (c) => [
  [c.t('ಹುಡುಕುವುದು', 'Searching'), [
    c.t('ಕನ್ನಡದಲ್ಲಿ ಅಥವಾ ಇಂಗ್ಲಿಷ್ ಅಕ್ಷರಗಳಲ್ಲಿ ಬರೆಯಿರಿ. kayaka ಎಂದು ಬರೆದರೂ ಕಾಯಕ ಸಿಗುತ್ತದೆ. ಹುಡುಕು ಕ್ಷೇತ್ರದ ಕೀಲಿಮಣೆ ಗುಂಡಿಯಿಂದ ಕನ್ನಡ ಟೈಪಿಂಗ್ ಆರಂಭಿಸಬಹುದು.', 'Type in Kannada or in Latin letters: kayaka also finds ಕಾಯಕ. The keyboard button in a search field turns on Kannada typing.'),
    c.t('ಎರಡು ಅಥವಾ ಹೆಚ್ಚು ಪದ ಬರೆದರೆ ಅವು ಅದೇ ಕ್ರಮದಲ್ಲಿ ಇರುವ ಕಡೆ ಸಿಗುತ್ತದೆ. ಕ್ರಮ ಮುಖ್ಯವಲ್ಲದಿದ್ದರೆ "ಎಲ್ಲ ಪದಗಳು" ಆರಿಸಿ.', 'Two or more words are found where they follow each other. If the order does not matter, choose "All the words".'),
    c.t('* ಚಿಹ್ನೆ ಯಾವುದೇ ಅಕ್ಷರಗಳ ಬದಲು ನಿಲ್ಲುತ್ತದೆ: ಕಾಯ*ವ ಎಂದರೆ ಕಾಯದಿಂದ ಆರಂಭವಾಗಿ ವ-ದಲ್ಲಿ ಮುಗಿಯುವ ಪದಗಳು.', 'The sign * stands for any letters: ಕಾಯ*ವ finds words that begin with ಕಾಯ and end with ವ.'),
  ]],
  [c.t('ಫಲಿತಾಂಶದ ನಾಲ್ಕು ನೋಟಗಳು', 'Four views of a result'), [
    c.t('ವಚನಗಳು: ಪದವಿರುವ ವಚನಗಳ ಪಟ್ಟಿ. ಸಂದರ್ಭ ಸೂಚಿ: ಪ್ರತಿ ಬಳಕೆಯೂ ಒಂದು ಸಾಲು, ಎಡ ಅಥವಾ ಬಲದ ಪದದ ಪ್ರಕಾರ ಜೋಡಿಸಬಹುದು.', 'Vachanas lists the texts. Concordance shows every use on a line of its own, sorted by the word before or after if you like.'),
    c.t('ಹರಡಿಕೆ: ಯಾವ ವಚನಕಾರರು, ಯಾವ ಕಾಲದಲ್ಲಿ ಎಷ್ಟು ಬಳಸಿದ್ದಾರೆ. ಜೊತೆಯ ಪದಗಳು: ಹತ್ತಿರದಲ್ಲಿ ಹೆಚ್ಚಾಗಿ ಬರುವ ಪದಗಳು.', 'Spread shows who used it, and when. Nearby words lists the words that tend to occur close to it.'),
  ]],
  [c.t('ಅಳತೆಗಳ ಅರ್ಥ', 'What the measures mean'), [
    c.t('೧೦,೦೦೦ ಪದಗಳಿಗೆ: ಪಠ್ಯದ ಗಾತ್ರ ಬೇರೆ ಇರುವವರನ್ನು ಹೋಲಿಸಲು ಒಟ್ಟು ಸಂಖ್ಯೆಗಿಂತ ಇದು ಸರಿಯಾದ ಅಳತೆ.', 'Per 10,000 words: the fair way to compare vachanakaras who left very different amounts of text.'),
    c.t('logDice: ಎರಡು ಪದಗಳ ಸಂಬಂಧದ ಬಲ. ಗರಿಷ್ಠ ೧೪. MI: ಆಕಸ್ಮಿಕಕ್ಕಿಂತ ಎಷ್ಟು ಹೆಚ್ಚು, ಅಪರೂಪದ ಪದಗಳಿಗೆ ಹೆಚ್ಚಾಗಿ ಕಾಣುತ್ತದೆ. G²: ವ್ಯತ್ಯಾಸ ಆಕಸ್ಮಿಕವಲ್ಲ ಎಂಬ ಖಚಿತತೆ.', 'logDice: how strongly two words belong together, 14 at most. MI: how far above chance, which favours rare words. G²: how sure we can be that a difference is not chance.'),
    c.t('ಹರಡಿಕೆ (DP): ೦ ಎಂದರೆ ಎಲ್ಲರೂ ಸಮನಾಗಿ ಬಳಸಿದ ಪದ, ೧ ಎಂದರೆ ಒಬ್ಬರೇ ಬಳಸಿದ ಪದ.', 'Evenness (DP): 0 for a word everyone uses equally, 1 for a word only one vachanakara uses.'),
    c.t('ಪದಗಳನ್ನು ಬರೆದ ರೂಪದಲ್ಲೇ ಎಣಿಸಲಾಗಿದೆ. ಸಂಧಿ ಮತ್ತು ವಿಭಕ್ತಿಗಳನ್ನು ಬಿಡಿಸಿಲ್ಲ, ಹಾಗಾಗಿ ಒಂದೇ ಪದದ ರೂಪಗಳು ಬೇರೆ ಬೇರೆ ಎಣಿಕೆಯಾಗುತ್ತವೆ.', 'Words are counted as written. Sandhi and case endings are not split, so forms of one word are counted apart.'),
  ]],
  [c.t('ವಚನದ ಪುಟ', 'The page of a vachana'), [
    c.t('ಪದವನ್ನು ಒತ್ತಿದರೆ ಅರ್ಥ ಮತ್ತು ಬಳಕೆ ಕಾಣುತ್ತದೆ. "ಅರ್ಥ" ಗುಂಡಿ ವಚನದ ಎಲ್ಲ ಪದಗಳನ್ನು ತೋರಿಸುತ್ತದೆ. ಅಕ್ಷರದ ಗಾತ್ರ, ಲಿಪಿ (ಕನ್ನಡ, ISO 15919, ದೇವನಾಗರಿ, ತೆಲುಗು, ತಮಿಳು, ಮಲಯಾಳಂ) ಬದಲಿಸಬಹುದು. ಸಾಧನದಲ್ಲಿ ಕನ್ನಡ ಧ್ವನಿ ಇದ್ದರೆ ಓದಿ ಕೇಳಿಸುವ ಗುಂಡಿ ಕಾಣುತ್ತದೆ.', 'Press a word for its meaning and use. The Meaning button lists every word of the vachana. You can change the size of the letters and the script (Kannada, ISO 15919, Devanagari, Telugu, Tamil or Malayalam). If your device has a Kannada voice, a button reads the text aloud.'),
    c.t('ಉಲ್ಲೇಖಿಸಿ: ಎಂಎಲ್‌ಎ, ಎಪಿಎ, ಚಿಕಾಗೊ ಮತ್ತು BibTeX ಮಾದರಿಗಳು.', 'Cite gives MLA, APA, Chicago and BibTeX.'),
  ]],
  [c.t('ಉಳಿಸುವುದು ಮತ್ತು ಟಿಪ್ಪಣಿಗಳು', 'Saving and notes'), [
    c.t('ಉಳಿಸಿದ ವಚನಗಳು ಈ ಸಾಧನದಲ್ಲೇ ಇರುತ್ತವೆ, ವರ್ಗಗಳಾಗಿ ಜೋಡಿಸಬಹುದು, ಕಡತವಾಗಿ ತೆಗೆದು ಬೇರೆ ಸಾಧನದಲ್ಲಿ ಸೇರಿಸಬಹುದು.', 'Saved vachanas stay on this device. Sort them into categories, and move them to another device as a file.'),
    c.t('ಟಿಪ್ಪಣಿ ಬರೆಯಲು ಖಾತೆ ಬೇಕು. ವಚನದ ಭಾಗವನ್ನು ಆಯ್ಕೆ ಮಾಡಿ ಬರೆಯಿರಿ. ಖಾಸಗಿ ಟಿಪ್ಪಣಿ ನಿಮಗೆ ಮಾತ್ರ ಕಾಣುತ್ತದೆ. ಸಾರ್ವಜನಿಕ ಟಿಪ್ಪಣಿ ನಿರ್ವಾಹಕರ ಒಪ್ಪಿಗೆಯ ನಂತರ ಎಲ್ಲರಿಗೂ ಕಾಣುತ್ತದೆ.', 'Notes need an account. Select part of a vachana and write. A private note is seen only by you. A public note appears for everyone once an administrator approves it.'),
  ]],
  [c.t('ಕೀಲಿಗಳು', 'Keys'), [
    c.t('/ ಹುಡುಕು ಕ್ಷೇತ್ರಕ್ಕೆ ಹೋಗುತ್ತದೆ. ಎಡ ಮತ್ತು ಬಲ ಬಾಣಗಳು ಹಿಂದಿನ ಮತ್ತು ಮುಂದಿನ ವಚನಕ್ಕೆ. Ctrl+M ಕನ್ನಡ ಟೈಪಿಂಗ್ ಆರಂಭಿಸುತ್ತದೆ ಅಥವಾ ನಿಲ್ಲಿಸುತ್ತದೆ.', '/ goes to the search field. The left and right arrows open the previous and next vachana. Ctrl+M turns Kannada typing on or off.'),
  ]],
];
export const HELP = (c) => html`<h1>${c.t('ಸಹಾಯ', 'Help')}</h1><div class="parts">${PARTS(c).map(([title, list]) => html`<section><h2>${title}</h2>${list.map((p) => html`<p>${p}</p>`)}</section>`)}
  <section><h2>${c.t('ತಪ್ಪು ಕಂಡರೆ', 'If you find a mistake')}</h2><p>${c.t('ವಚನದ ಪುಟದಲ್ಲಿ ಪೆನ್ಸಿಲ್ ಚಿಹ್ನೆ ಒತ್ತಿ ತಿದ್ದುಪಡಿ ಸೂಚಿಸಿ. ಪರಿಶೀಲಕರು ಒಪ್ಪಿದ ನಂತರ ಅದು ಪ್ರಕಟವಾಗುತ್ತದೆ. ವಚನಕಾರರ ಪುಟದ ಕೊನೆಯಲ್ಲೂ ತಿಳಿಸುವ ಅವಕಾಶವಿದೆ. ಪ್ರವೇಶ ಬೇಕಿಲ್ಲ.', 'Press the pencil on the page of a vachana to suggest a correction. It is published once a reviewer agrees. The page of a vachanakara ends with a form to tell us. You do not need to sign in.')}</p></section>
  <section><h2>${c.t('ತಂತ್ರಾಂಶಗಳಿಗೆ', 'For programs')}</h2><p>${c.t('ಹುಡುಕಾಟಕ್ಕೆ', 'To search, use')} <code>/api/search?q=${c.site.literature.examples[0]}</code></p></section></div>`;
