# Search engines

## What is in place

- Every vachana, vachanakara and word has one address, a title and a description of its own, in Kannada and in everyday Latin spelling ("Basavanna", "Akkamahadevi").
- Every page names its one true address and its version in the other language.
- Structured data describes each vachana as a creative work with its author, each vachanakara as a person, and the path to the page.
- The home page explains what Vachana Sahitya is and names the site in both scripts. These texts are in `sites/vachana.js`, under `seo`.
- `/sitemap-index.xml` lists all pages, vachanakaras and vachanas. It is always up to date. Words are left out, so that the glossary cannot be copied from it; search engines reach the word pages through links.
- Long lists go on as the reader scrolls. The page numbers are in the HTML, so search engines follow them as before.
- Search result pages are not indexed, apart from single words, which point to the page of that word.
- Google and other search engines may read up to 3,000 new pages in five minutes. Other robots may read 300. One address may look up 1,200 meanings in an hour. Aggressive scrapers that the old site blocked are still blocked.

## Old addresses

The old site showed the same page under many addresses: with and without `www`, with `http`, without the code after the number, and with repeated `id`, `locale` or `start_letter`. All of them now lead to the one address with a permanent redirect, so that their standing is added together.

The addresses that Google knew for the old site were requested from the new app, and every one ended on a page.

## At launch

1. **Ownership.** Open Search Console, Settings, Ownership verification, and see which method is in use.
   - DNS record: nothing to do.
   - HTML file: put the file in `node/public/` with the same name.
   - HTML tag: put its code in `GOOGLE_SITE_VERIFICATION`.
   - Google Analytics: set `ANALYTICS_ID` before the switch.

   The file `public/googleXXXXXXXXXXXXXXXX.html` in the Rails app is only a placeholder and proves nothing.
2. **Sitemap.** Remove the old sitemaps and submit `https://vachana.sanchaya.net/sitemap-index.xml`.
3. **Watch** the Pages report for a few weeks. "Page with redirect" will rise, which is right. "Not found" should stay close to zero. Rankings often move for some weeks after a change like this.

## Another site

`seo` in the site's settings holds its title, description, keywords, other names and opening text. See [Another literature](new-literature.md).
