// Lets the installed app open without a connection. The server puts SHELL above this text: the styles, scripts, fonts and
// icons of this version. A new version changes it, so browsers fetch and start this file again, and the old files go.
// Pages always come from the network when there is one, so nobody reads an old text.
const HERE = `shell-${VERSION}`;
const PAGES = ['/offline', '/en/offline'];
const READ_KEPT = 60;

addEventListener('install', (e) => e.waitUntil((async () => {
  const shell = await caches.open(HERE);
  await Promise.all([...SHELL, ...PAGES].map(async (url) => {
    const r = await fetch(url, { credentials: 'omit' });
    if (!r.ok) throw new Error(`${url} ${r.status}`);
    await shell.put(url, r);
  }));
  await skipWaiting();
})()));
addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith('shell-') && name !== HERE) await caches.delete(name);
  await registration.navigationPreload?.enable();
  await clients.claim();
})()));

/** A vachana that was opened stays readable. The server marks what belongs to a signed-in person as private; that is never kept. */
async function remember(request, response) {
  const read = await caches.open('read');
  await read.delete(request); // the newest goes last
  await read.put(request, response);
  const all = await read.keys();
  for (const old of all.slice(0, Math.max(0, all.length - READ_KEPT))) await read.delete(old);
}

async function page(e, url) {
  const { request } = e;
  try {
    // A second try, because a line that was open before the server started again fails once.
    const r = await (e.preloadResponse ?? Promise.resolve()).catch(() => null) ?? await fetch(request).catch(() => fetch(request));
    if (/^(\/en)?\/vachanas\/\d[^/]*$/.test(url.pathname) && r.ok && !r.redirected && /public/.test(r.headers.get('cache-control'))) e.waitUntil(remember(request, r.clone()));
    return r;
  } catch (error) {
    const saved = await caches.open('saved');
    const read = await caches.open('read');
    // Found again without the searched words it was opened with. A part of a page cannot stand for the page.
    const same = (await read.keys()).findLast((r) => { const u = new URL(r.url); return u.pathname === url.pathname && u.searchParams.has('part') === url.searchParams.has('part'); });
    const kept = await saved.match(request, { ignoreVary: true }) ?? (same && await read.match(same, { ignoreVary: true }));
    if (kept) return kept;
    if (request.mode !== 'navigate') throw error;
    return caches.match(url.pathname.startsWith('/en') ? PAGES[1] : PAGES[0]);
  }
}

async function file(request, url) {
  const shell = await caches.open(HERE);
  const kept = await shell.match(request, { ignoreVary: true });
  if (kept) return kept;
  return fetch(request).catch(async (error) => {
    // A page kept from an older version asks for older files. The present ones do the same work.
    const plain = (p) => p.replace(/-[\w]{8}(\.\w+)$/, '$1');
    const now = (await shell.keys()).find((r) => plain(new URL(r.url).pathname) === plain(url.pathname));
    if (!now) throw error;
    return shell.match(now);
  });
}

addEventListener('fetch', (e) => {
  const { request } = e;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  if (/^\/(assets|icons)\//.test(url.pathname)) e.respondWith(file(request, url));
  else if (request.mode === 'navigate' || /^(\/en)?\/vachanas\//.test(url.pathname)) e.respondWith(page(e, url));
});
