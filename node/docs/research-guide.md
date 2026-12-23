# Research guide

The site is a concordance of 20,920 vachanas by 249 vachanakaras: 702,762 words in 207,601 different forms (count of the database of December 2026).

## Searching

| Match | Finds |
| --- | --- |
| Whole word | The word exactly as written. |
| Part of a word | Every word that contains the letters. |
| Beginning, Ending | Words that begin or end with the letters. |
| All the words | Vachanas that hold all the words, in any order. |

- Two or more words are found where they follow each other.
- `*` stands for any letters.
- Latin letters are matched by sound, loosely: `kayaka`, `kaayaka` and `kāyaka` all find ಕಾಯಕ.
- Results can be limited to a vachanakara or a first letter.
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

Each vachana can be downloaded as TEI XML and JSON, and cited in MLA, APA, Chicago and BibTeX.

## How things are counted

- **A word** is a run of letters. Invisible joiners are ignored, so two spellings that look the same count as one. Sandhi and case endings are not split: ಕಾಯಕವ and ಕಾಯಕ are two forms. Counts of forms are therefore high, and a count of one form is lower than the use of the word.
- **Per 10,000 words**: uses divided by all words of the same vachanakara or century.
- **logDice** (nearby words): 14 + log₂(2·f(xy) / (f(x) + f(y))). At most 14. It can be compared between texts of different size.
- **MI**: log₂ of how many times more often the pair occurs than chance predicts. It favours rare words.
- **G²** (Compare): log-likelihood. 6.63 or more means a chance below 1 in 100 that the difference is accidental, and smaller values are left out. With thousands of words tested at once some will still be accidental, so read the vachanas behind a number.
- **DP** (evenness): Gries' deviation of proportions over vachanakaras. 0 is perfectly even, 1 is all in one place.
- **Centuries** are read from the period recorded for the vachanakara. Those without a usable period are left out of this view only.
- **Similar vachanas** share uncommon words (tf-idf with cosine similarity).

## Spell checker

Paste Kannada text at `/spell`. A word is familiar when it occurs in the texts, the glossary or the dictionary, or when it is a dictionary word, or a word the texts use at least three times, with an ending that is common in the texts. Every other word is marked, with up to five close words; press one to put it in place everywhere.

- A marked word is not always wrong. The dictionary is Kittel's of 1894, so modern words and names are often missing.
- A word that was misspelt in the texts themselves counts as familiar.
- The text is read in memory and never stored. One check takes 10,000 letters and gives suggestions for the first 100 words.

## Notes

Select a passage on a vachana and write. A private note is seen only by its author. A public note appears after an administrator approves it. Notes stay with their passage when the text is corrected, if the passage can still be found. Public notes are available in the W3C Web Annotation format at `/vachanas/<address>/annotations.jsonld`.

## For programs

- `/api/search?q=kayaka&offset=0&limit=20`: search as JSON
- `.json` or `.xml` after the address of a vachana
