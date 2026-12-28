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

`npm run import-dictionary` (Kittel, 1894) and `npm run import-alar` (Alar by V. Krishna, open licence ODbL) add dictionaries of the whole language. ಪದಕೋಶ shows only their words that occur in the vachanas, by the same matching of endings as while reading, so now and then a word is there that only looks like one of a vachana. After an import or an edit of a vachana, the words are matched again in the background.

The main meanings come from the site's own glossary, the printed glossaries of the vachanas and Kittel. Those of a dictionary marked `extra` in the same settings, such as Alar, stand apart under **Additional meanings from other dictionaries**, closed when a main meaning says enough. A meaning that is not the ordinary one, an entry of Kittel that only points to another word, or one of a nearby word when another dictionary has the word itself, does not.

Meanings that are not the ordinary ones, such as those of bedagu vachanas, get a label with `hidden` in the same settings and come after the other main meanings. So does a word of the site's own glossary that ends in "(ಬೆ)".

### Titles of the reference books

`npm run repair-titles` puts right eight titles of the reference books (numbers 8 to 15), whose volume numbers did not match the printed books. `npm run repair-titles -- --undo` puts the earlier titles back. Set `DATABASE` as for the app.

### Vachanas added from the printed volumes

`npm run add-vachanas -- FILE DATABASE` adds vachanas that a printed volume has and the portal lacks. Copy the database first: that copy is the way back.

- Every vachana in the file names its book, its number there, the page and the scan of that page. The site shows this under the text and in citations, with a note that scholars have yet to review it. The note goes when the vachana is marked as reviewed.
- The file can also move a vachana to the vachanakaara the book names, when the portal has it under someone else.
- Either everything in the file is saved or nothing is. Running it again skips what is already there. The file is not kept in this repository. `src/add-vachanas.js` describes its format.

### Feedback from readers

With `FEEDBACK_FILE` set, every page links to a short form in Kannada and English. Each answer becomes a row in that file, which Numbers, Excel or LibreOffice can open. The file is outside the database, so replacing the database or updating the app does not touch it. No page shows its contents. It may hold names and contact details, so share it with care.

### Corrections suggested by readers

Every vachana has a pencil that opens a form with its text. What a reader sends waits under **Suggested corrections** and is shown to nobody else.

- **Administrators and publishers decide**, because accepting a correction publishes it. The page shows the current and the suggested text side by side. Change the text there first if only part of it is right.
- **Accept and publish** saves the text and keeps the earlier one in the history. If the vachana was edited in the meantime, nothing is saved until you look again.
- **Names** appear with the vachana and on the Contributors page only if the person ticked the box for it. You can correct or take down a name, but not add one for somebody who did not agree. Email addresses are never public.
- **Delete** removes the suggestion with the details of its sender. The text stays as it is.

### Meanings suggested by readers

Where a word has no meaning, in the pop-up of a vachana, on the page of the word or in a search of the glossary, readers are asked whether they know it. What they send waits under **Suggested meanings** and is shown to nobody else.

- To accept one, open it, change the text if needed and set the status to **Shown to everyone**. **View page** leads to the vachanas that use the word.
- An accepted meaning appears in the glossary and with the vachanas, marked as suggested by a reader. The person's name stands beside it only if they agreed.
- To take it down, set the status to **Not shown**, or delete it together with the details of its sender. It is kept apart from the glossary itself and is not in its CSV file.

These forms refuse robots, forms sent within three seconds, more than three links, and floods of messages.

On a preview, set `INBOX` to the path of a small file of its own. `npm run suggestions -- INBOX` prints what has arrived. `npm run suggestions -- INBOX DATABASE` moves it into the database of the real site, each entry once, where it waits for a reviewer.

### Questions for a scholar about names

`sites/vachana-names.json` holds 68 questions about vachanas whose vachanakara differs between the portal and the printed volumes. A scholar answers them at a private address, without an account.

- `npm run review-link` prints the address. Run it with the `SECRET_KEY` and `SITE_URL` of the running site. The address changes when the key changes, and that is also how to withdraw it.
- Whoever has the address can read and change the answers, so send it only to the scholar. Every answer is kept in the table `name_answers`, and the last one to a question counts.
- The first page lists all questions with their answers. **No answer changes a vachana.** Change the names in the admin once you have decided.
- On a preview the answers go to the `INBOX` file, and the command above moves them too.

### Requests for removal

The foot of every page links to `/removal-request`, where anyone can ask for something to be taken off the site. A request waits under **Requests for removal**, and only administrators see it. No email announces it, so look at the overview regularly. The page promises a reply in 15 to 20 days and also gives info@sanchaya.org.

- **Nothing is hidden by itself.** Remove the vachana, book or text on its own page in the admin, then set the request to Removed or Kept and write down what was done and why.
- A request that comes by letter or email can be entered with New.
- **Delete** removes the request with the details of the person for good. Unlike other records, no copy stays in the activity log.
- On a preview, requests go to the `INBOX` file with the corrections above.

### Terms of use and the non-commercial statement

`/terms` says that nobody owns the text of the vachanas and that the printed volumes are used under CC BY-SA 3.0, and that meanings from printed glossaries are credited to their books. Change it under Pages.

The foot of every page says that the project is non-commercial. It describes how the site is run and puts no limit on others, because CC0 and GPLv3 both allow commercial use. It also asks people who use the content to cite the site. That is a request, not a condition. With `AMAZON_TAG` set, `/terms` carries the sentence that Amazon requires, word for word. Keep it if you write your own text for that page.

### Reading lists, word of the week, research and reviews

- **Reading lists.** A teacher saves vachanas and presses "Share with a class" on the Saved page. That link works at once and holds only the numbers of the vachanas. A list with a title and a note waits under Reading lists until an administrator sets it to "Shown to everyone".
- **Word of the week** changes every Monday, from `weeklyWords` in the site's settings. To choose another word or add a note, add an entry with any day of that week. The word must occur in the vachanas.
- **Research that cites us.** Add only works in which you have seen the site named.
- **Theses.** The first list comes with the site and is entered once; after that it is yours to change. Take the title from the title page, because the Internet Archive sometimes has another thesis's title. Write a vachanakara's name in the subjects exactly as on this site, and that page then links to the thesis.
- **Reviews and partners.** The page does not exist until the first entry is set to "Shown to everyone". Each entry needs a line on who gave permission, when and how. Only administrators see that line.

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
