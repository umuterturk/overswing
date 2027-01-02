// finalize-release supplies OFFLINE_ENTRY and the path -> content digest table.
// Each worker serves exactly one release. Keep changed files alongside the live
// ones until the browser has retired all clients of the previous worker.
const scope = self.registration.scope;
const cacheName = 'overswing-assets:' + scope;
const entry = new URL(OFFLINE_ENTRY, scope).href;
const assets = new Map(Object.entries(PRECACHE).map(([path, digest]) => {
  const url = new URL(path, scope).href;
  return [url, { url, digest, key: url + '?revision=' + digest }];
}));
const keys = new Set(Array.from(assets.values(), asset => asset.key));
const openCache = () => caches.open(cacheName);

// The old release used an origin-wide cache name. Only migrate caches whose
// index belongs to this installation, leaving sibling GitHub Pages apps alone.
async function oldCaches() {
  const result = [];
  for (const name of await caches.keys()) {
    if (!/^last-flame-cache-[\da-f]{16}$/.test(name)) continue;
    const cache = await caches.open(name);
    if (await cache.match(entry, {ignoreVary: true})) result.push({name, cache});
  }
  return result;
}

async function download(asset, previous) {
  for (const {cache} of previous) {
    const response = await cache.match(asset.url, {ignoreVary: true});
    if (!response) continue;
    const hash = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer());
    if (btoa(String.fromCharCode(...new Uint8Array(hash))) === asset.digest) return response;
  }
  // Vite URLs already contain a content hash. Reuse the page's HTTP cache
  // there, but revalidate stable paths (HTML, rival portraits and audio).
  const fingerprinted = asset.url.startsWith(scope + 'assets/');
  const response = await fetch(asset.url, {
    cache: fingerprinted ? 'default' : 'no-cache',
    integrity: 'sha256-' + asset.digest,
    priority: 'low',
    signal: AbortSignal.timeout?.(60000),
  });
  if (!response.ok || response.redirected) throw Error('Incomplete download: ' + asset.url);
  return response;
}

let pending;
async function populate() {
  const cache = await openCache();
  const present = new Set((await cache.keys()).map(request => request.url));
  const missing = [...assets.values()].filter(asset => !present.has(asset.key));
  if (!missing.length) return;
  const previous = await oldCaches();
  // Bound in-flight downloads and writes so the first hand and its audio
  // take priority. A failed install can resume from any completed writes.
  let failed;
  async function next() {
    while (!failed && missing.length) {
      const asset = missing.shift();
      try {
        await cache.put(asset.key, await download(asset, previous));
      } catch (error) {
        failed = error;
      }
    }
  }
  await Promise.all(Array.from({length: 4}, next));
  if (failed) throw failed;
}

function ensureComplete() {
  return pending ??= populate().finally(() => { pending = null; });
}

self.addEventListener('install', event => {
  // No skipWaiting. A new build must never take assets away from a live game.
  event.waitUntil(ensureComplete());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const cache = await openCache();
    for (const request of await cache.keys()) {
      if (!keys.has(request.url)) await cache.delete(request);
    }
    for (const {name} of await oldCaches()) await caches.delete(name);
    await self.clients.claim();
  })());
});

// Check the whole inventory on launch and reconnect. A controller alone
// doesn't prove that the browser kept every entry under storage pressure.
self.addEventListener('message', event => {
  if (event.data !== 'check-offline') return;
  const report = ready => event.source?.postMessage({type: 'offline-status', ready});
  event.waitUntil(ensureComplete().then(() => report(true), () => report(false)));
});

self.addEventListener('fetch', event => {
  const {request} = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  url.search = '';
  const navigate = request.mode === 'navigate';
  const asset = assets.get(navigate && url.href === scope ? scope + 'index.html' : url.href);
  if (!asset) return;
  event.respondWith((async () => {
    // Cache keys are canonical release URLs. Request headers can differ
    // between precaching and a module, font or image request (Vary: Origin).
    try {
      const cache = await openCache();
      const saved = await cache.match(asset.key, {ignoreVary: true});
      if (saved) return saved;
    } catch { /* Site storage can be revoked while playing online. */ }
    return fetch(request);
  })());
});
