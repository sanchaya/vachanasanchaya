import { html, icon, json } from '../html.js';
import { shareAddress } from '../share.js';
import { researchTabs } from './ui.js';

/** What apps and mail programs add to an address to follow people. Never part of a page's own address. */
const TRACKERS = /^(utm_|mc_|fbclid|gclid|igsh|si$|part$|focus$)/;
function ownAddress(url) {
  const [path, query] = url.split('?');
  const q = new URLSearchParams(query);
  for (const k of [...q.keys()]) if (TRACKERS.test(k) || !q.get(k)) q.delete(k);
  return q.size ? `${path}?${q}` : path;
}

/** The tabs at the bottom of a phone show the first three. */
const NAV = [
  ['/vachanas', 'ವಚನಗಳು', 'Vachanas', 'book'],
  ['/vachanakaaras', 'ವಚನಕಾರರು', 'Vachanakaras', 'people'],
  ['/research', 'ಸಂಶೋಧನೆ', 'Research', 'chart'],
  ['/glossaries', 'ಪದಕೋಶ', 'Glossary', 'text'],
];

/**
 * The page around every public view. untracked: its address is private, so no statistics service may learn it.
 * tab names the page's place in the research section, whose pages share one width and stand beside its tabs.
 */
export function layout(c, { title, description, tab, active = tab && '/research', body, data, noindex, wide, canonical, share, untracked }) {
  const { t, href, asset, site } = c;
  const { name } = c;
  const { literature } = site;
  // In the bar. On phones, where the bar is full, at the top of the menu.
  const themes = (group) => html`<fieldset class="segmented themes" data-theme-choice hidden><legend class="sr">${t('ಬಣ್ಣ', 'Appearance')}</legend>${[['light', 'sun', 'ಬೆಳಕು', 'Light'], ['auto', 'half', 'ಸಾಧನದಂತೆ', 'Automatic'], ['dark', 'moon', 'ಕತ್ತಲು', 'Dark']].map(([v, mark, kn, en]) => html`<label title="${t(kn, en)}"><input type="radio" name="${group}" value="${v}" aria-label="${t(kn, en)}"><span>${icon(mark)}</span></label>`)}</fieldset>`;
  const canonicalPath = canonical ?? c.path;
  // A shared link opens what the sender saw, with the words and choices they made.
  const here = c.url.startsWith('/') && (share || !noindex) ? ownAddress(c.url) : canonicalPath;
  const { seo, logo, wordmark } = literature;
  // Address, wording and whether it belongs in the bar as well as in the menu.
  const more = [
    literature.bookSearch && ['/books', 'ಪುಸ್ತಕಗಳು', 'Books', true],
    literature.theses && ['/theses', 'ಸಂಶೋಧನ ಪ್ರಬಂಧಗಳು', 'Theses'],
    site.config.feedbackFile && ['/feedback', 'ಅಭಿಪ್ರಾಯ ತಿಳಿಸಿ', 'Give feedback', true],
    ['/ngram', 'ಪದ ಬಳಕೆ (N-gram)', 'Word usage (N-gram)'], ['/vachanas/ai_search', 'ಎಐ ಸಂಶೋಧನೆ', 'AI research'],
    ['/reference_books', 'ಆಧಾರ ಗ್ರಂಥಗಳು', 'Sources'], ['/word_lists', 'ಹುಡುಕಿದ ಪದಗಳು', 'Searched words'],
    literature.weeklyWords && ['/word-of-the-week', 'ವಾರದ ಪದ', 'Word of the week'], ['/take-part', 'ಭಾಗವಹಿಸಿ', 'Take part'],
    ['/help', 'ಸಹಾಯ', 'Help'], ['/about_us', 'ನಮ್ಮ ಬಗ್ಗೆ', 'About'],
    literature.razorpayButton && ['/support', 'ದೇಣಿಗೆ ನೀಡಿ', 'Donate'],
  ].filter(Boolean);
  const item = ([p, kn, en]) => html`<a href="${href(p)}"${active === p || (c.path === p && !(active && NAV.some(([x]) => x === p))) ? html` aria-current="page"` : ''}>${t(kn, en)}</a>`;
  const full = title ? `${title} | ${name}` : seo ? t(...seo.title) : name;
  const about = description ?? (seo ? t(...seo.description) : t('ಕನ್ನಡ ಸಾಹಿತ್ಯದ ಹುಡುಕಾಟ, ಓದು ಮತ್ತು ಭಾಷಾ ಸಂಶೋಧನೆಗೆ ಮುಕ್ತ ವೇದಿಕೆ.', 'A free, open platform to search, read and study Kannada literature.'));
  const picture = share ?? (title && !noindex ? { t: title, s: about } : null);
  const image = site.config.siteUrl + (picture ? shareAddress(picture, site.config.secret) : c.iconFile(logo ? 'share.png' : '512.png'));
  const link = (l, plain = canonicalPath) => site.config.siteUrl + (l === 'en' ? `/en${plain === '/' ? '' : site.outward(plain)}` : site.outward(plain));
  const other = c.url.startsWith('/') ? (c.en ? site.outward(c.url) : `/en${c.url === '/' ? '' : site.outward(c.url)}`) : '/';
  return html`<!doctype html>
<html lang="${c.locale}"${literature.accent ? html` style="--accent:light-dark(${literature.accent.join(',')})"` : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${full}</title>
<meta name="description" content="${about}">
${!title && seo && html`<meta name="keywords" content="${seo.keywords.join(', ')}">`}
${site.config.googleVerification && html`<meta name="google-site-verification" content="${site.config.googleVerification}">`}
<meta name="robots" content="${noindex ? 'noindex' : 'max-snippet:-1, max-image-preview:large'}">
<link rel="canonical" href="${link(c.locale, noindex ? here : canonicalPath)}">
<link rel="alternate" hreflang="kn" href="${link('kn')}">
<link rel="alternate" hreflang="en" href="${link('en')}">
<link rel="alternate" hreflang="x-default" href="${link('kn')}">
<meta property="og:title" content="${full}"><meta property="og:site_name" content="${literature.name[1]} — ${literature.name[0]}"><meta property="og:description" content="${about}"><meta property="og:type" content="${data && title ? 'article' : 'website'}"><meta property="og:locale" content="${t('kn_IN', 'en_IN')}"><meta property="og:locale:alternate" content="${t('en_IN', 'kn_IN')}">
<meta property="og:url" content="${link(c.locale, here)}"><meta property="og:image" content="${image}">${picture ? html`<meta property="og:image:type" content="image/png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${full}">` : ''}
<meta name="twitter:card" content="${picture || logo ? 'summary_large_image' : 'summary'}"><meta name="twitter:title" content="${full}">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#121316" media="(prefers-color-scheme: dark)">
${logo ? html`<link rel="icon" href="${c.iconFile('logo.png')}" type="image/png">` : html`<link rel="icon" href="/icon.svg" type="image/svg+xml">`}<link rel="apple-touch-icon" href="${c.iconFile('180.png')}"><link rel="manifest" href="${href('/manifest.webmanifest')}"><meta name="apple-mobile-web-app-title" content="${name}">
<link rel="preload" href="${asset('sans.woff2')}" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${asset('app.css')}">
<script src="${asset('theme.js')}"></script>
<script src="${asset('app.js')}" type="module"></script>
${data && html`<script type="application/ld+json">${json(data)}</script>`}
</head>
<body data-locale="${c.locale}"${c.site.config.analyticsId && !untracked ? html` data-analytics="${c.site.config.analyticsId}"` : ''}>
<a class="skip" href="#main">${t('ಮುಖ್ಯ ವಿಷಯಕ್ಕೆ ಹೋಗಿ', 'Skip to content')}</a>
<header class="bar">
  <div class="bar-in">
    <a class="brand" href="${href('/')}">${logo ? html`<img class="logo" src="${c.iconFile('logo.png')}" alt="" width="${logo[0]}" height="${logo[1]}">` : html`<span class="mark" aria-hidden="true">${literature.mark}</span>`}${wordmark ? html`<img class="wordmark" src="${c.iconFile('wordmark.png')}" alt="${name}" width="${wordmark[0]}" height="${wordmark[1]}">` : html`<span>${name}</span>`}</a>
    <nav class="bar-nav" aria-label="${t('ಮುಖ್ಯ', 'Main')}">${NAV.map(item)}<span class="bar-more">${more.filter((m) => m[3]).map(item)}</span></nav>
    <div class="bar-end">
      ${themes('theme')}
      <a class="round" href="${href('/vachanas?focus=1')}" aria-label="${t('ಹುಡುಕು', 'Search')}" data-search>${icon('search')}</a>
      <a class="round wide-only" href="${href('/vachanas/saved')}" aria-label="${t('ಉಳಿಸಿದ ವಚನಗಳು', 'Saved vachanas')}">${icon('bookmark')}</a>
      <a class="round wide-only" href="${c.user ? href(home(c.user)) : href('/login')}" aria-label="${c.user ? t('ನನ್ನ ಖಾತೆ', 'My account') : t('ಪ್ರವೇಶ', 'Sign in')}">${icon('person')}</a>
      <a class="lang" href="${other}" lang="${c.en ? 'kn' : 'en'}" hreflang="${c.en ? 'kn' : 'en'}">${c.en ? 'ಕನ್ನಡ' : 'English'}</a>
      <button type="button" class="round" popovertarget="menu" aria-label="${t('ಮೆನು', 'Menu')}">${icon('text')}</button>
    </div>
  </div>
  <nav id="menu" class="menu" popover aria-label="${t('ಎಲ್ಲ ಪುಟಗಳು', 'All pages')}">${themes('theme-menu')}<div class="menu-main">${NAV.map(item)}${more.filter((m) => m[3]).map(item)}</div><button type="button" class="menu-item" data-install hidden>${icon('download')}${t('ಆ್ಯಪ್ ಆಗಿ ಹಾಕಿಕೊಳ್ಳಿ', 'Install the app')}</button>${more.filter((m) => !m[3]).map(item)}${item(c.user ? [home(c.user), 'ನನ್ನ ಖಾತೆ', 'My account'] : ['/login', 'ಪ್ರವೇಶ', 'Sign in'])}<template data-icons>${['share', 'addbox', 'check', 'more', 'close'].map((n) => html`<span data-icon="${n}">${icon(n)}</span>`)}</template></nav>
</header>
${tab ? html`<div class="research">${researchTabs(c, tab)}` : ''}
<main id="main" class="page${wide ? ' page-wide' : ''}" tabindex="-1">
${c.flash && html`<p class="notice ${c.flash.kind === 'error' ? 'notice-bad' : ''}" role="status">${c.flash.text}</p>`}
${body}
</main>${tab ? html`</div>` : ''}
<footer class="foot">
  <div class="foot-in">
    <nav aria-label="${t('ಇತರ ಪುಟಗಳು', 'More pages')}">
      ${more.map(item)}
    </nav>
    <div class="foot-about">
      <p><a href="https://sanchaya.org">${t('ಸಂಚಯ', 'Sanchaya')}</a><a href="https://sanchi.org">${t('ಸಂಚಿ ಪ್ರತಿಷ್ಠಾನ', 'Sanchi Foundation')}</a>${(literature.social ?? []).map(([to, kn, en, mark]) => html`<a class="social" href="${to}" aria-label="${t(kn, en)}" title="${t(kn, en)}">${icon(mark)}</a>`)}</p>
      <p>${literature.licence?.(c)}${t('ತಂತ್ರಾಂಶ:', 'Software:')} <a href="https://www.gnu.org/licenses/gpl-3.0.html" rel="license">GPLv3</a>.</p>
      <p class="foot-terms">${t('ಇದು ವಾಣಿಜ್ಯೇತರ ಯೋಜನೆ, ಲಾಭಕ್ಕಾಗಿ ನಡೆಸುತ್ತಿಲ್ಲ.', 'This is a non-commercial project, not run for profit.')} ${t(`ಇಲ್ಲಿನ ವಿಷಯವನ್ನು ಉಚಿತವಾಗಿ ಬಳಸಿ. ಬಳಸಿದಾಗ ${name} ತಾಣವನ್ನು ಉಲ್ಲೇಖಿಸಿ, ಈ ಯೋಜನೆಯನ್ನು ಮುಂದುವರಿಸಲು ನೆರವಾಗಿ.`, `The content is free to use. When you use it, please cite ${name}, to help us keep this project active.`)} ${literature.terms ? html`<a href="${href('/terms')}">${t('ಬಳಕೆಯ ನಿಯಮಗಳು', 'Terms of use')}</a> ` : ''}<a href="${href('/removal-request')}">${t('ತೆಗೆದುಹಾಕಲು ಮನವಿ', 'Ask for something to be removed')}</a></p>
    </div>
  </div>
</footer>
<span id="new-tab" hidden>${t('ಹೊಸ ಟ್ಯಾಬ್‌ನಲ್ಲಿ ತೆರೆಯುತ್ತದೆ', 'Opens in a new tab')}</span>
<nav class="tabs" aria-label="${t('ವಿಭಾಗಗಳು', 'Sections')}">
  <a href="${href('/')}"${active === '/' ? html` aria-current="page"` : ''}>${icon('home')}<span>${t('ಮುಖಪುಟ', 'Home')}</span></a>
  ${NAV.slice(0, 3).map(([p, kn, en, i]) => html`<a href="${href(p)}"${active === p ? html` aria-current="page"` : ''}>${icon(i)}<span>${t(kn, en)}</span></a>`)}
  <a href="${href('/vachanas/saved')}"${active === 'saved' ? html` aria-current="page"` : ''}>${icon('bookmark')}<span>${t('ಉಳಿಸಿದವು', 'Saved')}</span></a>
</nav>
</body></html>`;
}

