# Another literature

Each site is one settings file, one database and one running copy of the app. The code is shared, so an improvement for one reaches all. Vachana Sanchaya is the first; `sites/dasa.js` is a worked example for Dasa Sahitya. A site without `theses` has no page of theses. A site without `weeklyWords` has no word of the week, and `citedBy` may be left out.

The example follows the table names in the `sanchaya/dasasanchaya` repository and has been tried with made-up texts only. Before it is used, the wording needs a Kannada reader and the import needs the real database.

## Steps

1. Copy `sites/dasa.js` to `sites/<id>.js`. The id has small letters, digits and hyphens.
2. Add icons: `public/icons/<id>-180.png` and `public/icons/<id>-512.png`. With a logo, also add `<id>-logo.png` and a 1200 by 630 picture for shared links, `<id>-share.png`. That one stands for pages without a picture of their own; texts, authors, words and charts get theirs from `src/share.js`. Without one, the small icon in the browser tab is drawn from `mark` and `accent`. A store's logo on the buy buttons is `store-<address>.png`, such as `store-totalkannada.com.png`. A store without one shows its name. Amazon allows only the pictures it gives its associates, unchanged: save one of those as `store-amazon.in.png`.
3. Import: `SITE=<id> npm run import -- mysql://... data/<id>.sqlite3`, and compare the counts.
4. Start: `SITE=<id> SITE_URL=https://... PORT=3001 npm start`.
5. Open the pages in both languages and read them through.

## Settings

| Name | Meaning |
| --- | --- |
| `name` | Name of the site, in Kannada and English. |
| `mark`, `accent` | The letter in the icon, and the main colour for light and dark. White text must be readable on the first (contrast 4.5 to 1). |
| `logo` | Width and height of the logo picture, shown beside the name and in the browser tab. It must be readable on white and on black. |
| `wordmark` | Width and height of `<id>-wordmark.png`, the name drawn as letters. Leave out to show the name as text. |
| `women` | Names of the women among the authors, marked once in the database (`vachanakaaras.sex`, 0 is a woman). Without any, the "Women only" box does not appear. |
| `examples`, `hint` | Words offered on the home page, and the hint in the search field. |
| `words` | Pairs that replace the wording of the app, longest first. Texts, names and what visitors type are never changed. |
| `paths` | Addresses the old site used, for example `{ '/vachanas': '/poems' }`. |
| `importMap` | For a database with other tables: the query that fills each table. `null` means the source has no such data. |
| `seo` | Title, description, keywords, other names and opening text for search engines. |
| `about` | The About page. |
| `dictionaries` | Printed glossaries loaded with `npm run import-glossary`: the book at the Internet Archive, the licence and page links for each source. `general` marks a dictionary of the whole language, `extra` one whose meanings stand apart as additional meanings. Leave out when there are none. |
| `hiddenMark` | The ending that marks a word of the site's own glossary whose meaning is not the ordinary one, and the label for it. Leave out when there is none. |
| `bookSearch` | Search for books at the Internet Archive. Leave out to hide the page. |
| `terms` | The terms of use at `/terms`. Without it there is no such page. |
| `licence` | The licence of the texts, shown at the foot of every page. |
| `social` | Links to social pages: address, Kannada name, English name, name of the logo in `src/html.js`. |
| `bookCategories` | The kinds of books on the books page: key, Kannada name, English name. |
| `razorpayButton` | Payment button. Leave out to hide the Support page. |

Leave out what a site does not have.

## Works made of chapters

Ranna's poems are long works, not single texts. For these, each verse is one text, and `book_id`, `section` and `position` say which work and chapter it is in and where. The verse then shows its work, and the previous and next buttons follow the order of the work.

## Searching all literatures together

This is not built yet, but every site is ready for it:

- `/api/search?q=...` answers in the same form on every site, for any page that may ask.
- Every text has an id that is unique across sites, such as `vachana:123`.

A combined page can ask each site and join the answers.
