// Without a connection, shows what app.js stored: the list of saved vachanas with their texts. Otherwise it stays out of the way.
addEventListener('install', () => skipWaiting());
addEventListener('activate', (e) => e.waitUntil(clients.claim()));
addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  e.respondWith(fetch(request).catch(async (error) => {
    const saved = await caches.open('saved');
    const page = await saved.match(request, { ignoreVary: true });
    if (page) return page;
    const list = request.mode === 'navigate' && (await saved.keys()).find((r) => r.url.endsWith('/saved'));
    if (!list) throw error;
    return Response.redirect(list.url);
  }));
});