/** Where a signed-in person starts. */
export const home = (user) => ({ 1: '/admin_panel', 2: `/users/${user.id}/review_vachanas`, 3: `/users/${user.id}/publishers` })[user.role_id] ?? '/account';

const ERRORS = {
  403: ['ಈ ಪುಟಕ್ಕೆ ಅನುಮತಿ ಇಲ್ಲ', 'You do not have access to this page', 'ಬೇರೆ ಖಾತೆಯಿಂದ ಪ್ರವೇಶಿಸಿ, ಅಥವಾ ನಿರ್ವಾಹಕರನ್ನು ಸಂಪರ್ಕಿಸಿ.', 'Sign in with another account, or ask an administrator.'],
  404: ['ಈ ಪುಟ ಸಿಗಲಿಲ್ಲ', 'This page was not found', 'ವಿಳಾಸ ಬದಲಾಗಿರಬಹುದು. ಹುಡುಕಿ ನೋಡಿ, ಅಥವಾ ಮುಖಪುಟದಿಂದ ಆರಂಭಿಸಿ.', 'The address may have changed. Try a search, or start from the home page.'],
  preview: ['ಇದು ಪರೀಕ್ಷಾ ತಾಣ', 'This is a preview', 'ಖಾತೆ ಮತ್ತು ಸಂದೇಶದ ಸೌಲಭ್ಯಗಳು ಇಲ್ಲಿ ಲಭ್ಯವಿಲ್ಲ.', 'Accounts and messages are switched off here.'],
  500: ['ಏನೋ ತಪ್ಪಾಗಿದೆ', 'Something went wrong on our side', 'ಸ್ವಲ್ಪ ಸಮಯ ಬಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.', 'Please try again in a little while.'],
};
export function errorPage(c, code) {
  const [kn, en, helpKn, helpEn] = ERRORS[code] ?? (code < 500 ? ['ಈ ವಿನಂತಿ ಅರ್ಥವಾಗಲಿಲ್ಲ', 'This request could not be understood', ERRORS[404][2], ERRORS[404][3]] : ERRORS[500]);
  return layout(c, { title: c.t(kn, en), noindex: true, body: html`<div class="empty"><h1>${c.t(kn, en)}</h1><p>${c.t(helpKn, helpEn)}</p>
    <p><a class="button" href="${c.href('/')}">${c.t('ಮುಖಪುಟ', 'Home page')}</a></p></div>` });
}
