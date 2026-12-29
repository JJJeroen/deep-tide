// Deep Tide offline (M9 part 6). Network first: online, every load fetches the files as it always did, so a push to main
// shows on the next load. Each file that arrives is kept, and the copy answers only when the network does not (offline, or
// the site unreachable). The scripts carry a version in their address (V, written by tools/stamp.js), so that a page never
// gets the scripts of another push from the browser's own cache. Same origin only; every path is relative, because GitHub
// Pages serves the game under /deep-tide/.
const CACHE = 'deep-tide'; // one cache; change the name only if what is kept in it changes shape
const V = '?v=b695bec4';
const CORE = [...['sim.js', 'deep.js', 'sprites.js', 'scene.js', 'reef.js', 'nets.js', 'water.js', 'boats.js', 'deepview.js', 'render.js', 'timelapse.js', 'coach.js',
  'audio.js', 'ui.js', 'generations.js', 'heal.js'].map(f => f + V), './', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  // cache: 'reload' skips the HTTP cache, so the first copy is the current one
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  // only our own old caches: every GitHub Pages repo of the account shares one origin, and so one Cache Storage
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('deep-tide') && k !== CACHE).map(k => caches.delete(k)))).then(async () => {
    const c = await caches.open(CACHE); // and the scripts of the version before
    for (const r of await c.keys()) { const u = new URL(r.url); if (u.pathname.endsWith('.js') && u.search !== V) await c.delete(r); }
  }).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  // the page is kept once, whatever its ?seed=: an ocean link opened offline gets the page, which reads the seed itself
  const nav = req.mode === 'navigate', key = nav ? new URL('./', self.registration.scope).href : req;
  e.respondWith(fetch(req).then(res => {
    if (res.ok && (!nav || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html'))) {
      const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(key, copy)));
    }
    return res;
  }).catch(() => caches.match(key).then(m => m || caches.match(key, { ignoreSearch: true })).then(m => m || Response.error())));
});
