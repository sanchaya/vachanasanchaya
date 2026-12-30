# Architecture

```
browser ── nginx ── Node.js (Fastify) ── SQLite file, or MySQL / MariaDB
                      ├─ word index in memory
                      ├─ finished pages in memory
                      └─ a second thread that counts words
```

## The parts

| Where | What |
| --- | --- |
| `src/app.js` | Request handling: language, one address, sign-in, limits, cache, headers |
| `src/db.js`, `src/schema.sql` | The only code that knows which database is used |
| `src/corpus.js`, `src/corpus-worker.js` | The word index and all counting |
| `src/forms.js` | Which words are forms of a noun or verb: endings, and the table of irregular verbs |
| `src/kannada.js`, `src/text.js` | Words, transliteration, loose matching by sound, addresses |
| `src/edit.js` | Differences between texts, and the warning when two people edit |
| `src/security.js` | Roles, sealed cookies, limits, blocked robots |
| `src/share.js` | The pictures that apps show with a shared link |
| `src/routes/` | One file for each area of the site |
| `src/views/` | The frame of a page and its building blocks |
| `sites/` | Settings of each literature |
| `assets/` | Styles, browser scripts, Kannada typing, fonts |

## Decisions

**Pages are made on the server.** They are readable without JavaScript, by search engines and on slow phones. A vachana page is about 5 KB. Scripts add saving, notes, typing and the word card.

**The word index lives in memory.** Every word in the corpus becomes a number, and the texts become one long row of numbers. A search, a concordance or a comparison is a walk along that row, which takes milliseconds and needs no search server. It takes about six seconds to build and happens on a second thread. After an edit the old index answers until the new one is ready.

**Finished pages are kept, compressed,** for visitors who are not signed in, up to 128 MB for each process. Any edit empties the store, so nobody sees an old text.

**Several copies can run.** They share the database. A counter in the `meta` table tells the others that something changed, and they look at it every three seconds. Limits for each visitor are counted in each copy on its own.

**SQL is written once** for all databases. Avoid functions that only one of them has. The tests run on both.

**The site is also an app.** Browsers can install it, and `assets/js/install.js` offers that in the menu and once in a small invitation. `assets/js/sw.js` keeps the styles, scripts and fonts of the present version, the saved vachanas, and the last 60 vachanas opened, and shows them where there is no connection. Pages come from the network whenever there is one, so an installed app is never behind. Pages made for a signed-in person are not kept.

**A shared link shows its page.** The address of the picture holds what to draw, packed and signed, so nothing is stored and nobody can have other words drawn. Pictures are drawn one at a time, at most 20 wait, and beyond that the general picture is shown. With `SECRET_KEY` changed, old picture addresses stop working and apps fetch new ones.

**An edit says what it was based on.** Each form carries a fingerprint of the values it showed, and the database only accepts the change if they are still there.

## Security

- Passwords are bcrypt, as before. A password change ends all other sessions.
- Forms are accepted only from the site itself. Scripts are allowed only from the site and Google Analytics, and on the donation page also from Razorpay, whose button needs `unsafe-eval` there.
- Everything written into a page is escaped by the `html` helper. There is no way around it except `raw`, which only ever receives the app's own markup.
- Sign-in, sign-up, password links, reports, exports and donations have limits.
- A donation is complete only when Razorpay's signed message arrives. The browser cannot claim it.
- Keys that visitors enter for AI research are sent on once and never stored or logged.

## Tests

`npm test` starts the whole app on a small made-up collection. To run the same tests on MySQL or MariaDB, give it an empty database with "test" in its name. **Everything in it is deleted.**

```sh
TEST_DATABASE=mysql://user:password@127.0.0.1/vachana_test npm test -- --test-concurrency=1
```

## Known limits

Search the code for `shortcut:` to find places where a simple solution was chosen, with the point at which to replace it.
