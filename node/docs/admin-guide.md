# Administrator's guide

Sign in at `/login`. Administrators then see **Admin**, reviewers and publishers see their own lists.

## People

| Role | May do |
| --- | --- |
| Administrator | Everything. |
| Publisher | Publish or send back reviews. Add reviewers and scholars, suspend them, and assign vachanakaras. Cannot make or change administrators or other publishers. |
| Reviewer | Propose corrections for the vachanakaras assigned to them. |
| Scholar | Keep notes on vachanas. Anyone may ask for this kind of account, and an administrator or publisher approves it under People. |

- **Add a person** on the People page. They get a link by email to choose their password. If the site cannot send email, copy the link from the person's page.
- **Suspend** someone who should no longer have access. Their work and history stay. This takes effect at once.
- The last administrator cannot be suspended or changed to another role.

## Texts

Vachanas, vachanakaras, glossary and reference books each have a list with search, a form, and a history.

- **Every edit of a vachana keeps the earlier text.** Open History to compare and restore.
- **Deleting** leaves a full copy in the activity log. A vachanakara who still has vachanas cannot be deleted.
- **Readers see an edit at once.** Searches and word counts follow a few seconds later.

### Printed glossaries

`npm run import-glossary -- FILE DATABASE` loads the entries of a printed glossary into the search of ಪದಕೋಶ and into the meanings shown while reading. Run it again with a newer file and it replaces the entries of the same source. Load only text that may be published, and give the credit under `dictionaries` in the site's settings. References such as (೮:೮೮೯) become links where volume and number belong to one vachana only. Keep the files out of the repository.

Meanings that are not the ordinary ones, such as those of bedagu vachanas, get a label with `hidden` in the same settings and come last.

### Titles of the reference books

`npm run repair-titles` puts right eight titles of the reference books (numbers 8 to 15), whose volume numbers did not match the printed books. `npm run repair-titles -- --undo` puts the earlier titles back. Set `DATABASE` as for the app.

### Feedback from readers

With `FEEDBACK_FILE` set, every page links to a short form in Kannada and English. Each answer becomes a row in that file, which Numbers, Excel or LibreOffice can open. The file is outside the database, so replacing the database or updating the app does not touch it. No page shows its contents. It may hold names and contact details, so share it with care.

### Books to read and buy

Books on the admin panel holds the list on the public books page, the oldest first. A book can have an address to read it for free, addresses of stores, or both. Books with a store also appear under "To buy". Until the list has its first book, the page shows the search at the Internet Archive, which stays as a tab afterwards.

- **Reading.** A book at the Internet Archive opens in its reader inside this site, below the header. If the Archive does not answer within 15 seconds, readers see a message, a button to try again and a link. Other addresses open as ordinary links.
- **Import CSV** loads a list. The first line names the columns: `title, author, publisher, year, language, isbn, read_url, cover_url, buy_urls`. Several stores are separated by spaces. A book that is already there is left alone unless you tick the box to replace it.
- **From the command line:** `npm run import-books -- sites/vachana-books.csv DATABASE` loads the list of books on vachana literature that comes with the site. Books that are already there stay as they are. With `--replace` their details are brought up to date, except what an administrator has changed. Hidden books stay hidden and deleted books do not come back.
- **A book without an Amazon address** that another store sells also gets a link that searches Amazon for its title and author, with the tag.
- **Amazon.** Paste the plain address of the product. The site adds its own Associates tag (`AMAZON_TAG` in the settings) and shows the notice that Amazon requires. Add the address of this site to the list of websites in the Associates account.
- **What Amazon does not allow:** keeping copies of its cover pictures, and prices that are typed in by hand. Use a cover from the publisher or the Internet Archive, and leave prices out.
- **The installed app** links to Amazon without the tag, because Amazon has separate rules for apps.

### When two people edit the same text

The second person to save sees both versions side by side and chooses. Nothing is overwritten without a warning. This holds for vachanas, vachanakaras, glossary, books, pages and reviews. For people, the second save is refused with a message, and the form shows the current values.

## Review

1. An administrator or publisher assigns vachanakaras to a reviewer.
2. The reviewer opens a vachana, corrects it, and sends it with a note.
3. The publisher sees the current and the corrected text with the differences marked, and publishes it or sends it back.
4. **Publish all** skips any vachana that was edited after its review, so that someone looks at it.

## Glossary from a spreadsheet

Save the sheet as CSV with the word in the first column and the meaning in the second. Open Glossary, Import. Words that are already there are kept, unless you tick the box to replace them.

## Data quality

Lists what probably needs attention: badly converted characters, empty vachanas, missing numbers, missing vachanakaras, Latin letters inside the text, and vachanas entered more than once. The lists are suggestions. The app never changes a text on its own.

### Words damaged by old fonts

Some texts came from Nudi or Baraha fonts, and the conversion broke letters: ಜಾÕನ for ಜ್ಞಾನ, ಸಂಬಂದ್ಥಿ for ಸಂಬಂಧಿ. One command puts them right:

```sh
npm run repair-text -- report.csv            # only lists them
npm run repair-text -- report.csv --apply    # also saves the corrections
```

- A word is corrected only when the same letters stand together in undamaged vachanas, the glossary or the dictionary.
- Every other damaged word stays as it is and is listed as "to check", with a suggestion where there is one.
- The earlier text stays in the History of each vachana, and can be restored there.
- Restart the app afterwards, so that searches use the corrected words.

## Other pages

- **Reader reports**: mistakes that readers reported. Mark them done or delete them.
- **Public notes**: notes that scholars want to share. They appear to others only after approval. Private notes are never shown here.
- **Searches**: what people look for, and often searched words that the texts do not contain.
- **Pages**: your own text for pages such as About and Help. Delete it to return to the built-in text.
- **Donation reminders**: addresses of people who asked to be reminded. Only administrators can see them.
- **Activity**: who changed what, and when.
- **Downloads**: vachanas, vachanakaras, glossary, word counts and searches as CSV or ZIP. Only administrators can open them; the public site offers no such files.
