# Research guide

The site is a concordance of 20,920 vachanas by 249 vachanakaras: 702,762 words in 207,601 different forms (count of the database of December 2026).

## Searching

| Match | Finds |
| --- | --- |
| Whole word | The word exactly as written. The count for any part of a word stands beside it, in all and for each vachanakara. It includes inflected forms, and also unrelated longer words with the same letters. |
| Part of a word | Every word that contains the letters. |
| Beginning, Ending | Words that begin or end with the letters. |
| All the words | Vachanas that hold all the words, in any order. |

- Two or more words are found where they follow each other.
- `*` stands for any letters.
- Latin letters are matched by sound, loosely: `kayaka`, `kaayaka` and `kāyaka` all find ಕಾಯಕ.
- Results can be limited to one or more vachanakaras or a first letter. Type part of a name to find it; the chosen ones stand first in the index, with their counts together.
- Beside the results is an index: every vachanakara who uses the word, in how many vachanas and how many times, and how many vachanas begin with each letter. Choose one to narrow the search; the word stays.
- The page of each vachanakara has the same index of first letters for that person's vachanas.
- The quotation mark on a vachana opens its citation in each style, to copy or to save as BibTeX.
- The searched word is marked in every result. Part of a word marks the whole word around it.
- Choosing a result opens the vachana over the list. The results can be saved as BibTeX (the first 500).

## Tools

| Tool | Question it answers |
| --- | --- |
| Concordance | How is the word used? Every use in its whole line, with the lines around it and the complete vachana beside it. Sort by the word before or after, or line the uses up with the word in the middle. |
| Spread | Who uses it, and in which century? |
| Nearby words | Which words keep its company? |
| Words | Which words does everyone, or one vachanakara, use most? |
| Usage | How do several words compare across vachanakaras or centuries? |
| Phrases | Which runs of two to five words come back in more than one vachana? |
| Compare | Which words set two vachanakaras apart? |
| Word page | All of the above for one word, with its meaning. |

Each vachana can be cited in MLA, APA, Chicago and BibTeX.

## Meanings while reading

Press a word of an open vachana, or the Meanings button, which lists all its words; words without a known meaning are faint. The site's own glossary comes first, unless it only has a shorter beginning of the word, then the printed glossaries, Kittel's dictionary of 1894 and Alar by V. Krishna. The smaller ones step aside when only Alar knows the longer word: ಅನುಭಾವ, not ಅನು. An inflected word is looked up by its headword, with the same rules as on classicalkannada.org: ಭಕ್ತನ finds ಭಕ್ತ. The headword that was found is always shown, because the rules can hit a different word that begins the same way. A link leads on to Pada Sanchaya.

ಪದಕೋಶ holds the site's own glossary, the printed glossaries, and the words of Kittel and Alar that occur in the vachanas. Kittel's old spelling is found under today's: ಸಂಬಂಧ finds ಸಮ್ಬನ್ಧ. The glossary answers searches and does not list its words: 20 results at most. The table of words shows the first 500 of any choice; members who sign in see all of it. This keeps programs from copying the word lists.

## Reading in another script

The script button shows the same Kannada words in ISO 15919, Devanagari, Telugu, Tamil or Malayalam letters, on the page of a vachana, in the pop-up and in today's vachana. It is not a translation. The choice is kept for the next vachana, and Copy takes the text as it is shown.

- Devanagari has the letters ऎ and ऒ for the short e and o of Kannada, which Hindi does not use.
- Tamil has one letter where Kannada has up to four. A small number after the syllable tells them apart: க, க², க³, க⁴ for ಕ, ಖ, ಗ, ಘ. The Grantha letters ஜ, ஶ, ஷ, ஸ and ஹ stand for ಜ, ಶ, ಷ, ಸ and ಹ.

## How things are counted

- **A word** is a run of letters. Invisible joiners are ignored, so two spellings that look the same count as one. Sandhi and case endings are not split: ಕಾಯಕವ and ಕಾಯಕ are two forms. Counts of forms are therefore high, and a count of one form is lower than the use of the word.
- **Per 10,000 words**: uses divided by all words of the same vachanakara or century.
- **logDice** (nearby words): 14 + log₂(2·f(xy) / (f(x) + f(y))). At most 14. It can be compared between texts of different size.
- **MI**: log₂ of how many times more often the pair occurs than chance predicts. It favours rare words.
- **G²** (Compare): log-likelihood. 6.63 or more means a chance below 1 in 100 that the difference is accidental, and smaller values are left out. With thousands of words tested at once some will still be accidental, so read the vachanas behind a number.
- **DP** (evenness): Gries' deviation of proportions over vachanakaras. 0 is perfectly even, 1 is all in one place.
- **Centuries** are read from the period recorded for the vachanakara. Those without a usable period are left out of this view only.
- **Similar vachanas** share uncommon words (tf-idf with cosine similarity).

## Notes

Select a passage on a vachana and write. A private note is seen only by its author. A public note appears after an administrator approves it. Notes stay with their passage when the text is corrected, if the passage can still be found. Public notes are available in the W3C Web Annotation format at `/vachanas/<address>/annotations.jsonld`.

## For programs

- `/api/search?q=kayaka&offset=0&limit=20`: search as JSON, 20 at a time and the first 220 at most
